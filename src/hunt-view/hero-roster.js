// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/hero-roster.js — WHICH HERO EACH UNIT OF A HUNT IS, AND WHO LEFT IT.
//
// Read by the scene (scene.js readHunt and its frame). Pure: it reads the sections and the live view, and writes nothing back.
//   heroesOf(cs, p, people, live, peers)  unit -> party member, from the snapshot first, then from the live view's own heroes
//   createRoster()                        (read) -> read, remembering what each hero unit was last known as:
//     R1 A KNOWN HERO KEEPS ITS NAME, OUTFIT AND COLORS. The server's party section stops naming a member's unit the moment that member
//        goes home, while the playback still holds it (a poll behind, or until the prediction restarts without it): what it was known as
//        is what it is drawn as, never "Hero" in the role's default outfit (QA pass 10: Bertha left, "Hero" in red stood on Aldric's
//        screen). Remembered over a live view's own reading too: that one finds a member by SEAT, and a seat can be another hero's by then.
//     R2 `read.here` is who the hunt holds NOW: the snapshot's units, and a live view's hero no snapshot has listed yet (it just joined). A
//        hero unit outside it has left (scene.js S11), whatever the prediction still runs until its next start point.
//     R3 THE VIEWED HERO'S UNIT IS KEPT once the hunt is over and no answer names it: held on screen for the boss's loot (boss-hold.js), the
//        hero stood a second time at the entrance, and the camera went there with it, off the loot (played 2026-12-26).
// ════════════════════════════════════════════════════════════════════════
import { heroSprite } from '../session/hero-look.js';
import { outfitSprite, WEAPON_OUTFIT } from '../data/hunt-outfits.js';
import { equipmentOf } from '../session/item-sections.js';
import { bladesIn } from './blade-dance.js';

/**
 * YOUR OWN OTHER HEROES IN THE PARTY (seat -> sprite id): each wears what its own session holds from
 * the server (its `outfit` section: hero-look.js heroSprite, the look its own view draws it in), not the
 * role's default (Andy 10-21: "the other character in party/hunt shows the standard knight").
 * @param {any} cs  the viewed CharacterSession
 * @param {(() => any[]) | undefined} peers  the account's open CharacterSessions
 * @param {Map<any, any>} people  partyPeopleOf(cs): seat -> { id, slot }
 */
function ownLooks(cs, peers, people, blades) {
  const out = new Map();
  if (typeof peers !== 'function' || !cs || typeof cs.uid !== 'string' || !people.size) return out;
  const me = cs.uid.toLowerCase();
  const open = peers() || [];
  for (const [seat, who] of people) {
    if (String(who.id).toLowerCase() !== me || who.slot === cs.slot) continue;
    const peer = open.find((x) => x && x !== cs && x.slot === who.slot);
    if (peer) { out.set(seat, heroSprite(peer)); const b = bladesIn(equipmentOf(peer)); if (b) blades.set(seat, b); }
  }
  return out;
}

/**
 * Every hero of the hunt by unit: the party section's members that name one, then the live view's heroes (it knows every hero of the
 * instance before the snapshot does: each is the member of its seat, so all are drawn as heroes from the first swing). A live view's own
 * reading is marked `seated`: the member its seat holds now, with no name when the seat holds nobody.
 */
export function heroesOf(cs, p, people, live, peers) {
  const blades = new Map(), looks = ownLooks(cs, peers, people, blades);   // blades: which Spirit Blades an own hero wears (blade-dance.js)
  /* a member whose weapon has a look of its own (hunt-outfits.js WEAPON_OUTFIT: the scythe) is drawn holding it, as its own player sees it */
  for (const m of p ? p.members : []) if (!looks.has(m.seat) && m.weapon && Object.hasOwn(WEAPON_OUTFIT, m.weapon)) looks.set(m.seat, outfitSprite(m.outfit, m.role, m.weapon));
  const heroes = new Map();
  for (const m of p ? p.members : []) if (m.unit !== null) heroes.set(m.unit, looks.has(m.seat) ? Object.assign({}, m, { look: looks.get(m.seat) }, blades.has(m.seat) ? { blades: blades.get(m.seat) } : null) : m);
  for (const x of live) {
    if (x.unit === null || heroes.has(x.unit)) continue;
    const m = p ? p.members.find((y) => y.seat === x.seat) : null;
    heroes.set(x.unit, Object.assign({}, m || { name: null, seat: x.seat }, { unit: x.unit, role: (m && m.role) || x.role, seated: true },
      looks.has(x.seat) ? { look: looks.get(x.seat) } : null, blades.has(x.seat) ? { blades: blades.get(x.seat) } : null));
  }
  return heroes;
}

/* What a member is drawn as: its name, role and outfit (its numbers are only ever the newest read's). */
const asOf = (m) => Object.assign({ name: m.name, role: m.role, outfit: m.outfit, weapon: m.weapon }, m.look ? { look: m.look } : null, m.blades ? { blades: m.blades } : null);

/** One scene's memory of its hero units (R1, R2): the read it is given, with every unit it was ever told of named. */
export function createRoster() {
  const known = new Map();   // unit -> { as, who }
  const listed = new Set();  // every hero unit a snapshot ever listed
  let mine = null;           // the viewed hero's unit (R3)
  return (read) => {
    if (read.viewed !== null) mine = read.viewed; else read.viewed = mine;
    const here = new Set();
    for (const [u, r] of read.units) if (r.side === 'hero') { here.add(u); listed.add(u); }
    for (const [u, m] of read.heroes) if (!m.seated || !listed.has(u)) here.add(u);
    for (const [u, m] of read.heroes) if (m.name && (!m.seated || !known.has(u))) known.set(u, { as: asOf(m), who: read.people.get(m.seat) || null });
    for (const [u, k] of known) {
      const m = read.heroes.get(u);
      if (m && !m.seated) continue;
      /* its seat may be another hero's now, so the person stands under the unit's own key */
      const seat = m && read.people.get(m.seat) === k.who ? m.seat : 'u' + u;
      if (k.who) read.people.set(seat, k.who);
      read.heroes.set(u, Object.assign({}, m, k.as, { seat }));
    }
    return Object.assign(read, { here });
  };
}
