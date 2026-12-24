// node docs/handover/big-update-picture/make.mjs   draws big-update.png, the Discord picture for the Christmas update (1200x1500).
// town.png is Havora in its Christmas snow and talents.png the Talents window, both photographed from the game at whole-pixel sizes.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('/')('playwright');
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), root = '../../../';
const src = (p, type = 'image/png') => `data:${type};base64,${readFileSync(at(p)).toString('base64')}`;
const font = (family, file, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(${src(root + 'assets/fonts/' + file + '.woff2', 'font/woff2')})}`;
/* the game's own pixel lettering, from the sign-in scene */
const scene = readFileSync(at(root + 'art/ui-concepts/2026-12-21/first-steps/scene.js'), 'utf8');
const lettering = scene.slice(scene.indexOf('function wordmark('), scene.indexOf('return[W,H,mid,top]}') + 'return[W,H,mid,top]}'.length);
/* abilities that are new in this update */
const ABILITIES = ['take_cover', 'lunge', 'kindled_edge', 'crack_plate', 'harrow', 'red_harvest', 'siege_bolt', 'firepot'];
const html = `<style>${font('Cinzel', 'cinzel-latin-700-normal', 700)}${font('Alegreya Sans', 'alegreya-sans-latin-700-normal', 700)}
*{box-sizing:border-box;margin:0}body{width:1200px;height:1500px;position:relative;overflow:hidden;background:#14161a url(${src(root + 'assets/ui/iron/charcoal.png')});background-size:256px;image-rendering:pixelated;font:700 60px/1 'Alegreya Sans';color:#ece6da}
body>*{position:absolute}img{display:block;image-rendering:pixelated}
#name{left:50%;top:30px;transform:translateX(-50%);image-rendering:pixelated}
#town{left:0;top:190px;width:1200px;height:750px;border-block:6px solid #ff8a3c;object-fit:cover}
#xmas{left:40px;top:222px;color:#241a16;font:700 68px/1 Cinzel}#xmas b{display:block;font-size:156px;line-height:1;color:#9c1f1f;margin:0 0 -4px -6px}
h2{left:0;width:1200px;text-align:center;font:700 58px/1 Cinzel;color:#f0c674;white-space:nowrap}
#row{left:36px;top:1056px;display:flex;gap:14.85px}#row img{width:128px;clip-path:polygon(4px 0,124px 0,124px 4px,128px 4px,128px 124px,124px 124px,124px 128px,4px 128px,4px 124px,0 124px,0 4px,4px 4px)}
#tal{left:36px;top:1248px;width:640px;height:200px;-webkit-mask:linear-gradient(90deg,#000 88%,transparent)}</style>
<canvas id="name"></canvas><img id="town" src="${src('town.png')}">
<div id="xmas"><b>+25%</b><span>Level XP</span></div>
<h2 style="top:972px">Abilities for Every Weapon</h2><div id="row">${ABILITIES.map((a) => `<img src="${src(root + `assets/icons-bundle/pixel/abilities/${a}.png`)}">`).join('')}</div>
<img id="tal" src="${src('talents.png')}">
<h2 style="top:1270px;left:690px;width:474px;text-align:left;line-height:1.35">New Talents<br>8 New Traits</h2>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 1500 } });
await p.setContent(html);
await p.addScriptTag({ content: `const el=(t)=>document.createElement(t),BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>v/16);function rng(s){return()=>{s=s*16807%2147483647;return s/2147483647}}${lettering}` });
await p.evaluate(async () => {
  await document.fonts.load('700 40px Cinzel'); await document.fonts.ready;
  /* a word at a time: the lettering closes up a space */
  const words = ['THE', 'CHRISTMAS', 'UPDATE'].map((w) => { const c = el('canvas'); wordmark(c, 28, 1, w); return c; }), gap = 8;
  const c = document.getElementById('name'), x = c.getContext('2d');
  c.width = words.reduce((n, w) => n + w.width, gap * (words.length - 1)); c.height = words[0].height;
  let left = 0; for (const w of words) { x.drawImage(w, left, 0); left += w.width + gap; }
  c.style.width = c.width * Math.floor(1196 / c.width) + 'px';
});
await p.screenshot({ path: at('big-update.png') });
await b.close();
