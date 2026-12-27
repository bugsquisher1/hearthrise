// tests/_heroes-whole.mjs — EVERY HERO ON THE PAGE IN ONE LOOK, AND WHAT CUTS IT (tests/art-in-frames.mjs says the rules). A module of its own, with
// no imports, so any page test can be played in a look: HR_WORN=outfit_pyre_sworn_scythe node tests/<a page test>.mjs prints an "AF-n" line at each
// picture it takes (tests/_alpha-windows.mjs pageRun).

/* every hero on the page in `sprite`: the page's own rule (src/data/hunt-outfits.js outfitSprite) answers it */
export const wearing = async (page, sprite) => {
  await page.route('**/src/data/hunt-outfits.js*', async (route) => {
    const r = await route.fetch(), body = (await r.text()).replace('export function outfitSprite(', "export const outfitSprite = () => '" + sprite + "';\nexport function outfitSpriteAsBuilt(");
    await route.fulfill({ response: r, body });
  });
  /* ...and a canvas a hero was drawn into says so (monsters, places and items have frames of their own) */
  await page.route('**/src/render/outfit-sprite.js*', async (route) => {
    const r = await route.fetch(), body = (await r.text()).replace('export function drawOutfit(', "export function drawOutfit(canvas, ...o) { const drawn = drawOutfitAsBuilt(canvas, ...o); if (drawn) canvas.__hero = true; return drawn; }\nfunction drawOutfitAsBuilt(");
    await route.fulfill({ response: r, body });
  });
};

/* In the page: every hero drawn in a window or on the HUD, what is wrong with it a line each. */
export const MEASURE = () => {
  const out = new Set(), cs = getComputedStyle; let read = 0;
  const name = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const path = (e) => name(e.parentElement) + ' > ' + name(e);
  for (const c of document.querySelectorAll('canvas')) {
    if (!(c.__hero || c.hasAttribute('data-so-sprite')) || c.width > 200 || c.height > 200 || c.width < 12 || !c.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const box = c.getBoundingClientRect(); if (box.width < 8) continue;
    let d; try { d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; } catch (e) { continue; }
    const ink = (x, y) => d[(y * c.width + x) * 4 + 3] > 40, w = c.width, h = c.height, rows = [...Array(h).keys()], cols = [...Array(w).keys()];
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (const y of rows) for (const x of cols) if (ink(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    if (x1 <= x0) continue;
    const edge = { top: cols.filter((x) => ink(x, 0)).length / w, left: rows.filter((y) => ink(0, y)).length / h, right: rows.filter((y) => ink(w - 1, y)).length / h };
    const face = /face|sock/.test(c.className + ' ' + c.parentElement.className) || (w === h && w <= 24);
    if (!face && Object.values(edge).every((v) => v > 0.6)) continue;   // a whole picture, not a hero on nothing
    read++;
    if (face) { if (cols.slice(w / 4, w * 3 / 4).filter((x) => ink(x, 0)).length > w / 8) out.add('AF-3 no top to the head: ' + path(c)); continue; }
    const cut = Object.entries(edge).filter(([, v]) => v > 0).map(([k]) => k);
    if (cut.length) out.add('AF-1 drawn past its canvas (' + cut.join(', ') + '): ' + path(c));
    const k = box.width / w, a = { left: box.left + x0 * k, right: box.left + x1 * k, top: box.top + y0 * k, bottom: box.top + y1 * k };
    const low = !!c.closest('.ld-stand');   // a loadout's board: the feet go down behind its name
    for (let p = c.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = cs(p), clipX = s.overflowX !== 'visible', clipY = s.overflowY !== 'visible'; if (!clipX && !clipY) continue;
      const b = p.getBoundingClientRect(), rolls = /auto|scroll/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 1;
      const by = { top: clipY && !rolls ? b.top - a.top : 0, bottom: clipY && !rolls && !low ? a.bottom - b.bottom : 0, left: clipX ? b.left - a.left : 0, right: clipX ? a.right - b.right : 0 };
      for (const [side, px] of Object.entries(by)) if (px > 1) out.add('AF-2 cut ' + Math.round(px) + ' px at the ' + side + ' by ' + name(p) + ': ' + path(c));
      if (rolls || p.matches('[data-hs-win]')) break;
    }
    /* a line of text on a ground of its own laid over the picture (a name's strip over a blade) */
    for (const e of (c.closest('[data-hs-win]') || c.parentElement).querySelectorAll('b, span, p, h3, div')) {
      if (e.contains(c) || !e.innerText || !/^rgb\(/.test(cs(e).backgroundColor) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const b = e.getBoundingClientRect(); let under = 0;
      for (let y = Math.max(y0, Math.ceil((b.top - box.top) / k)); y < Math.min(y1, (b.bottom - box.top) / k - 1); y++) for (let x = Math.max(x0, Math.ceil((b.left - box.left) / k)); x < Math.min(x1, (b.right - box.left) / k - 1); x++) under += ink(x, y) ? 1 : 0;
      if (under > 2) out.add('AF-4 ' + name(e) + ' lies over it: ' + path(c));
    }
  }
  return { bad: [...out], read };
};
