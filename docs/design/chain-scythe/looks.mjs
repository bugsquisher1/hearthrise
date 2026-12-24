import {createImage,frame,put,px,re,cut,clr,at,get,onto,outline,line,haft,chain,sag} from './kit2.mjs';
const STEEL={spine:'I',spineDk:'h',mid:'i',edge:'l'};
// a crescent: inside circle (cx,cy,r), outside circle (ix,iy,ir); test limits the arc
export function blade(w,h,[cx,cy,r],[ix,iy,ir],test,m=STEEL){const c=createImage(w,h),inn=(x,y)=>Math.hypot(x-cx,y-cy)<=r&&Math.hypot(x-ix,y-iy)>ir&&test(x,y);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(inn(x,y)){const dO=r-Math.hypot(x-cx,y-cy),dI=Math.hypot(x-ix,y-iy)-ir;px(c,x,y,dI<1?m.edge:dO<1.05?(y-cy<0&&x-cx<r*.55?m.spine:m.spineDk):m.mid)}return outline(c)}
const W=64,H=64;
export const LOOKS={};
// ---------- A: THE GLEANER. linen hood over a soot coat, a full scythe whose blade rides on a chain
const linen={'0':'3','1':'4',D:'y',S:'2',b:'2',e:'3',J:'K',j:'J'};
function gleanerCloth(im,hoodBox,shoulderTest){
  re(im,[0,0,63,63],{T:'0','8':'j',t:'1',Z:'j',x:'J',y:'0',B:'j',C:'J',D:'1',X:'J',z:'J'},(x,y)=>y>=31&&y<54&&!hoodBox(x,y));
  re(im,[0,0,63,63],{'0':'4','1':'y',D:'Y',S:'3',b:'2',e:'3',c:'2',Z:'3',T:'3',C:'2',X:'2','2':'4'},(x,y)=>hoodBox(x,y));
  return im}
LOOKS.gleaner=()=>{
  const b=frame('heroes','outfit_sweeps_coat','idle','se',0);
  gleanerCloth(b,(x,y)=>(y<=30&&x>=25)||(y<=34&&x<=33)||(y<=33&&x>=37));
  const o=createImage(W,H);
  onto(o,haft(W,H,[43,57],[43,16],'e','b',[1,0],i=>i%15===7?['H','F']:null));
  onto(o,blade(W,H,[44,31,17.5],[40.5,38,20.5],(x,y)=>x>=43&&y<33));
  put(o,['KKKK','KlIK','KIiK','KIiK','KKKK'],42,13);
  onto(o,b);
  // the hand over the haft
  put(o,['KKKK','KSsSK','KsSsK','KKKK'],40,40);
  // the chain, from the heel up to the far hand
  onto(o,chain(W,H,sag([43,56],[33,60],[27,44])));
  return o};
LOOKS.gleaner_reap=()=>{
  const b=frame('heroes','outfit_sweeps_coat','attack','se',3);
  gleanerCloth(b,(x,y)=>(y<=30&&x>=26)||(y<=33&&x<=31));
  const o=createImage(W,H);
  onto(o,chain(W,H,sag([13,24],[6,54],[27,45])));
  onto(o,haft(W,H,[12,25],[31,44],'e','b',[1,0],i=>i%15===7?['H','F']:null));
  put(o,['.KKK.','KlIiK','KIihK','.KKK.'],9,22);
  onto(o,b);
  onto(o,chain(W,H,sag([36,42],[45,47],[49,37])));
  put(o,['KKKK','KSSsK','KSseK','KKKK'],48,33);
  return o};
// ---------- B: THE GAOLER. bare arms, a black hood and an iron collar, the chain crossed on the chest; a short hooked scythe
const bare={'3':'S','2':'s','1':'s','0':'e','4':'S','l':'S'};
const HOOD=['....KKKK....','..KK1000KK..','.K211000jjK.','.K21000jjjjK','K210000jjjjK','K21000jjjjjK','K1000jKKKjKK','K1000jKsKjsK','K100jjjjjjjK','K10jjjjjjjjK','.K0jjjjjjjK.','.KHlHGHHGFK.','..KGFFGFFK..'];
const LEGS=['KebaKaKKKKK','KaabKbKaabK','.KeeK.KKe1K','.KeebKKeeK.','.KaabK.KKKK','.KaabK.KaaK','.KaabK.KaaK','.KaabK.KadaK'];
LOOKS.gaoler=()=>{
  const b=cut(frame('heroes','outfit_berserker','idle','se',0),frame('hunt-weapons','outfit_berserker_weapon','idle','se',0));
  re(b,[20,28,45,37],bare,(x,y)=>x<30||x>36||y>30);
  re(b,[26,31,38,42],{e:'S',a:'s',c:'s',z:'S',b:'e','0':'e'});
  re(b,[26,41,40,50],{z:'d',a:'c',b:'b'},(x,y)=>y>=43);
  put(b,LEGS,27,48);for(const [x,y] of [[44,44],[44,45],[44,46],[45,46],[45,47],[41,47],[40,48],[40,49],[41,49],[41,50],[41,51],[41,48],[42,47],[42,48],[43,48],[46,46],[45,45],[45,44]])clr(b,x,y);
  put(b,HOOD,28,20);
  const o=createImage(W,H);
  onto(o,b);
  onto(o,chain(W,H,[[27,33],[37,42]],['l','I','h']));onto(o,chain(W,H,[[38,33],[28,42]],['l','I','h']));
  // short scythe in the near hand
  const wpn=createImage(W,H);
  onto(wpn,haft(W,H,[25,52],[19,33],'e','b'));
  onto(wpn,blade(W,H,[13,40,10.5],[15.5,44,10],(x,y)=>x<=20&&y<43));
  put(wpn,['KKKKK','KlIiK','KIihK','KKKKK'],17,30);
  onto(o,wpn);put(o,['.KKK.','KSSsK','KSseK','.KKK.'],21,43);
  // the coil and the weight in the far hand
  onto(o,chain(W,H,[[43,45],[43,49],[44,52]]));put(o,['.KKK.','KlIiK','KIihK','KihhK','.KKK.'],42,52);
  put(o,['KKKK','KSsK','KseK','KKKK'],40,43);
  return o};
// ---------- C: THE HARVEST KNIGHT. blackened iron, brass edges and a barley plume; the broad war scythe
const KLEGS=['.KKCgKKgCKKK.','.KIihKKIihK..','.KIihKKIihK..','.KhiFKKhiFK..','.KKKKKKKKKK..','.KIIhKKIIhK..','.KIihKKIihK..','.KihFKKihFK..','.KihFKKihFK..','.KIihKKIiihK.','.KIiihKKKKKK.','.KKKKKK......'];
const dark={'4':'I',l:'i','3':'h','2':'F','1':'E',H:'h','0':'E'};
LOOKS.knight=()=>{
  const b=cut(frame('heroes','outfit_knight','idle','se',0),frame('hunt-weapons','outfit_knight_weapon','idle','se',0));
  for(let y=33;y<=50;y++)for(let x=(y<40?40:y<48?40:41);x<64;x++)clr(b,x,y);
  re(b,[0,28,63,63],dark);re(b,[0,20,63,28],{Z:'g',X:'f','3':'d'},(x,y)=>x<33);
  re(b,[0,30,63,63],{W:'C',w:'B',D:'g'});
  for(let y=47;y<60;y++)for(let x=0;x<64;x++)clr(b,x,y);
  put(b,KLEGS,26,47);for(let y=44;y<=47;y++)for(let x=38;x<44;x++)clr(b,x,y);put(b,['K'],38,45);
  const o=createImage(W,H);
  onto(o,haft(W,H,[43,57],[43,16],'d','a',[1,0],i=>i%9===4?['D','B']:null));
  onto(o,blade(W,H,[44,31,17.6],[39.5,39,20],(x,y)=>x>=43&&y<33));
  put(o,['KKKKK','KgDCK','KDCBK','KCCBK','KKKKK'],41,13);
  onto(o,b);put(o,['KKKKK','KIiIK','KihiK','KKKKK'],40,39);
  onto(o,chain(W,H,sag([43,56],[33,60],[27,46])));
  return o};

LOOKS.gaoler_reap=()=>{
  const b=cut(frame('heroes','outfit_berserker','attack','se',3),frame('hunt-weapons','outfit_berserker_weapon','attack','se',3));
  // what the cut left of the two axes
  for(let y=44;y<=50;y++)for(let x=14;x<=22;x++)if(x<23&&y>=45)clr(b,x,y);
  for(let y=34;y<=40;y++)for(let x=50;x<=56;x++)clr(b,x,y);
  re(b,[16,29,47,38],bare,(x,y)=>x<30||x>38||y>32);
  re(b,[27,33,39,42],{e:'S',a:'s',c:'s',z:'S',b:'e','0':'e','1':'s','3':'s'});
  re(b,[24,42,41,50],{z:'d',a:'c',b:'b','0':'c'});re(b,[16,29,42,43],{x:'s',X:'s',z:'S'});
  put(b,HOOD,30,23);
  const o=createImage(W,H);onto(o,b);
  onto(o,chain(W,H,[[29,36],[38,44]],['l','I','h']));onto(o,chain(W,H,[[39,36],[29,43]],['l','I','h']));put(o,['KKKKKKKKKKKK','KdcddHIdcddK','KKKKKKKKKKKK'],27,44);
  onto(o,chain(W,H,sag([20,45],[14,56],[22,54])));onto(o,chain(W,H,[[20,45],[18,52]]));put(o,['.KKK.','KlIiK','KIihK','KihhK','.KKK.'],15,51);
  put(o,['.KKK.','KSSsK','KSseK','.KKK.'],18,43);
  put(o,['KKKK','KSSsK','KSseK','KKKK'],48,34);
  return o};
LOOKS.knight_reap=()=>{
  const b=cut(frame('heroes','outfit_knight','attack','se',3),frame('hunt-weapons','outfit_knight_weapon','attack','se',3));
  re(b,[0,29,63,63],dark);re(b,[0,20,63,29],{Z:'g',X:'f','3':'d'},(x,y)=>x<38);
  re(b,[0,30,63,63],{W:'C',w:'B',D:'g'});
  const o=createImage(W,H);
  onto(o,chain(W,H,sag([12,26],[4,54],[26,47])));
  onto(o,haft(W,H,[11,27],[30,46],'d','a',[1,0],i=>i%9===4?['D','B']:null));
  put(o,['.KKK.','KgDCK','KDCBK','.KKK.'],8,24);
  for(let y=40;y<=49;y++)for(let x=42;x<56;x++)clr(b,x,y);
  onto(o,b);put(o,['KKKKK.','KIIiIK','KihihK','KKKKK.'],41,42);return o};
// ---------- the thrown blade: 192 px wide, the thrower's own tile at the left, the target 3 tiles on
export const FXW=192;
const arc=(big,front)=>{const c=blade(FXW,H,[125,36.5,big?19.4:17.6],[big?119.5:120,37,big?17:15.6],(x,y)=>x>=121||y>=44&&x>=114);if(front)for(let y=0;y<32;y++)for(let x=0;x<FXW;x++)clr(c,x,y);return c};
// the archer (his own shipped "hit" frame) is hooked: blade behind him, its tip and the chain in front
export function reapFx(kind,archer,ax=32,ay=58){
  const o=createImage(FXW,H);const from=kind==='knight'?[47,43]:[52,35],big=kind==='knight';
  // the drag: heel furrows and thrown grit, trailing away from the hero
  put(o,['..............4.......','.......3...44.........','...4..344.3444...3....','..344.33434433..343...','.34433.333.33..333.33.','233223322.2233.22..2..','.22..222...22....2....'],138,51);
  onto(o,arc(big,false));
  onto(o,archer,128-ax,58-ay);
  onto(o,arc(big,true));
  if(kind==='gaoler')onto(o,haft(FXW,H,[108,23],[121,22],'e','b',[0,1]));
  onto(o,chain(FXW,H,[from,[kind==='gaoler'?107:120,23]]));
  put(o,big?['.KKK.','KgDCK','KDCBK','.KKK.']:['.KKK.','KlIiK','KIihK','.KKK.'],119,21);
  return o}
// ---------- the item icon, 32 px, drawn like the set: butt at the lower left, outline #0b0a0c
export const METAL={
  iron:{b:{spine:'H',spineDk:'F',mid:'G',edge:'4'},c:['H','4','F'],w:['e','b','d'],cap:['H','G','F']},
  steel:{b:{spine:'I',spineDk:'h',mid:'i',edge:'l'},c:['I','l','h'],w:['f','c','e'],cap:['l','I','i']},
  mithril:{b:{spine:'O',spineDk:'M',mid:'N',edge:'P'},c:['O','P','M'],w:['f','c','e'],cap:['P','O','N']},
  rune:{b:{spine:'P',spineDk:'N',mid:'O',edge:'y'},c:['O','P','N'],w:['e','b','d'],cap:['8','D','C']}};
export function icon(tier){const m=METAL[tier],o=createImage(32,32),late=tier==='rune'||tier==='mithril';m.b.edge=m.b.edge==='y'?'Y':m.b.edge;
  // the chain hangs from the socket: links face-on and edge-on in turn, then the grip ring
  const [M,L,D]=m.c,face=[L+M+M,L+'.'+D,L+'.'+D,M+D+D],edge=['.'+L+'.','.'+D+'.','.'+M+'.'];
  const ch=createImage(32,32);[[face,24,11],[edge,25,14],[face,25,16],[edge,25,19],[face,24,21],[edge,23,24]].forEach(([g,x,y])=>put(ch,g,x,y));
  put(ch,['.'+L+M+M+'.',L+'...'+D,L+'...'+D,M+'...'+D,'.'+D+D+D+'.'],22,26);
  onto(o,outline(ch));
  const hf=createImage(32,32);line([[3,28],[21,10]]).forEach(([x,y],i)=>{const W=i%7===4;px(hf,x,y,W?m.cap[0]:m.w[0]);px(hf,x+1,y,W?m.cap[1]:m.w[2]);px(hf,x+1,y+1,W?m.cap[2]:m.w[1])});onto(o,outline(hf));clr(o,4,30);clr(o,3,30);
  const r=late?13.6:12.6;
  onto(o,blade(32,32,[15,16,r],late?[18.5,20.5,13.6]:[17.5,20,13.4],(x,y)=>x<=21&&y<=(late?19:17),m.b));
  if(tier==='rune'){for(const[x,y]of[[8,8],[7,9],[12,5],[13,5]])if(get(o,x,y))px(o,x,y,'5')}
  put(o,['.KKK.','K'+m.cap[0]+m.cap[1]+m.cap[2]+'K','K'+m.cap[1]+m.cap[1]+m.cap[2]+'K','K'+m.cap[1]+m.cap[2]+m.cap[2]+'K','.KKK.'],20,6);
  put(o,['.KK.','K'+m.cap[0]+m.cap[1]+'K','K'+m.cap[1]+m.cap[2]+'K','.KK.'],2,26);
  return o}
