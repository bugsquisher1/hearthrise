// ════════════════════════════════════════════════════════════════════════
// src/shell/window-rows.js — WHAT A WINDOW ROW MAY SAY, AND WHICH WINDOWS A MOVE LEAVES BEHIND.
//
// PURE: no DOM. The catalogue (src/data/shell-windows.js) is checked here as the window manager is made, so a bad row throws at boot and in
// node, never mid-game (src/shell/window-manager.js re-exports both, so its callers read them there; tests/shell-core.mjs plants each bad row):
//   validateWindowRows(rows)        throws on a row the manager cannot honour; the rows by id
//   leavingFor(rows, openIds, scene) the open windows a move to 'town' or 'home' leaves behind
// ════════════════════════════════════════════════════════════════════════

/* The slash opens the Wiki: every letter is a window's or WASD's. */
const KEY_RE = /^([a-z]|\/|enter|escape)$/;

/** The open windows a move to `scene` ('town' | 'home') leaves behind: a place's window belongs to its place. Pure. */
export function leavingFor(rows, openIds, scene) {
  const at = new Map(rows.map((r) => [r.id, r.place]));
  return openIds.filter((id) => at.get(id) && at.get(id) !== scene);
}

/** Throws on a catalogue the manager cannot honour; returns the rows by id. */
export function validateWindowRows(rows) {
  if (!Array.isArray(rows)) throw new Error('shell windows: rows must be an array');
  const byId = new Map(), keys = new Map();
  let escapes = 0;
  for (const r of rows) {
    if (!r || typeof r.id !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(r.id)) throw new Error('shell windows: bad id ' + JSON.stringify(r && r.id));
    if (byId.has(r.id)) throw new Error('shell windows: duplicate id ' + r.id);
    if (typeof r.label !== 'string' || !r.label) throw new Error('shell windows: ' + r.id + ' has no label');
    const noKey = r.key === null && ((r.modal === true && r.launcher === false)   // a popup only the game opens
      || r.noShortcut === true                                                    // a launcher row with no letter left for it: the icon opens it
      || r.gm === true);                                                          // the Game Master's window: a key would open an empty window on anyone's keyboard
    if (!noKey && !KEY_RE.test(r.key || '')) throw new Error('shell windows: ' + r.id + ' key must be a letter, the slash, enter or escape');
    if (keys.has(r.key)) throw new Error('shell windows: key ' + r.key + ' is both ' + keys.get(r.key) + ' and ' + r.id);
    /* tabKeys: a second shortcut that opens this window on one of its tabs ({ r: 'services' }: R opens the Shop on Services) */
    if (r.tabKeys !== undefined) {
      if (!r.tabKeys || typeof r.tabKeys !== 'object') throw new Error('shell windows: ' + r.id + ' tabKeys is an object');
      for (const [k, tab] of Object.entries(r.tabKeys)) {
        if (!/^[a-z]$/.test(k) || typeof tab !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(tab)) throw new Error('shell windows: ' + r.id + ' tab key ' + k + ' must be a letter naming a tab');
        if (keys.has(k) || k === r.key) throw new Error('shell windows: key ' + k + ' is both ' + (keys.get(k) || r.id) + ' and ' + r.id + '\'s ' + tab + ' tab');
        keys.set(k, r.id + ':' + tab);
      }
    }
    if (!(r.width > 0)) throw new Error('shell windows: ' + r.id + ' needs a positive width');
    if (r.modal !== undefined && r.modal !== true) throw new Error('shell windows: ' + r.id + ' modal is true or absent');
    if (r.full !== undefined && !(r.full === true && r.modal === true)) throw new Error('shell windows: ' + r.id + ' full is true on a modal row, or absent');
    if (r.home !== undefined && r.home !== 'bl') throw new Error('shell windows: ' + r.id + " home is 'bl' or absent");
    if (r.resizable !== undefined && r.resizable !== true) throw new Error('shell windows: ' + r.id + ' resizable is true or absent');
    /* a window the coach's card stays up beside sits home in the far corner: a docked one would take the card's place */
    if (r.besideCoach !== undefined && !(r.besideCoach === true && r.home === 'bl')) throw new Error('shell windows: ' + r.id + ' besideCoach is true on a home window, or absent');
    /* a window open at start sits home in its corner: docked, it would take the dock's place before the player opened anything */
    if (r.startsOpen !== undefined && !(typeof r.startsOpen === 'string' && /^[a-z][A-Za-z0-9]{0,31}$/.test(r.startsOpen) && r.home === 'bl')) throw new Error('shell windows: ' + r.id + ' startsOpen names a residue field, on a home window');
    if (r.typing !== undefined && r.typing !== true) throw new Error('shell windows: ' + r.id + ' typing is true or absent');
    if ((r.home || r.resizable) && !(r.height > 0)) throw new Error('shell windows: ' + r.id + ' needs a positive height to sit home or resize');
    if ((r.home || r.resizable) && r.modal) throw new Error('shell windows: ' + r.id + ' a modal neither sits home nor resizes');
    if (r.share !== undefined && !(r.share > 0 && r.share < 1 && r.home && r.resizable)) throw new Error('shell windows: ' + r.id + ' share is a part of the World, on a resizable home row');
    if (r.beside !== undefined && !(Array.isArray(r.beside) && r.beside.length && r.beside.every((x) => typeof x === 'string' && x !== r.id))) throw new Error('shell windows: ' + r.id + ' beside is a list of other windows');
    if (r.size !== undefined && !['s', 'c', 'm', 'r', 'w', 'l'].includes(r.size)) throw new Error('shell windows: ' + r.id + " size is 's', 'c', 'm', 'r', 'w', 'l' or absent");
    if ((r.ironWidth !== undefined && !(r.size && Number.isInteger(r.ironWidth) && r.ironWidth >= 280)) || (r.shortWidth && !(r.ironWidth && r.shortWidth >= 280)) || (r.keepsPlace !== undefined && (r.keepsPlace !== true || !r.size || r.home || r.modal))) throw new Error('shell windows: ' + r.id + ' ironWidth and keepsPlace are for a docked row with a size');
    if (r.bigWidth !== undefined && !(r.size === 'l' && Number.isInteger(r.bigWidth) && r.bigWidth > 1560)) throw new Error('shell windows: ' + r.id + ' bigWidth is a width over the L cap, on an L row');
    if (r.roomWidth !== undefined && !(r.size && Number.isInteger(r.roomWidth) && r.roomWidth >= 280 && !(r.bigWidth < r.roomWidth))) throw new Error('shell windows: ' + r.id + ' roomWidth is a width on a wide World, on a row with a size, under its bigWidth');
    /* its width while window `id` is open too, on a World under IRON_COMPACT_BELOW (?ui=iron: the bag beside Storage) */
    if (r.besideWidth !== undefined && !(r.ironWidth && r.besideWidth && Number.isInteger(r.besideWidth.w) && r.besideWidth.w >= 280 && r.besideWidth.w < r.ironWidth && (r.beside || []).includes(r.besideWidth.id))) throw new Error('shell windows: ' + r.id + ' besideWidth names a partner and a width under its ironWidth');
    if (r.over !== undefined && !(r.over === true && !r.modal && !r.home)) throw new Error('shell windows: ' + r.id + ' over is true on a docked row, or absent');
    if (r.rise !== undefined && !(r.rise === true && !r.modal && !r.home)) throw new Error('shell windows: ' + r.id + ' rise is true on a docked row, or absent');
    /* a town window as tall as its approved drawing: it rises over the bar under ?ui=iron alone (review T03); the live one keeps to its place above it */
    if (r.ironRise !== undefined && !(r.ironRise === true && r.size && !r.rise && !r.modal && !r.home)) throw new Error('shell windows: ' + r.id + ' ironRise is true on a docked row with a size, or absent');
    if (r.pageOf !== undefined && !(Array.isArray(r.pageOf) && r.pageOf.length && r.pageOf.every((x) => typeof x === 'string' && x !== r.id) && (r.launcher === false || r.inside || rows.some((h) => h.inside === r.id)))) throw new Error('shell windows: ' + r.id + ' pageOf lists its hosts, on a row with no launcher icon or one of a pair (inside)');
    /* a computer's line for it stands inside that window (src/shell/inside.js) */
    if (r.inside !== undefined && !(typeof r.inside === 'string' && r.inside !== r.id && r.group)) throw new Error('shell windows: ' + r.id + ' inside names another window, on a row of a group');
    if (r.place !== undefined && r.place !== 'town') throw new Error('shell windows: ' + r.id + " place is 'town' or absent");
    if (r.help !== undefined && !/^[a-z]+\.[a-z0-9_]+$/.test(r.help)) throw new Error('shell windows: ' + r.id + ' help names a text row');
    /* a group's menu holds icons: a row kept off the icon row has none to put there (launcher-menu.js barPlan names the group) */
    if (r.group !== undefined && !(typeof r.group === 'string' && /^[a-z]+$/.test(r.group) && r.launcher !== false)) throw new Error('shell windows: ' + r.id + ' group names a group, on a row with an icon');
    if (r.named !== undefined && !(r.named === true && r.launcher !== false && !r.group)) throw new Error('shell windows: ' + r.id + ' named is true, on a row with its own icon');
    if (r.menuToo !== undefined && !(typeof r.menuToo === 'string' && /^[a-z]+$/.test(r.menuToo) && !r.group && r.launcher !== false)) throw new Error('shell windows: ' + r.id + ' menuToo names a group, on a row with its own icon');
    if (r.escape) escapes++;
    byId.set(r.id, r);
    if (!noKey) keys.set(r.key, r.id);
  }
  if (escapes > 1) throw new Error('shell windows: more than one escape row');
  for (const r of rows) for (const x of (r.beside || []).concat(r.pageOf || [], r.inside || [])) if (!byId.has(x)) throw new Error('shell windows: ' + r.id + ' names no window ' + x);
  return byId;
}
