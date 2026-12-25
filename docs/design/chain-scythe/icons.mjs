// The Chain Scythe's icons, drawn by hand on the locked palette. Run from this folder: node icons.mjs [sheet.png]
// Writes the plain tiers, the practice and Tower scythes, and the nine abilities into assets/icons-bundle/pixel. The True, Heavy and
// Fine cuts come from tools/world-art/cut-icons.mjs afterward.
import {icon,METAL,blade} from './looks.mjs';import {createImage,put,px,onto,outline,line,get,sag} from './kit2.mjs';import {load,save,grid,ROOT,fill} from './lib.mjs';import {KEY,rgb} from './pal.mjs';
const DIR=ROOT+'assets/icons-bundle/pixel/';
const T=(spine,spineDk,mid,edge,c,w,cap)=>({b:{spine,spineDk,mid,edge},c:[...c],w:[...w],cap:[...cap]});
Object.assign(METAL,{
  practice:T('3','1','2','4','32G','gef','DCB'),
  ember:T('F','E','z','t','Z8z','cab','TtZ'),
  dawn:T('8','C','D','T','8TC','cab','T8D'),
  cobalt:T('5','x','5','6','56X','dbc','65X'),
  wolfram:T('3','1','2','Y','2y0','cab','y30'),
  thatchers:T('H','F','G','4','Dgf','gef','T8D'),
  weir:T('O','M','N','P','uvn','dbc','vun'),
  churchyard:T('1','k','0','y','1yJ','JkK','yY3'),
  first_harvest:T('8','B','D','T','DTB','gdf','T8D')});
METAL.cobalt.b.spineDk='w'==='w'?'W':'W';METAL.cobalt.c=['5','6','W'];METAL.cobalt.cap=['6','5','W'];
const S={};
for(const t of ['practice','iron','steel','mithril','rune','ember','dawn','cobalt','wolfram','thatchers','weir','churchyard','first_harvest']){
  const m=icon(t);
  if(t==='ember')for(const[x,y]of[[6,9],[9,6],[13,4],[17,5]])if(get(m,x,y))px(m,x,y,'T');
  if(t==='dawn'||t==='first_harvest')for(const[x,y]of[[8,7],[12,5]])if(get(m,x,y))px(m,x,y,'Y');
  if(t==='thatchers')put(m,['K8K','gTf','K8K'],10,18);
  if(t==='weir')put(m,['n.n','nvn','.v.'],11,17);
  if(t==='churchyard')put(m,['KyK','yYy','KyK','KyK'],10,17);
  if(t==='first_harvest')put(m,['.T.','T8T','.D.'],14,14);
  S['items/'+t+'_scythe']=m}
// ---------- abilities: the framed tile the set uses, its background clean
const FR=load(DIR+'abilities/parry.png'),BG=y=>y<9?'4a6571':y<13?'405262':y<15?'3e4e5f':y<17?'3d495c':'394256';
const tile=()=>{const m=createImage(32,32);m.data.set(FR.data);for(let y=3;y<29;y++)for(let x=3;x<29;x++)m.data.set([...rgb('#'+BG(y)),255],(y*32+x)*4);return m};
const L=()=>createImage(32,32);
const over=(m,l)=>{for(let y=3;y<29;y++)for(let x=3;x<29;x++)if(get(l,x,y)){const i=(y*32+x)*4;m.data.set(l.data.slice(i,i+4),i)}return m};
const ST={spine:'I',spineDk:'h',mid:'i',edge:'l'};
const links=(m,pts)=>{const l=L();line(pts).forEach(([x,y],i)=>{const k=i%4;px(l,x,y,k<2?'l':'i');if(k<2)px(l,x,y+1,'h')});over(m,outline(l))};
const art=(m,rows,x,y)=>{const l=L();put(l,rows,x,y);over(m,outline(l))};
const arc=(m,cx,cy,r,a0,a1,w,col)=>{const l=L();for(let a=a0;a<=a1;a+=.02){const t=(a-a0)/(a1-a0),ww=w*Math.sin(Math.PI*Math.min(1,t*.55+.45));for(let k=0;k<ww;k+=.5)px(l,Math.round(cx+Math.cos(a)*(r-k)),Math.round(cy+Math.sin(a)*(r-k)*.8),k<1?col[0]:k<2?col[1]:col[2])}over(m,outline(l))};
const HOOK=['..lll..','.liiil.','li...il','l.....I','......I','.....Ih','....Ih.'];                       // a small scythe head
const IMP=['.zz.','zZZz','ZTTZ','.ZZ.','ZZZZ','Z..Z'],ARCHER=['.nn..D','nppn.D','.SS..D','pppSSD','.pp..D','.n.n.D'];
const HEART=['.zz.zz.','zZZzZZz','zZTZZZz','.zZZZz.','..zZz..','...z...'];
const SHIELD=['llllll','lOOOOh','lOYYOh','lOYYOh','.lOOh.','..lh..'];
// a tied sheaf of wheat, and the goblin a chain drags or tangles, both big enough to read at 32 px
const SHEAF=['..T...T...T..','.T8T.T8T.T8T.','.T8T.T8T.T8T.','.D8D.T8T.D8D.','..DT.D8D.TD..','..DTD8D8DTD..','...DTDTDTD...','...ZzZzZzZ...','....DTDTD....','...DTDTDTD...','..DTD.D.DTD..','.DT.D.D.D.TD.'];
const GOB=['q...pppp...q','qq.pqqqqp.qq','.qpqqqqqqpq.','..pTTqqTTp..','..pTkqqkTp..','..pqqqqqqp..','...pkYYkp...','..gfpppfg...','.pgffffffgp.','.p.gffffg.p.','...gf..fg...','...pp..pp...'];
const A={
  reap(m){art(m,GOB,16,5);links(m,[[5,26],[10,22],[14,18]]);const l=L();onto(l,blade(32,32,[20,16,10],[24,14,10.5],(x,y)=>x<22&&y>5&&y<26,ST));over(m,outline(l));art(m,['.8.','888','.8.'],4,25);const t=L();for(const[x,y]of[[27,20],[23,23],[18,26]])line([[x,y],[x-3,y+2]]).forEach(([a,b])=>px(t,a,b,'T'));over(m,t)},
  long_cut(m){const l=L();onto(l,blade(32,32,[13,25,20],[8,29,21.5],(x,y)=>x>8&&y<27,ST));over(m,outline(l));const s=L();line([[5,17],[13,6]]).forEach(([x,y])=>px(s,x,y,'T'));line([[4,22],[8,15]]).forEach(([x,y])=>px(s,x,y,'t'));over(m,s)},
  full_circle(m){arc(m,16,16,11,-2.9,2.5,4,['l','I','h']);art(m,['.S.','SSS','xXx','xXx','x.x'],15,13)},
  shackle(m){links(m,[[11,16],[21,16]]);const cuff=['.IllI.','Ih..iI','l....i','l....i','Ih..iI','.IiiI.'];art(m,cuff,5,13);art(m,cuff,21,13);const l=L();put(l,['.T.','T.T','.T.'],15,8);put(l,['.T.','T.T','.T.'],15,21);over(m,l)},
  gather_in(m){arc(m,16,16,11,.6,5.4,3,['T','8','D']);art(m,HEART,13,13)},
  far_hook(m){links(m,[[4,27],[11,21],[18,14],[22,10]]);art(m,['.lll...','l..iIl.','....iIl','.....Ih','.....Ih','....Ih.','iiIIh..'],18,5);const l=L();[[7,15],[11,11],[15,7]].forEach(([x,y])=>line([[x,y],[x+3,y-3]]).forEach(([a,b])=>px(l,a,b,'6')));over(m,l)},
  harvest_ring(m){arc(m,16,16,12.5,-2.9,2.5,3,['T','8','D']);art(m,SHEAF,10,10)},
  tangle(m){art(m,GOB,10,9);links(m,[[5,21],[12,19],[19,20],[26,17]]);links(m,[[6,25],[14,23],[20,24],[26,22]]);links(m,[[5,8],[8,14],[9,18]]);const l=L();for(const[x,y]of[[13,5],[19,5],[24,8]])px(l,x,y,'T');over(m,l)},
  last_sheaf(m){art(m,['.OOOOOOOOOOOOOOOOO.','OPPPPPPPPPPPPPPPPPO',...Array(9).fill('OPNNNNNNNNNNNNNNNPO'),'.OPNNNNNNNNNNNNNPO.','.OPNNNNNNNNNNNNNPO.','..OPNNNNNNNNNNNPO..','...OPNNNNNNNNNPO...','....OPPNNNNNPPO....','......OOPPPOO......','........OOO........'],6,6);const l=L();put(l,SHEAF.slice(0,11),10,9);over(m,l)}};
for(const k in A){const m=tile();A[k](m);S['abilities/'+k]=m}
for(const k in S)save(DIR+k+'.png',S[k]);
if(process.argv[2]){const ref=['items/iron_warhammer','items/rune_warhammer','abilities/red_harvest','abilities/half_moon'].map(f=>load(DIR+f+'.png'));save(process.argv[2],grid([...Object.values(S),...ref],7,5))}
