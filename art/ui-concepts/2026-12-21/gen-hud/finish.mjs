// free finishing: palette snap, exact-size crops, the low-supply state, coal strip preview. No generation.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {decodePNG,encodePNG,createImage,crop} from '../../../../tools/world-art/png.mjs';
const m=JSON.parse(readFileSync('manifest.json')),PAL=m.palette.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));
const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
const lab=([r,g,b])=>{[r,g,b]=[r,g,b].map(lin);const X=f((.4124*r+.3576*g+.1805*b)/.95047),Y=f(.2126*r+.7152*g+.0722*b),Z=f((.0193*r+.1192*g+.9505*b)/1.08883);return[116*Y-16,500*(X-Y),200*(Y-Z)]};
const PL=PAL.map(lab),near=c=>{const l=lab(c);let b=0,d=1e9;PL.forEach((p,i)=>{const e=(p[0]-l[0])**2+(p[1]-l[1])**2+(p[2]-l[2])**2;if(e<d){d=e;b=i}});return PAL[b]};
const rd=p=>decodePNG(readFileSync(p)),wr=(p,i)=>writeFileSync(p,encodePNG(i));
const snap=i=>{for(let q=0;q<i.data.length;q+=4)if(i.data[q+3]>127){i.data.set(near([...i.data.subarray(q,q+3)]),q);i.data[q+3]=255}else i.data.fill(0,q,q+4);return i};
const put=(d,s,ox,oy)=>{for(let y=0;y<s.height;y++)for(let x=0;x<s.width;x++){const q=(y*s.width+x)*4,X=x+ox,Y=y+oy;if(s.data[q+3]&&X>=0&&Y>=0&&X<d.width&&Y<d.height)d.data.set(s.data.subarray(q,q+4),(Y*d.width+X)*4)}return d};
mkdirSync('picks',{recursive:true});
for(const n of[2,4])wr(`medallion/medallion-0${n}-snapped.png`,snap(rd(`medallion/medallion-0${n}.png`)));
for(const n of[4,5]){const s=crop(snap(rd(`socket-rest/socket-rest-0${n}-raw32.png`)),5,5,22,22);wr(`socket-rest/socket-rest-0${n}.png`,s);
 const l=crop(s,0,0,22,22);for(let x=1;x<=20;x++){const e=Math.min(x-1,20-x);l.data.set([...PAL[m.palette.indexOf(e>=5?'#b24e1e':'#74211a')],255],(22+x)*4)}mkdirSync('socket-low',{recursive:true});wr(`socket-low/socket-low-0${n}.png`,l)}
wr('picks/medallion-96.png',rd('medallion/medallion-02-snapped.png'));wr('picks/socket-rest-22.png',rd('socket-rest/socket-rest-05.png'));wr('picks/socket-low-22.png',rd('socket-low/socket-low-05.png'));
wr('picks/coin-12.png',crop(rd('coin/coin-03.png'),2,2,12,12));
wr('picks/coal-left-48x24.png',rd('coal-left/coal-left-02.png'));wr('picks/coal-right-48x24.png',rd('coal-right/coal-right-02.png'));
wr('picks/coal-mid-32x24.png',put(createImage(32,24),rd('coal-mid/coal-mid-03.png'),0,1)); // sits on the same bottom row as the corners
const st=createImage(48*2+32*5,24);put(st,rd('picks/coal-left-48x24.png'),0,0);for(let i=0;i<5;i++)put(st,rd('picks/coal-mid-32x24.png'),48+i*32,0);put(st,rd('picks/coal-right-48x24.png'),208,0);wr('coal-strip-preview.png',st);
const set=new Set(PAL.map(String));for(const p of['medallion-96','socket-rest-22','socket-low-22','coin-12','coal-left-48x24','coal-right-48x24','coal-mid-32x24']){const i=rd(`picks/${p}.png`);let off=0,semi=0;for(let q=0;q<i.data.length;q+=4){const a=i.data[q+3];if(a&&a<255)semi++;if(a&&!set.has(String([...i.data.subarray(q,q+3)])))off++}console.log(p,i.width+'x'+i.height,'off-palette',off,'semi',semi)}
// manifest: billed cost per take (every batch moved the balance by exactly 5 per take), and notes
for(const t of m.takes)if(t.status==='completed')t.gens=5;
const by={};for(const t of m.takes)by[t.asset]=(by[t.asset]||0)+t.gens;m.gens_by_asset=by;
m.picks={medallion:'medallion-02 (palette-snapped)','socket-rest':'socket-rest-05','socket-low':'script recolour of the pick, top edge only, 0 gens',coin:'coin-03','coal-left':'coal-left-02','coal-right':'coal-right-02','coal-mid':'coal-mid-03 (moved down 1px)'};
writeFileSync('manifest.json',JSON.stringify(m,null,1)+'\n');console.log(by,Object.values(by).reduce((a,b)=>a+b),m.gens_total);
