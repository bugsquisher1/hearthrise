// ════════════════════════════════════════════════════════════════════════
// src/app/iron/create.js — HERO CREATION AT THE GREAT HEARTH (?ui=iron; owner-approved prototype 2026-12-22): the five ways to fight stand at the
// fire, and the window beside them says what a weapon does, what comes with it and that no pick is for good. The same one press as today's step
// (../hero-create.js): a name, a weapon and four colors, ONE intent, and the hero enters town on the server's yes.
//
//   createScreen(win, stage, o)   a stage screen; o: { slot, unnamed, create(name, colors, key, set), done(), back() }
// It opens on the Club, the recommended first weapon. Everything it lists is read from the rows the server grants from (src/data/start-kit.js).
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/early.js';
import '../../data/text/late/entry.js';
import { ABILITIES, DISCIPLINES } from '../../data/abilities.js';
import { STATUSES } from '../../data/statuses.js';
import { ABILITY_DIR, PIXEL_DIR } from '../../data/item-art.js';
import { ITEMS } from '../../data/items.js';
import { ACCOUNT_KIT, HERO_KIT, STARTER_SETS, START_BODY } from '../../data/start-kit.js';
import { START_GOLD } from '../../data/how-to-play.js';
import { BASE_REGIONS, DYE_COUNT, OUTFIT_ROWS, lookColors, startColors, swatchColors } from '../../data/outfits.js';
import { escapeHtml as esc, roveStep } from '../../utils/dom.js';
import { whole, gold, secondsWords } from '../../render/format.js';
import { IK } from '../../render/iron-kit.js';
import { nameProblem } from '../../render/hero-name.js';
import { sourceName } from '../../render/source-names.js';
import { t } from '../../render/player-text.js';
import { abilitySub, hintHtml, saysHtml } from '../../shell/ability-says.js';
import { outfitFor, refusalText } from '../hero-create.js';
import { OUTFITS } from '../../data/hunt-outfits.js';
import { focusOffTouch } from '../sign-in.js';
import { colorOf } from './dyes.js';
import { node, link, messageHtml, standAt } from './parts.js';

/* the five who stand at the fire, where, and the weapons each one is: the shield bearer, and the mage hold either of two, the melee fighter one of four (ROLE: a set
   whose role is not its figure's) */
const ROLE = Object.freeze({ javelin: 'offtank' });
const FIGHTERS = Object.freeze([
  { sets: ['tank', 'javelin'], at: [716, 646], role: 'tank' }, { sets: ['club', 'dual_axes', 'scythe', 'spirit_blades'], at: [740, 708], role: 'melee' }, { sets: ['ranger'], at: [800, 713], role: 'ranger' },
  { sets: ['mage', 'grimoire'], at: [860, 708], role: 'mage' }, { sets: ['healer'], at: [884, 646], role: 'healer' }]);
const SETS = Object.freeze(['tank', 'javelin', 'club', 'dual_axes', 'scythe', 'spirit_blades', 'ranger', 'mage', 'grimoire', 'healer']);
/* every weapon that figure can be: the Javelin and the Grimoire were in the list of ten and on nobody (played 2026-12-31) */
const wayOf = (f) => (f.sets.length > 1 ? t('entry.way_' + f.role) : t('early.way_' + f.sets[0]));
const BEST = 'club';
/* what a set's weapon casts (src/data/abilities.js), and the line under its name: what it costs or spares a new hero */
const CASTS = Object.freeze({ tank: 'shield', javelin: 'javelin', club: 'club', dual_axes: 'dual_axe', scythe: 'scythe', spirit_blades: 'spirit_blades', ranger: 'ranged', mage: 'destruction', grimoire: 'grimoire', healer: 'restoration' });
const WHY = Object.freeze({ tank: 'tank', javelin: 'javelin', club: 'club', dual_axes: 'dual_axes', scythe: 'scythe', spirit_blades: 'spells', ranger: 'ranger', mage: 'spells', grimoire: 'spells', healer: 'spells' });
const DOES = (set) => (['mage', 'ranger', 'healer'].includes(set) ? t('entry.does_' + set) : t('early.does_' + set));
const fighterOf = (set) => FIGHTERS.findIndex((f) => f.sets.includes(set));
const REACH = Object.freeze({ w: 48, h: 66 });   // the art px round a hero that take a press

/** The abilities a new hero with `set` has at Level 1, the ones only its weapon casts first. Pure. */
export function firstAbilities(set) {
  const d = CASTS[set], all = Object.values(ABILITIES).filter((a) => a.active && !a.unlock && !a.tree && a.disciplines.includes(d));
  return all.filter((a) => !a.universal).concat(all.filter((a) => a.universal));
}
/** What a new hero with `set` wears and holds: item ids. Pure. */
export const firstGear = (set) => STARTER_SETS[set].concat(set === 'ranger' ? ['bronze_arrows', 'bronze_bolts'] : [], START_BODY[set]);
/** Everything the account's first hero with `set` is given beside its gear: [item, count], food first; a whetstone only to a weapon it hones, as the server pays it. Pure. */
export const firstSupplies = (set) => Object.entries(Object.assign({}, HERO_KIT, ACCOUNT_KIT)).filter(([id]) => ITEMS[id].reqSkill !== 'melee' || ['tank', 'club', 'dual_axes', 'scythe', 'spirit_blades'].includes(set));

const itemIcon = (id) => PIXEL_DIR + id + '.png';
const itemName = (id) => (ITEMS[id] && ITEMS[id].n) || sourceName(id);
const itemTip = (id, q) => IK.tip({ icon: itemIcon(id), name: itemName(id) }, q ? IK.row(t('entry.quantity'), whole(q)) : '', ITEMS[id] && ITEMS[id].reqLv ? IK.row(t('entry.required_level'), whole(ITEMS[id].reqLv)) : '');
function abilityTip(a) {
  return IK.tip({ icon: ABILITY_DIR + a.id + '.png', name: sourceName(a.id), sub: abilitySub(a.id) }, saysHtml(a.id, 'id-says')
    + IK.row(t('entry.mana'), a.mana ? whole(a.mana) : t('early.rc_none')) + (a.rune ? IK.row(t('entry.rune'), itemName(a.rune)) : '') + IK.row(t('entry.cooldown'), secondsWords(a.cdMs / 1000)) + hintHtml(a.id));
}

export function createScreen(win, stage, o) {
  const doc = win.document, scene = stage.scene, picks = {};   // picks: the colors pressed, a region each
  let set = BEST, name = '', busy = false, made = false, gone = false, tried = null, figs = [];
  /* the set each one at the fire is drawn as: its own weapon's look once that is picked (a fresh player, 2026-12-31: a hooded brawler stood for the Scythe, and a reaper stood in town) */
  const worn = FIGHTERS.map((f) => (f.sets.includes(set) ? set : f.sets[0]));
  const body = node(doc, '<div class="id-body id-create"><div class="id-fill">'
    + '<label class="id-field is-line"><span>' + esc(t('entry.name')) + '</span><span class="id-well"><input name="hero" type="text" maxlength="20" autocomplete="off" spellcheck="false" placeholder="' + esc(t('entry.name_hint')) + '"></span></label>'
    + messageHtml()
    + '<section class="id-rule">' + IK.sec(t('entry.no_classes')) + [t('entry.rule_1'), t('entry.rule_2'), t('entry.rule_3')].map((s) => '<p>' + esc(s) + '</p>').join(' ') + '</section>'
    + IK.sec(t('entry.choose_weapon')) + '<div class="id-weapons" role="radiogroup" aria-label="' + esc(t('entry.starting_weapon')) + '">'
    + SETS.map((s) => '<button type="button" class="id-weapon" role="radio" data-id-set="' + s + '" aria-label="' + esc(t('entry.weapon_' + s)) + '"><i><img src="' + esc(itemIcon(STARTER_SETS[s][0])) + '" alt="" width="32" height="32"></i><span>' + esc(t('entry.weapon_' + s)) + '</span></button>').join('') + '</div>'
    + '<div class="id-way"></div>'
    + IK.sec(t('entry.colors')) + '<div class="id-colors"></div>'
    + (o.unnamed ? '' : '<div class="id-supplies">' + IK.sec(t('entry.supplies')) + link(t('entry.view_all'), { 'data-id-kit': '' }) + '</div><dl class="id-kit"><div><dt>' + esc(t('entry.food')) + '</dt><dd>' + esc(itemName('cooked_shrimp')) + ' ×' + whole(HERO_KIT.cooked_shrimp)
      + '</dd></div><div><dt>' + esc(t('entry.weapons')) + '</dt><dd>' + esc(t('entry.all_practice')) + '</dd></div><div><dt>' + esc(t('entry.gold')) + '</dt><dd>' + gold(START_GOLD) + '</dd></div></dl>')
    + IK.sec(t('entry.party')) + '<p class="id-grow">' + esc(o.unnamed ? t('entry.name_first') : t('entry.party_grow')) + '</p>'
    + '</div><footer class="id-go">' + IK.btn(t('entry.back'), { attrs: { 'data-id-back': '' } }) + '<span class="id-need"></span>' + IK.btn(t('entry.enter'), { primary: true, cls: 'id-main', attrs: { 'data-id-enter': '' } }) + '</footer></div>');
  const q = (s) => /** @type {HTMLElement} */ (body.querySelector(s));
  const input = /** @type {HTMLInputElement} */ (q('input')), msg = q('.auth-message'), enter = /** @type {HTMLButtonElement} */ (q('[data-id-enter]'));

  const says = (words) => { msg.textContent = words || ''; q('.id-field').classList.toggle('is-bad', !!words); };
  function ready() {
    const named = name.trim().length > 0;
    enter.disabled = busy || !named;
    enter.textContent = busy ? t('entry.entering_short') : t('entry.enter');
    q('.id-need').textContent = busy || named ? '' : t('entry.name_required');
  }

  /* what the picked weapon is */
  const socks = (list) => '<div class="id-socks">' + list.join('') + '</div>';
  function paintWay() {
    const f = FIGHTERS[fighterOf(set)], best = set === BEST, gear = firstGear(set), casts = firstAbilities(set);
    for (const b of body.querySelectorAll('[data-id-set]')) { const on = b.getAttribute('data-id-set') === set; b.setAttribute('aria-checked', String(on)); /** @type {HTMLElement} */ (b).tabIndex = on ? 0 : -1; }
    q('.id-way').innerHTML = '<h2 class="id-head">' + esc(t('early.way_' + set)) + ' <small>' + esc(t('early.rc_' + (ROLE[set] || f.role))) + '</small>' + (best ? '<span class="id-best">' + esc(t('entry.recommended')) + '</span>' : '') + '</h2>'
      + '<p class="id-says">' + esc(DOES(set)) + '<br>' + esc(t('entry.why_' + WHY[set])) + '</p><div class="id-two"><div>' + IK.sec(t('entry.equipment'))
      + socks(gear.map((id) => IK.sock({ icon: itemIcon(id), alt: itemName(id), q: HERO_KIT[id] || null, tag: 'button', attrs: { 'data-id-item': id } }))) + '</div><div>' + IK.sec(t('entry.abilities'))
      + socks(casts.map((a) => IK.sock({ icon: ABILITY_DIR + a.id + '.png', alt: sourceName(a.id), tag: 'button', attrs: { 'data-id-ability': a.id } }))) + '</div></div>';
    tips(body);
  }
  function tips(root) {
    for (const b of root.querySelectorAll('[data-id-item]')) { const id = b.getAttribute('data-id-item'); stage.tip(b, () => itemTip(id, HERO_KIT[id] || ACCOUNT_KIT[id])); }
    for (const b of root.querySelectorAll('[data-id-ability]')) stage.tip(b, () => abilityTip(ABILITIES[b.getAttribute('data-id-ability')]));
  }
  /* the colors this weapon's outfit wears, each part by its name */
  function paintColors() {
    const id = outfitFor(set), row = OUTFIT_ROWS[id], colors = swatchColors(id, startColors(id, picks));
    q('.id-colors').previousElementSibling.toggleAttribute('hidden', !row.regions.length);   // a look with one coloring had the heading over nothing (2026-12-30)
    q('.id-colors').innerHTML = row.regions.map((g) => {
      const part = row.parts[g];
      let h = '<span>' + esc(part) + '</span><div role="radiogroup" aria-label="' + esc(t('entry.color_of', { part })) + '">';
      for (let i = 0; i < DYE_COUNT; i++) h += '<button type="button" class="id-dye" role="radio" data-id-region="' + g + '" data-id-dye="' + i + '" style="--d: var(--dye-' + i + ')" aria-label="' + esc(t('entry.color_n', { part, n: i + 1 })) + '" aria-checked="' + (colors[g] === i) + '" tabindex="' + (colors[g] === i ? 0 : -1) + '"></button>';
      return h + '</div>';
    }).join('');
  }

  const dyesFor = (i) => { const id = outfitFor(worn[i]), c = lookColors(id, startColors(id, picks)); return c ? BASE_REGIONS.map((g) => colorOf(doc, c[g])) : null; };
  const spriteOf = (i) => OUTFITS[outfitFor(worn[i])];
  function pose(snap) {
    const on = fighterOf(set);
    FIGHTERS.forEach((f, i) => {
      const p = figs[i], here = i === on, spot = /** @type {HTMLElement} */ (stage.hits.children[i]);
      p.x = f.at[0]; p.y = f.at[1] + (here ? 6 : 0);
      if (snap) { p.cx = p.x; p.cy = p.y; }
      p.on = here; p.dim = !here; p.bright = here ? 0.92 : 0; p.dyes = dyesFor(i);
      if (here) p.hov = false;
      if (!spot) return;
      const z = stage.zoom(), [x, y] = scene.at(f.at[0] - REACH.w / 2, f.at[1] - 54), [px, py] = scene.at(p.x, p.y + 9);
      standAt(spot, { left: x, top: y, width: REACH.w * z, height: REACH.h * z, px: px - x, py: py - y });
      spot.firstElementChild.setAttribute('aria-pressed', String(here)); spot.setAttribute('data-look', p.id);
      const best = /** @type {HTMLElement|null} */ (spot.querySelector('.id-best'));
      if (best) best.hidden = worn[i] !== BEST;   // Recommended is the Club's alone: it stood under the Scythe
    });
    const tag = /** @type {HTMLElement} */ (stage.hits.querySelector('.id-nametag'));
    if (!tag) return;
    const p = figs[on], [x, y] = scene.at(p.x, p.y - scene.top(p.id) - 4);
    tag.textContent = name;
    tag.hidden = !name.trim();
    const half = tag.offsetWidth / 2 + 8;
    tag.style.left = Math.max(half, Math.min(stage.winLeft() - half, x)) + 'px';
    tag.style.top = y + 'px';
  }
  function choose(next) {
    if (busy || made || !STARTER_SETS[next]) return;
    const at = fighterOf(next), p = figs[at];
    if (next !== set) scene.strike(p);
    set = worn[at] = next;
    scene.cast([spriteOf(at)]);
    if (p && p.id !== spriteOf(at)) Object.assign(p, { was: p.id, id: spriteOf(at) });
    stage.untip();
    paintWay();
    paintColors();
    pose();
  }

  async function submit() {
    if (busy || gone) return;
    if (made) { go(); return; }
    const typed = name.trim().replace(/\s+/g, ' '), fault = nameProblem(typed);
    if (fault || !typed) { says(fault || t('early.n_length')); input.focus(); return; }
    says('');
    busy = true;
    ready();
    if (!tried || tried.name !== typed || tried.set !== set) tried = { name: typed, set, key: win.crypto.randomUUID() };
    const r = await o.create(typed, startColors(outfitFor(set), picks), tried.key, set);
    if (gone) return;
    if (r && (r.ok || r.reason === 'already_created')) { made = true; go(); return; }
    /* an answered refusal is final for that key; a press whose answer was lost keeps it, so the server replays its answer */
    if (r && r.answered) tried = null;
    busy = false;
    ready();
    says(r && r.reason === 'name_taken' ? t('early.n_used') : refusalText(r));
    if (r && /name/.test(String(r.reason))) input.focus();
  }
  async function go() {
    busy = true;
    ready();
    scene.ignite();
    scene.strike(figs[fighterOf(set)]);
    let went;
    try { went = await o.done(); } catch (e) { went = false; }
    if (gone || went !== false) return;
    busy = false;
    ready();
    says(t('heroes.enter_failed'));
  }

  function supplies() {
    const all = Object.values(STARTER_SETS).flat();
    const box = node(doc, '<div>' + IK.sec(t('entry.supplies_all')) + firstSupplies(set).map(([id, n]) => '<div class="id-kitrow">' + IK.sock({ icon: itemIcon(id), alt: '', q: whole(n), v: 0 }) + '<span><b>' + esc(itemName(id)) + '</b>' + esc(t('entry.use_' + id)) + '</span></div>').join('')
      + IK.row(t('entry.gold'), gold(START_GOLD)) + IK.sec(t('entry.practice')) + '<div class="id-socks">' + all.map((id) => IK.sock({ icon: itemIcon(id), alt: itemName(id), tag: 'button', attrs: { 'data-id-item': id } })).join('') + '</div><p class="id-says">' + esc(t('entry.practice_all')) + '</p></div>');
    stage.over({ title: t('entry.supplies'), width: 460, height: 560, body: box });
    tips(box);
  }

  body.addEventListener('click', (e) => {
    const b = /** @type {Element} */ (e.target).closest('button');
    if (!b) return;
    if (b.hasAttribute('data-id-set')) choose(b.getAttribute('data-id-set'));
    else if (b.hasAttribute('data-id-dye')) {
      picks[b.getAttribute('data-id-region')] = Number(b.getAttribute('data-id-dye'));
      const id = outfitFor(set), now = swatchColors(id, startColors(id, picks));
      for (const s of /** @type {NodeListOf<HTMLElement>} */ (body.querySelectorAll('[data-id-dye]'))) { const at = now[s.getAttribute('data-id-region')] === Number(s.getAttribute('data-id-dye')); s.setAttribute('aria-checked', String(at)); s.tabIndex = at ? 0 : -1; }
      pose();
    } else if (b.hasAttribute('data-id-kit')) supplies();
    else if (b.hasAttribute('data-id-back')) { if (!busy) o.back(); }
    else if (b.hasAttribute('data-id-enter')) submit();
  });
  /* each row of choices is one Tab stop: the arrows move the pick */
  body.addEventListener('keydown', (e) => {
    const at = /** @type {HTMLElement} */ (e.target);
    if (e.key === 'Enter' && at === input) { e.preventDefault(); submit(); return; }
    const row = at.closest('[role="radiogroup"]');
    if (!row || e.altKey || e.ctrlKey || e.metaKey) return;
    const all = /** @type {HTMLElement[]} */ (Array.from(row.querySelectorAll('[role="radio"]'))), to = roveStep(e.key, all.indexOf(at), all.length, all.length);
    if (to < 0) return;
    e.preventDefault();
    all[to].click();
    all[to].focus();
  });
  input.addEventListener('input', () => { name = input.value; says(''); ready(); pose(); });
  /* a short window stands the ten weapons in one row without names (iron-door.css): the card says which is which */
  for (const b of body.querySelectorAll('[data-id-set]')) { const s = b.getAttribute('data-id-set'); stage.tip(b, () => (s === set ? '' : IK.tip({ icon: itemIcon(STARTER_SETS[s][0]), name: t('early.way_' + s), sub: t('early.rc_' + (ROLE[s] || FIGHTERS[fighterOf(s)].role)) }, '<p class="id-says">' + esc(DOES(s)) + '</p>')), q('.id-weapons')); }   // the one picked is told in the window already, and its card hid the healer (played 2026-12-31)
  paintWay();
  paintColors();
  ready();

  return { key: 'create', lit: true, title: t('entry.create_hero'), width: 460, height: (H) => (H > 900 ? 804 : 736), cls: 'id-tall', body,
    figures: () => { figs = scene.stand(FIGHTERS.map((f, i) => ({ id: spriteOf(i), x: f.at[0], y: f.at[1] }))); return figs; },
    place() {
      const first = !stage.hits.firstChild;   // a redraw of the same screen lets them walk to their mark
      if (first) {
        stage.hits.innerHTML = FIGHTERS.map((f, i) => '<div class="id-spot"><button type="button" class="id-mark" data-i="' + i + '" aria-label="' + esc(wayOf(f) + ', ' + t('early.rc_' + f.role)) + '"></button><p class="id-plaque">' + esc(wayOf(f))
          + '<small>' + esc(t('early.rc_' + f.role)) + '</small>' + (f.sets.includes(BEST) ? '<span class="id-best">' + esc(t('entry.recommended')) + '</span>' : '') + '</p></div>').join('') + '<p class="id-nametag is-on" hidden></p>';
        for (const b of stage.hits.querySelectorAll('button')) {
          const i = Number(b.getAttribute('data-i')), over = (v) => () => { figs[i].hov = v && fighterOf(set) !== i; };
          b.addEventListener('mouseenter', over(true)); b.addEventListener('focus', over(true)); b.addEventListener('mouseleave', over(false)); b.addEventListener('blur', over(false));
          b.addEventListener('click', () => { if (fighterOf(set) !== i) choose(worn[i]); });
        }
      }
      pose(first);
    },
    shown() { focusOffTouch(input); },
    destroy() { gone = true; } };
}
