// node refs.mjs : renders the script-drawn seal, bag seal and scroll from ../report/seal.js as reference pictures. No generation.
import {readFileSync,writeFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire('R:/the game/the game/package.json')('playwright');
const b=await chromium.launch(),p=await b.newPage();await p.setContent('<body></body>');await p.addScriptTag({content:readFileSync(new URL('../report/seal.js',import.meta.url),'utf8')});
const o=await p.evaluate(()=>{const mk=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));return c.toDataURL()};const r={};
 for(const k of ['rare','very_rare','signature']){r['seal-'+k]=mk(48,48,x=>{SEAL.tails(x,23,20,17,k);SEAL.draw(x,23,20,17,k)});
  r['bag-'+k]=mk(24,24,x=>{});}
 r.scroll=mk(208,48,x=>SEAL.scroll(x,104,23,196,30,{seed:8}));return r});
const o2=await p.evaluate(async()=>{const r={};for(const k of ['rare','very_rare','signature']){const i=new Image;i.src=SEAL.icon(k);await i.decode();const c=document.createElement('canvas');c.width=c.height=24;c.getContext('2d').drawImage(i,1,1);r['bag-'+k]=c.toDataURL()}return r});
for(const [k,v] of Object.entries({...o,...o2}))writeFileSync(new URL(`ref/${k}.png`,import.meta.url),Buffer.from(v.split(',')[1],'base64'));await b.close();
// the open sheet, from sheetArt() and roll() in ../report/index.html, without the ink drawing: squeezed to the canvas the endpoint takes (256 x 88)
{const src=readFileSync(new URL('../report/index.html',import.meta.url),'utf8'),L=src.split('\n'),at=s=>L.findIndex(l=>l.startsWith(s)),part=(a,b)=>L.slice(at(a),at(b)).join('\n');
 let code=part('const hash=','function paper(')+'\n'+part('function paper(','function sheetArt(')+'\n'+part('function sheetArt(','function roll(')+'\n'+part('function roll(','const FIRE4=');
 code=code.replace(/ \/\/ ink: the hearth arch[\s\S]*? return c\}/,' return c}');
 const b=await chromium.launch(),p=await b.newPage();await p.setContent('<body></body>');
 const u=await p.evaluate(code=>new Function(`const PW=256,PH=88;let EMB=[];const el=t=>document.createElement(t);${code.replace(/\[\[12,86,15\][^;]*/,'[[12,76,13],[250,74,11],[252,22,5]]')};const s=sheetArt(),c=el('canvas');c.width=PW;c.height=PH;const x=c.getContext('2d');x.drawImage(s,0,4,PW,80,0,4,PW,80);roll(x,1,9,248);roll(x,76,9,248);return c.toDataURL()`)(),code);
 writeFileSync(new URL('ref/sheet.png',import.meta.url),Buffer.from(u.split(',')[1],'base64'));await b.close()}
