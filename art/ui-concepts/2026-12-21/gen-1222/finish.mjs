// node finish.mjs <block> [asset=take ...]   snaps every take to its palette (takes/ holds the raw), draws sheet.png of all takes; with picks, writes picks. No generation.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {decodePNG,encodePNG,createImage} from '../../../../tools/world-art/png.mjs';import {BLOCKS} from './jobs.mjs';
const [block,...picks]=process.argv.slice(2),B=BLOCKS[block],D=join(dirname(fileURLToPath(import.meta.url)),'..',B.dir),MAN=join(D,'manifest.json'),m=JSON.parse(readFileSync(MAN));
const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
const lab=([r,g,b])=>{[r,g,b]=[r,g,b].map(lin);const X=f((.4124*r+.3576*g+.1805*b)/.95047),Y=f(.2126*r+.7152*g+.0722*b),Z=f((.0193*r+.1192*g+.9505*b)/1.08883);return[116*Y-16,500*(X-Y),200*(Y-Z)]};
const snap=(i,pal)=>{const P=pal.map(h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16))),L=P.map(lab);let off=0,semi=0;for(let q=0;q<i.data.length;q+=4){const a=i.data[q+3];if(a>0&&a<255)semi++;if(a>127){const c=[...i.data.subarray(q,q+3)],l=lab(c);let b=0,d=1e9;L.forEach((p,k)=>{const e=(p[0]-l[0])**2+(p[1]-l[1])**2+(p[2]-l[2])**2;if(e<d){d=e;b=k}});if(d>.01)off++;i.data.set(P[b],q);i.data[q+3]=255}else i.data.fill(0,q,q+4)}return{i,off,semi}};
const box=i=>{let a=[i.width,i.height,-1,-1];for(let y=0;y<i.height;y++)for(let x=0;x<i.width;x++)if(i.data[(y*i.width+x)*4+3])a=[Math.min(a[0],x),Math.min(a[1],y),Math.max(a[2],x),Math.max(a[3],y)];return a};
// a pick that stands on something is moved down whole pixels so its lowest pixel is on the bottom row
const floor=i=>{const d=i.height-1-box(i)[3],o=createImage(i.width,i.height);for(let y=0;y+d<i.height;y++)o.data.set(i.data.subarray(y*i.width*4,(y+1)*i.width*4),(y+d)*i.width*4);return o};
mkdirSync(join(D,'snapped'),{recursive:true});const done=m.takes.filter(t=>t.status==='completed'),ims={};
for(const t of done){const r=snap(decodePNG(readFileSync(join(D,t.file))),t.palette);ims[t.key]=r.i;t.snapped=t.file.replace('takes/','snapped/');writeFileSync(join(D,t.snapped),encodePNG(r.i));console.log(t.key,r.i.width+'x'+r.i.height,'box',box(r.i).join(),'was off-palette',r.off,'soft',r.semi)}
const pick=Object.fromEntries(picks.map(p=>p.split('=')));if(picks.length){const PD=block==='book'?D:join(D,'picks');mkdirSync(PD,{recursive:true});m.picks={};for(const a in pick){const k=`${a}:${pick[a]}`;if(!ims[k])throw Error('no take '+k);writeFileSync(join(PD,a+'.png'),encodePNG(block==='work'||a.startsWith('gold-')?floor(ims[k]):ims[k]));m.picks[a]=k}}
m.gens_by_asset={};for(const t of m.takes)m.gens_by_asset[t.asset]=(m.gens_by_asset[t.asset]||0)+(t.gens||0);writeFileSync(MAN,JSON.stringify(m,null,1)+'\n');
