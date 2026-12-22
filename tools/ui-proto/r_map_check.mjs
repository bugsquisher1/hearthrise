// Label collision check for the R-map charts: every chart text against every other text, stamp, pin and the river, at 1920 and 2560.
// node tools/ui-proto/r_map_check.mjs   (prints each overlap in chart units; silence means clean)
import { chromium } from '/home/user/hearthrise/node_modules/playwright/index.mjs';
const DIR = '/home/user/hearthrise/docs/design/ui-overhaul/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--allow-file-access-from-files'] });
for (const st of ['early', 'locked', 'advanced']) for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  await pg.goto('file://' + DIR + 'R-map-' + st + '.html'); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(200);
  const r = await pg.evaluate(async () => {
    // alpha masks of every stamp, so a label is only flagged where it covers drawn ink, not the empty part of a wood's box
    const masks = {};
    for (const href of new Set([...document.querySelectorAll('svg.chart image')].map((i) => i.getAttribute('href')))) {
      const im = new Image(); im.src = href; await im.decode();
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
      masks[href] = { w: im.width, h: im.height, d: cx.getImageData(0, 0, im.width, im.height).data };
    }
    const svg = [...document.querySelectorAll('svg.chart')].find((e) => getComputedStyle(e).display !== 'none'); const out = [];
    const box = (el) => { const b = el.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height, el }; };
    const hit = (a, c, m = 0.5) => a.x < c.x + c.w - m && c.x < a.x + a.w - m && a.y < c.y + c.h - m && c.y < a.y + a.h - m;
    const texts = [...svg.querySelectorAll('text')].map(box);
    const others = [...svg.querySelectorAll('image, rect')].filter((e) => !(e.getAttribute('fill') || '').includes('water')).map(box);
    const pts = [];
    for (const p of svg.querySelectorAll('path, rect')) {
      const s = (p.getAttribute('stroke') || '') + (p.getAttribute('fill') || '');
      if (!s.includes('water')) continue;
      if (p.tagName === 'rect') { const b = p.getBBox(); pts.push({ x: b.x, y: b.y, w: b.width, h: b.height }); continue; }
      const L = p.getTotalLength(); for (let i = 0; i < L; i += 2) { const q = p.getPointAtLength(i); pts.push({ x: q.x - 1.5, y: q.y - 1.5, w: 3, h: 3 }); }
    }
    const name = (t) => t.el.textContent;
    const inked = (a, o) => { const m = masks[o.el.getAttribute('href')]; if (!m) return true;
      for (let y = Math.max(0, Math.floor(a.y - o.y)); y < Math.min(m.h, Math.ceil(a.y + a.h - o.y)); y++)
        for (let x = Math.max(0, Math.floor(a.x - o.x)); x < Math.min(m.w, Math.ceil(a.x + a.w - o.x)); x++) if (m.d[(y * m.w + x) * 4 + 3] > 0) return true;
      return false; };
    const W = svg.viewBox.baseVal;
    for (const t of texts) {
      // own text box only: trim the line's descender room
      const tb = { x: t.x, y: t.y + 1, w: t.w, h: t.h - 2 };
      if (tb.x < 0 || tb.y < 0 || tb.x + tb.w > W.width || tb.y + tb.h > W.height) out.push('EDGE ' + name(t));
      for (const u of texts) if (u !== t && u.el.parentNode !== t.el.parentNode && hit(tb, u) && name(t) < name(u)) out.push('TEXT ' + name(t) + ' / ' + name(u));
      const plate = t.el.parentNode.tagName === 'g' && t.el.parentNode.querySelector(':scope > rect.plate'); if (plate) { const p = box(plate); if (tb.x >= p.x - .5 && tb.x + tb.w <= p.x + p.w + .5 && tb.y >= p.y - .5 && tb.y + tb.h <= p.y + p.h + .5) continue; }
      for (const o of others) if (o.el.parentNode !== t.el.parentNode && hit(tb, o) && inked(tb, o)) out.push('ART ' + name(t) + ' / ' + (o.el.getAttribute('href') || 'pin ' + o.el.parentNode.querySelector('text')?.textContent));
      if (pts.some((p) => hit(tb, p))) out.push('WATER ' + name(t));
    }
    // pins and seals cut by the sheet edge
    const sh = document.querySelector('.sheet'), so = sh.getBoundingClientRect(), sheet = { left: so.left + sh.clientLeft, top: so.top + sh.clientTop, right: so.left + sh.clientLeft + sh.clientWidth, bottom: so.top + sh.clientTop + sh.clientHeight };
    for (const im of svg.querySelectorAll('image[href*=seal]')) { const r = im.getBoundingClientRect(); if (r.left < sheet.left || r.right > sheet.right || r.top < sheet.top || r.bottom > sheet.bottom) out.push('CUT ' + im.getAttribute('href') + ' ' + Math.round(r.left) + ',' + Math.round(r.top)); }
    return [...new Set(out)];
  });
  console.log(st, w, r.length ? '\n  ' + r.join('\n  ') : 'clean');
  await pg.close();
}
await b.close();
