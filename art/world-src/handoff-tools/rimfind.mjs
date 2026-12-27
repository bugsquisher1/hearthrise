import { readFileSync } from 'node:fs';
const R='/home/user/art-2/';
const { decodePNG } = await import(R+'tools/world-art/png.mjs');
const { lockOf } = await import(R+'tools/world-art/build.mjs'); const { gridOf } = await import(R+'src/data/world/art-budget.js');
const { ringLuminance, contrast } = await import(R+'tools/world-art/ring-contrast.mjs');
const crop=(im,x,y,w,h)=>{const d=new Uint8ClampedArray(w*h*4);for(let r=0;r<h;r++)d.set(im.data.subarray(((y+r)*im.width+x)*4,((y+r)*im.width+x+w)*4),r*w*4);return{width:w,height:h,data:d};};
const F={muster:.0285,fellfolk:.0142,holdkeep:.0275,holdguard:.0275,pyrefolk:.239,slake:.0225,ashfolk:.239,tanfolk:.043};
const grid=gridOf();
for(const k of process.argv.slice(2)){const [set,id]=k.split('/');
  const sc=JSON.parse(readFileSync(`${R}art/world/${k}.json`)); const sheet=decodePNG(readFileSync(`${R}art/world/${k}.png`));
  const [fw,fh]=grid.classes[sc.class].frame, order=Object.keys(sc.anims[0].dirs);
  const still=['s','e','n','w'].map(d=>crop(sheet,0,order.indexOf(d)*fh,fw,fh));
  const rate=(o)=>still.map(im=>contrast(ringLuminance(lockOf({...sc,lift:undefined,rim:undefined,...o},im)),F[set]));
  const row=[];
  for(const lift of [0,1,2,3]) { row.push(`L${lift} plain ${rate({lift:lift||undefined}).map(x=>x.toFixed(1)).join('/')}`);
    const hits=[]; if(set!=='pyrefolk'&&set!=='ashfolk') for(let s=1;s<=6;s++) for(let o=1;o<=8;o++){ let r; try{r=Math.min(...rate({lift:lift||undefined,rim:{steps:s,into:{shadow:['stone',o]}}}));}catch{continue} if(r>=3.02) {hits.push([s+o,`${s}/${o}(${r.toFixed(2)})`]);break;} }
    hits.sort((a,b)=>a[0]-b[0]); if(hits.length) row.push('  '+hits.slice(0,3).map(h=>h[1]).join(' ')); }
  console.log(k,'now L'+(sc.lift||0),sc.rim?`${sc.rim.steps}/${Object.values(sc.rim.into||{x:[0,0]})[0][1]}`:'-','\n   '+row.join('\n   '));
}
