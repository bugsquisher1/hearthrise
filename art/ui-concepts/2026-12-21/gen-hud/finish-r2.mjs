// round 2 medallion finishing, no generation: snap to the brief's palette, clip to the circle, flatten the two channels, check the ring sizes, draw an in-use preview.
import {readFileSync,writeFileSync} from 'node:fs';import {decodePNG,encodePNG,createImage} from '../../../../tools/world-art/png.mjs';import {G,guide} from './guide-r2.mjs';
const HEX=['#171918','#1d2024','#2a2f36','#3d434b','#6a7380','#8f98a4','#aeb7c2','#4a3b24','#6b5632','#8f7445','#b59658','#e6c986','#ffe2a6','#3a160c','#74211a','#b24e1e','#e08a3e','#f6b45a','#ffd994','#ffe9b8'],PAL=HEX.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));
const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
const lab=c=>{const[r,g,b]=[...c].map(lin),X=f((.4124*r+.3576*g+.1805*b)/.95047),Y=f(.2126*r+.7152*g+.0722*b),Z=f((.0193*r+.1192*g+.9505*b)/1.08883);return[116*Y-16,500*(X-Y),200*(Y-Z)]};
const PL=PAL.map(lab),near=l=>{let b=0,d=1e9;PL.forEach((p,i)=>{const e=(p[0]-l[0])**2+(p[1]-l[1])**2+(p[2]-l[2])**2;if(e<d){d=e;b=i}});return b};
const picks=process.argv.slice(2),man=JSON.parse(readFileSync('manifest.json')),R=man.medallion_r2,checks={};
const chan=(x,y,gd)=>{const r=Math.hypot(x-49.5,y-49.5),q=(y*100+x)*4;return((r>35.6&&r<=39.6)||(r>23.4&&r<=32.4))&&gd.data[q]===0x17};
const live=(im,hp,mp,xp)=>{const c=createImage(100,100);c.data.set(im.data);const PI=Math.PI,h=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));for(let y=0;y<100;y++)for(let x=0;x<100;x++){const dx=x-49.5,dy=y-49.5,r=Math.hypot(dx,dy);let col;
 if(r>23.4&&r<=32.4){const an=Math.atan2(Math.abs(dx),dy),g=.2,L=dx<0;if(an<g||an>PI-g)continue;const t=(an-g)/(PI-2*g),fr=L?hp:mp,e=Math.abs(t-fr)*(PI-2*g)*r;if(t<=fr)col=e<1.3?(L?'#f0a48c':'#b4d2f2'):r>31?(L?'#74211a':'#28507f'):r>29.2?(L?'#9a2f20':'#3a6eb0'):r>25.2?(L?'#c0452f':'#5b93d6'):(L?'#9a2f20':'#3a6eb0')}
 else if(r>35.6&&r<=39.6){let a=Math.atan2(dx,-dy);if(a<0)a+=PI*2;const q=a/(PI*2),tk=Math.abs(((q*10)+.5)%1-.5)/10*2*PI*r;if(tk>=.6&&q<=xp)col=(xp-q)*2*PI*r<1.6?'#ffe2a6':r>38.6?'#6b5632':r>36.6?'#c9a55c':'#8f7445'}
 if(col)c.data.set(h(col),(y*100+x)*4)}return c};
for(const k in G){let raw;try{raw=decodePNG(readFileSync(`medallion-r2/${k}-raw.png`))}catch{continue}
 const gd=guide(G[k]),o=createImage(100,100);let ch=0,bright=0,line=0,hit=0,empty=0;
 for(let y=0;y<100;y++)for(let x=0;x<100;x++){const q=(y*100+x)*4,r=Math.hypot(x-49.5,y-49.5);if(r>49.3)continue;if(raw.data[q+3]<128)empty++;
  const l=lab(raw.data.subarray(q,q+3));let i=raw.data[q+3]<128||r>48.2&&r<=49.3?0:near(l);
  if(r<G[k].disc&&i<3&&l[0]>9&&l[1]>4)i=13; // dark brown brick has no brown in the palette: keep it warm instead of letting it go black
  if(chan(x,y,gd)){ch++;if(l[0]>16)bright++;i=0}
  if(r>33.6&&r<=34.4){line++;if(l[0]>22)hit++}
  o.data.set([...PAL[i],255],q)}
 checks[k]={size:raw.width+'x'+raw.height,channel_pixels:ch,channel_pixels_not_dark_in_raw:bright,middle_line_on_radius_pct:Math.round(hit/line*100),holes_in_circle_raw:empty};
 writeFileSync(`medallion-r2/${k}.png`,encodePNG(o));writeFileSync(`medallion-r2/live-${k}.png`,encodePNG(live(o,.86,.7,.4)))}
console.log(checks);
if(picks.length===2){picks.forEach((k,i)=>writeFileSync(`picks/medallion-r2-${'ab'[i]}.png`,readFileSync(`medallion-r2/${k}.png`)));
 for(const t of R.takes){const k=t.file.match(/\/(\w+)-raw/)[1];t.gens=6;t.finished=`medallion-r2/${k}.png`;t.check=checks[k]}
 R.palette=HEX;R.picks={'medallion-r2-a':picks[0],'medallion-r2-b':picks[1]};R.finish='palette snap, circle clip, both channels flattened to #171918 (scripted, 0 generations). live-*.png adds sample health, mana and experience arcs for viewing only.';writeFileSync('manifest.json',JSON.stringify(man,null,1)+'\n')}
