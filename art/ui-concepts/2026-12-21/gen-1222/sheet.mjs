// node sheet.mjs <block> : contact-sheet.png of every snapped take, one row an asset, picks underlined and named PICK and repeated at 1x and 2x. Ink studies on paper.
import {readFileSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {decodePNG,encodePNG,createImage} from '../../../../tools/world-art/png.mjs';import {BLOCKS} from './jobs.mjs';
const B=BLOCKS[process.argv[2]],s=B.scale,D=join(dirname(fileURLToPath(import.meta.url)),'..',B.dir),m=JSON.parse(readFileSync(join(D,'manifest.json')));
const F={A:'757','B':'',a:'25755',b:'65656',c:'34443',d:'65556',e:'74647',f:'74644',g:'34553',h:'55755',i:'72227',j:'11152',k:'55655',l:'44447',m:'57755',n:'65555',o:'25552',p:'65644',q:'25563',r:'65655',s:'34216',t:'72222',u:'55557',v:'55552',w:'55775',x:'55255',y:'55222',z:'71247',0:'75557',1:'26227',2:'61247',3:'61216',4:'55711',5:'74616',6:'34757',7:'71222',8:'75757',9:'75716','-':'00700',_:'00007'};
const rows={};for(const t of m.takes)if(t.snapped)(rows[t.asset]??=[]).push(t);
const L=Object.values(rows),W=Math.max(...L.map(r=>r.reduce((a,t)=>a+t.size[0]*s+20,16)+r[0].size[0]*3+30)),R=['kitchen','forge','workshop','library'].map(b=>[1,2,3,4,5].map(n=>`${b}-t${n}`).filter(k=>m.picks?.[k])).filter(r=>r.length>1),GA=['mining','fishing','farming','woodcutting','artificing'].filter(k=>m.picks?.[k]),BT=R.length*118,TOP=BT+(GA.length?138:0),H=L.reduce((a,r)=>a+r[0].size[1]*s+40,16+TOP),c=createImage(W,H);
const fill=(x,y,w,h,k)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(i>=0&&j>=0&&i<W&&j<H)c.data.set([...k,255],(j*W+i)*4)};
const text=(t,x,y,k)=>{for(const ch of t.toLowerCase()){const g=F[ch];if(g)[...g].forEach((v,j)=>{for(let b=0;b<3;b++)if(+v>>(2-b)&1)fill(x+b*2,y+j*2,2,2,k)});x+=8}};
const img=(p,x,y,z,paper)=>{const i=decodePNG(readFileSync(join(D,p)));if(paper)fill(x,y,i.width*z,i.height*z,[216,198,160]);for(let j=0;j<i.height;j++)for(let k=0;k<i.width;k++){const q=(j*i.width+k)*4;if(i.data[q+3])fill(x+k*z,y+j*z,z,z,[...i.data.subarray(q,q+3)])}};
fill(0,0,W,H,[29,32,36]);let y=16+TOP;
// the picks of each bench as one ladder at 2x on one ground line, one row a bench
R.forEach((K,r)=>K.forEach((k,n)=>{img(`picks/${k}.png`,16+n*148,16+r*118,2);text(k,16+n*148,102+r*118,[230,201,134])}));
// the gathering places and the Artificing tray, one picture each, under their own heading
if(GA.length){text('gathering',16,16+BT,[226,217,197]);GA.forEach((k,n)=>{img(`picks/${k}.png`,16+n*148,36+BT,2);text(k,16+n*148,122+BT,[230,201,134])})}
for(const r of L){let x=16;const paper=r[0].asset.endsWith('-study');let pk;for(const t of r){const p=m.picks?.[t.asset]===t.key,k=p?[230,201,134]:[226,217,197];img(t.snapped,x,y,s,paper);const b=y+t.size[1]*s+6;text(`${t.asset} ${t.take}${p?' pick':''}`,x,b,k);if(p){pk=t;fill(x,b+13,t.size[0]*s,2,k)}x+=t.size[0]*s+20}
 if(pk){img(pk.snapped,x,y,1,paper);img(pk.snapped,x+pk.size[0]+10,y,2,paper)}y+=r[0].size[1]*s+40}
writeFileSync(join(D,'contact-sheet.png'),encodePNG(c));console.log(W+'x'+H);
if(TOP){const w=16+5*148,h=TOP+16,o=createImage(w,h);for(let y=0;y<h;y++)o.data.set(c.data.subarray(y*W*4,(y*W+w)*4),y*w*4);writeFileSync(join(D,GA.length?'benches-five-rows.png':'benches-four-rows.png'),encodePNG(o));console.log(w+'x'+h)}
