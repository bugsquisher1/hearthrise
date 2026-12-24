// ════════════════════════════════════════════════════════════════════════
// src/app/iron/select.js — HERO SELECT AT THE GREAT HEARTH (?ui=iron; owner-approved prototype 2026-12-22): the account's heroes stand at the fire,
// and the window lists each with what it is doing, its stamina, and what it gained since the player last looked.
//
//   heroesScreen(win, stage, o)   a stage screen; o: { roster, open, email, stated, note, failed, memory }
//     roster  AccountSession.roster() rows (../slot-offer.js rowsShown says which show); memory { slot } keeps the pick over a redraw
// The presses are src/app/boot.js's own (data-app="play" | "create" | "sign-out"). Display only: the server opens a hero, or refuses.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/entry.js';
import { BASE_REGIONS, lookColors } from '../../data/outfits.js';
import { TOWN_NAME } from '../../data/world/town/plan.js';
import { BUILD } from '../../build-info.js';
import { END_WORDS } from '../../hunt-view/summary-model.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gold, shortTime, whole } from '../../render/format.js';
import { headRow } from '../../render/outfit-sprite.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { visitOf } from '../../session/roster-visit.js';
import { rowsShown } from '../slot-offer.js';
import { colorOf } from './dyes.js';
import { FRAME } from './figures.js';
import { openNotes } from './notices.js';
import { node, link, messageHtml, headHtml, standAt, WAIT } from './parts.js';

/* where they stand: one before the fire, two beside it, up to four round it (six is the most an account can hold) */
const SPOTS = Object.freeze({ 1: [[800, 718]], 2: [[762, 718], [838, 718]], 4: [[718, 648], [768, 716], [832, 716], [884, 648]] });
const MORE = Object.freeze([[690, 712], [912, 712]]);
const REACH = Object.freeze({ w: 52, h: 70 });
const FACE = Object.freeze({ size: 18, x: 23 });   // the art px of a face well, and where a head lies in its frame
/* a hero still to be named has no look of its own yet */
const PLAIN = 'outfit_knight';

const spotsFor = (n) => (n <= 2 ? SPOTS[n] || [] : SPOTS[4].concat(MORE)).slice(0, n);
const nameOf = (r) => r.name || t('entry.unnamed');

/** The line under a hero's name: { kind, text }. Pure. */
export function doingOf(visit) {
  const d = visit && visit.doing;
  if (!d || d.kind === 'unknown') return { kind: '', text: '' };
  if (d.kind === 'idle') return { kind: 'idle', text: t('entry.idle_in', { place: TOWN_NAME }) };
  return { kind: d.kind, text: d.job ? t('entry.working_in', { place: TOWN_NAME }) : d.text };
}

/** The picked hero's facts under the list: its job, its last hunt, its rest and what it gained while the player was away. Pure. */
export function detailHtml(visit) {
  if (!visit) return '';
  const { doing, ended, stamina, away } = visit, job = doing.job, rest = stamina && stamina.rests ? stamina.capMs - stamina.ms : 0;
  let h = '';
  if (job) h += IK.sec(t('entry.work')) + IK.row(job.name, job.leftMs ? t('entry.time_left', { time: shortTime(job.leftMs) }) : t('entry.finished'));
  else if (ended && END_WORDS[ended.reason]) h += IK.sec(t('entry.last_hunt')) + IK.row(END_WORDS[ended.reason], t('entry.time_ago', { time: shortTime(ended.agoMs) }));
  if (rest >= 60000) h += (h ? '' : IK.sec(t('entry.stamina'))) + IK.row(t('entry.full_stamina'), shortTime(rest));
  if (away) {
    h += IK.sec(t('entry.while_away', { time: shortTime(away.ms) }))
      + (away.level ? IK.row(t('entry.level'), t('entry.from_to', { from: away.level[0], to: away.level[1] }), { tone: 'gold' }) : '')
      + IK.row(t('entry.xp_gained'), '+' + whole(away.xp)) + (away.kills ? IK.row(t('entry.kills'), whole(away.kills)) : '')
      + (away.gold ? IK.row(t('entry.gold'), (away.gold > 0 ? '+' : '') + gold(away.gold)) : '');
  }
  return h;
}

export function heroesScreen(win, stage, o) {
  const doc = win.document, scene = stage.scene, unsure = o.roster.some((r) => r.unknown);
  const rows = rowsShown(o.roster, o.stated), heroes = rows.filter((r) => r.exists || r.unnamed), visits = new Map(heroes.map((r) => [r.slot, visitOf(r.said)]));
  let figs = [], going = false;
  const picked = () => rows.find((r) => r.slot === o.memory.slot) || rows[0] || null;
  const spriteOf = (r) => (r.look && r.look.sprite) || PLAIN;
  const dyesOf = (r) => { const c = r.look ? lookColors(r.look.sprite, r.look.base) : null; return c ? BASE_REGIONS.map((g) => colorOf(doc, c[g])) : null; };

  function rowHtml(r) {
    const held = r.exists || r.unnamed, d = doingOf(visits.get(r.slot)), s = visits.get(r.slot) && visits.get(r.slot).stamina;
    return '<button type="button" class="id-hero ik-panel' + (held ? '' : ' is-empty') + '" data-id-hero="' + r.slot + '"><span class="id-face"><canvas width="' + FACE.size + '" height="' + FACE.size + '" aria-hidden="true"></canvas></span>'
      + '<span class="id-who"><b>' + esc(r.exists ? nameOf(r) : t(r.unnamed ? 'entry.unnamed' : 'entry.empty_slot')) + '</b>'
      + (r.unnamed ? '<span>' + esc(t('entry.name_required')) + '</span>' : d.text ? '<span class="id-doing is-' + d.kind + '"><i></i>' + esc(d.text) + '</span>' : '')
      + (s ? '<span class="id-rest"><small>' + esc(t('entry.stamina')) + '</small><u><i style="width:' + Math.min(100, s.ms / s.capMs * 100).toFixed(1) + '%"></i></u><small>' + shortTime(s.ms) + ' / ' + shortTime(s.capMs) + '</small></span>' : '') + '</span>'
      + (r.exists && r.level ? '<span class="id-lv">' + esc(t('entry.level')) + '<b>' + r.level + '</b></span>' : '') + '</button>';
  }
  /* the recruits the server offers, at the Level it says */
  function partyHtml() {
    const n = rows.filter((r) => r.exists).length, offer = n ? heroes.map((r) => r.recruits).find((x) => x && typeof x === 'object') : null;
    return (n && o.stated > 1 ? IK.row(t('entry.party'), n + ' / ' + o.stated) : '')
      + (offer ? (offer.ready ? IK.row(t('entry.recruit_now'), offer.slots.length, { tone: 'gold' }) : IK.row(t('entry.recruit'), t('entry.recruit_at', { count: offer.slots.length, level: offer.at }))) : '');
  }
  const body = node(doc, '<div class="id-body id-heroes">' + (unsure ? headHtml(t('entry.no_answer')) + WAIT : '')
    + '<div class="id-rows">' + rows.map(rowHtml).join('') + '</div><div class="id-detail"></div>' + messageHtml(o.note || o.failed, !!o.note)
    + '<div class="id-play"></div>' + partyHtml()
    + '<footer class="id-foot"><p><span>v' + esc(BUILD.version) + '</span>' + link(t('entry.view_notes'), { 'data-id-notes': '' }) + '</p><p><span class="id-mail">' + esc(o.email) + '</span>' + link(t('entry.sign_out'), { 'data-app': 'sign-out' }) + '</p></footer></div>');
  const q = (s) => /** @type {HTMLElement} */ (body.querySelector(s));

  function goWords(r) {
    if (going) return t('entry.entering_short');
    if (!r.exists) return t(r.unnamed ? 'entry.name_hero' : 'entry.create_hero');
    return r.name ? t(o.open.has(r.slot) ? 'entry.return_to' : 'entry.play', { name: r.name }) : t('entry.play_unnamed');
  }
  function paint() {
    const r = picked();
    for (const b of body.querySelectorAll('[data-id-hero]')) { const on = !!r && b.getAttribute('data-id-hero') === String(r.slot); b.classList.toggle('is-sel', on); b.setAttribute('aria-pressed', String(on)); }
    q('.id-detail').innerHTML = r ? detailHtml(visits.get(r.slot)) : '';
    q('.id-play').innerHTML = r ? IK.btn(goWords(r), { primary: true, cls: 'id-wide id-main', off: going, attrs: { 'data-app': r.exists ? 'play' : 'create', 'data-slot': r.slot } }) : '';
  }
  function pose(snap) {
    const r = picked();
    heroes.forEach((h, i) => {
      const at = spotsFor(heroes.length)[i], f = figs[i], on = !!r && h.slot === r.slot, spot = /** @type {HTMLElement} */ (stage.hits.children[i]);
      f.x = at[0]; f.y = at[1] + (on ? 4 : 0);
      if (snap) { f.cx = f.x; f.cy = f.y; }
      f.on = on; f.bright = on ? 0.92 : 0.3;
      if (!spot) return;
      const z = stage.zoom(), [x, y] = scene.at(at[0] - REACH.w / 2, at[1] - 56), [nx, ny] = scene.at(f.x, f.y - scene.top(f.id) - 4), tag = /** @type {HTMLElement} */ (spot.lastElementChild);
      standAt(spot, { left: x, top: y, width: REACH.w * z, height: REACH.h * z, px: nx - x, py: ny - y });
      tag.classList.toggle('is-on', on);
      spot.firstElementChild.setAttribute('aria-pressed', String(on));
    });
  }
  function drawFaces() {
    const art = scene.figures();
    if (!art) return;
    for (const r of heroes) {
      const c = /** @type {HTMLCanvasElement} */ (q('[data-id-hero="' + r.slot + '"] canvas')), f = c && art.frame(spriteOf(r), 'idle', 's', 0, dyesOf(r), [1, 1, 1]);
      if (!f) continue;
      const g = c.getContext('2d');
      g.clearRect(0, 0, FACE.size, FACE.size);
      g.drawImage(f, -FACE.x, 1 - Math.max(FRAME.y - art.top(spriteOf(r)), headRow(f, FACE.x + FACE.size / 2)));   // the head's own top, under a scythe's blade
    }
  }
  const pick = (slot) => { if (going) return; o.memory.slot = slot; paint(); pose(); stage.layout(); };

  body.addEventListener('click', (e) => {
    const b = /** @type {Element} */ (e.target).closest('button');
    if (!b) return;
    if (b.hasAttribute('data-id-hero')) pick(Number(b.getAttribute('data-id-hero')));
    else if (b.hasAttribute('data-id-notes')) openNotes(stage);
    else if (b.getAttribute('data-app') === 'play') {   // boot.js opens it; its answer on the line under here ends the wait
      going = true;
      win.setTimeout(paint);
      q('.auth-message').textContent = '';
      scene.ignite();
      scene.strike(figs[heroes.indexOf(picked())]);
    }
  });
  body.addEventListener('dblclick', (e) => { if (/** @type {Element} */ (e.target).closest('[data-id-hero]') && !going) q('.id-main').click(); });
  new win.MutationObserver(() => { if (going && q('.auth-message').textContent) { going = false; paint(); } stage.layout(); }).observe(q('.auth-message'), { childList: true });
  paint();

  return { key: 'heroes', lit: heroes.length > 0, title: t('entry.heroes'), width: 430, body,
    figures: () => { figs = scene.stand(heroes.map((r, i) => ({ id: spriteOf(r), x: spotsFor(heroes.length)[i][0], y: spotsFor(heroes.length)[i][1], ph: i * 0.9, dyes: dyesOf(r) }))); scene.cast(heroes.map(spriteOf)); return figs; },
    place() {
      const first = !stage.hits.firstChild;   // a redraw of the same screen lets them walk to their mark
      if (first) {
        stage.hits.innerHTML = heroes.map((r) => '<div class="id-spot"><button type="button" class="id-mark" data-id-spot="' + r.slot + '" aria-label="' + esc(nameOf(r)) + '"></button><p class="id-nametag">' + esc(nameOf(r)) + '</p></div>').join('');
        for (const b of stage.hits.querySelectorAll('button')) {
          const slot = Number(b.getAttribute('data-id-spot'));
          b.addEventListener('click', () => pick(slot));
          b.addEventListener('dblclick', () => { if (!going) q('.id-main').click(); });
        }
      }
      drawFaces();
      pose(first);
    } };
}
