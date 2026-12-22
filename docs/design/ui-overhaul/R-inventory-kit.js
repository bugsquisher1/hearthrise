/* Shared builders for R-inventory, R-character and R-heroes: the hero strip, the place banner and the menu.
   Data comes from content-pack.json (heroes, gear, supplies, curves). Numbers marked ESTIMATE in the report. */
const IT = (id) => '../../../assets/icons-bundle/pixel/items/' + id + '.png';
const SU = (id) => '../../../assets/icons-bundle/pixel/supplies/' + id + '.png';
const AB = (id) => '../../../assets/icons-bundle/pixel/abilities/' + id + '.png';
const HD = (id) => '../../../assets/icons-bundle/pixel/heads/' + id + '.png';
const TI = (id) => '../../../assets/icons-bundle/pixel/titles/' + id + '.png';
const Q = new URLSearchParams(location.search);
const STATE = Q.get('state') || 'early';
const n = (v) => Number(v).toLocaleString('en-US');
const $ = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };

/* The shell (shell.js) draws the plate, banner, menu and purse. These builders hand it this page's data and return nothing. */
window.SHELL = window.SHELL || { place: {} };
const MENU_ID = { Bag: 'inventory', Hero: 'character', Hunts: 'hunts', Work: 'work', Book: 'book' };
/* h: {id, name, lv, hp, hpMax, mp, mpMax, doing, warn, view, off, badge}. plate: 'town' | 'hunt' | 'none' */
function stripHtml(heroes, opts = {}) {
  SHELL.plateRows = heroes.map((h) => h.off
    ? { hero: h.id, away: true, lv: 'Level ' + h.lv, st: h.doing, show: '<span class="m-btn">Play</span><span class="t-meta">Not open</span>' }
    : { hero: h.id, lv: (SHELL.place.plate === 'hunt' ? 'Lv ' : 'Level ') + h.lv, hp: [h.hp, h.hpMax], mp: [h.mp, h.mpMax], st: h.doing, warn: h.warn, badge: h.badge, cls: h.view ? 'view' : '' });
  const v = heroes.find((h) => h.view); if (v) SHELL.place.view = v.id;
  return '';
}
function placeHtml(name, row) {
  const m = /Depth (?:<b>)?(\d+)(?:<\/b>)? of 20/.exec(row), l = /Hunting left today <b>([^<]+)<\/b>/.exec(row);
  if (m) Object.assign(SHELL.place, { mode: 'hunt', place: name, depth: m[1] + ',' + m[1], left: l ? l[1] : '3 h 05 m' });
  else Object.assign(SHELL.place, { place: name, sub: row.replace(/<[^>]+>/g, '') });
  return '';
}
function menuHtml(on, gold) { Object.assign(SHELL.place, { active: MENU_ID[on] || 'none', purse: n(gold) }); return ''; }
