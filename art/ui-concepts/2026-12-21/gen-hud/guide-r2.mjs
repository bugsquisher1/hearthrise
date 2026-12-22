// round 2 medallion blockouts, 100x100, ring sizes copied from medalDraw() in hud/index.html with both channels left empty. No generation.
import {writeFileSync,mkdirSync} from 'node:fs';import {encodePNG,createImage} from '../../../../tools/world-art/png.mjs';
const N=100,C=49.5,PI=Math.PI,K='#171918',hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const ST=['#aeb7c2','#8f98a4','#6a7380','#3d434b','#2a2f36','#1d2024'],BZ=['#e6c986','#b59658','#8f7445','#6b5632','#4a3b24'];
const bz=n=>BZ[n>.72?0:n>.15?1:n>-.35?2:n>-.7?3:4],st=n=>n>.7?ST[1]:n>.15?ST[2]:n>-.6?ST[3]:ST[4];
// tongue: [centre x, height, half width at the widest, lean at the tip]
const FIRES={three:{base:9,t:[[-9,11,4,-1],[9,9,4,1],[0,18,7,1.5]]},sweep:{base:9,t:[[-9,7,3,-1],[-4,13,4.4,-2],[8,10,3.6,2],[2,19,5.6,3]]},
 tall:{base:10,t:[[-13,9,3.4,-1],[13,10,3.4,1],[-7,16,4.6,-1.5],[7,14,4.6,2],[0,22,6.4,1.5]]},wide:{base:10,t:[[-14,12,3.4,1],[14,9,3.2,-1],[-8,19,4.8,1.5],[8,17,4.8,-1.5],[0,20,6,-2]]}};
export function guide(o){const c=createImage(N,N),F=FIRES[o.fire];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=x-C,dy=y-C,r=Math.hypot(dx,dy);if(r>49.3)continue;const n=(-dx-dy)/(r*1.414+.001);let a=Math.atan2(dx,-dy);if(a<0)a+=PI*2;let k;
  const near=(m,off)=>{const s=2*PI/m,q=((a-off)%s+s)%s;return Math.min(q,s-q)*r};
  if(r>48.2)k=K;
  else if(r>42.9){
   if(o.rim==='stone'){k=near(16,0)<.8||r<43.8?K:st(n);const b=Math.floor(a/(PI/8));if(k!==K&&b%3===0)k=ST[4];else if(k!==K)k=n>.3?ST[2]:n>-.4?ST[3]:ST[4]}
   else if(o.rim==='bronze')k=r>46.9?bz(n):r<43.8?bz(-n):bz(n*.5+.05);
   else k=r>47.2?(n>.25?ST[0]:n>-.4?ST[2]:ST[4]):r<44?(n>0?ST[5]:ST[2]):st(n);
   const m=o.clasps,w=o.cw,al=near(m,o.off);if(al<w+1)k=al>w?K:bz(n);if(al<1.1&&r>45&&r<47)k=r>46?'#ffe2a6':BZ[4];
   if(o.rivets){const q=near(m,o.off+PI/m);if(q<1.2&&r>44.6&&r<47)k=n>0?ST[0]:ST[1];else if(q<2.2&&r>43.8&&r<47.6&&k!==K)k=ST[5]}}
  else if(r>42)k=K;else if(r>40.6)k=bz(n);else if(r>39.6)k=K;
  else if(r>35.6)k=K;
  else if(r>34.6)k=K;else if(r>33.4)k=bz(n);else if(r>32.4)k=K;
  else if(r>23.4){const an=Math.atan2(Math.abs(dx),dy),e=Math.min(Math.abs(an-.2),Math.abs(an-(PI-.2)))*r;k=an<.2||an>PI-.2?(e<.9?K:bz(n)):K;if(k!==K&&Math.abs(dx)<1.2&&r>27&&r<29.4)k='#ffe2a6'}
  else if(r>22.4)k=K;
  else if(r>o.disc+1)k=o.hoop==='steel'?st(n):near(12,PI/12)<.7?BZ[4]:bz(n);
  else if(r>o.disc)k=K;
  else{const X=Math.round(dx),Y=Math.round(dy),cr=Math.floor((Y+40)/5),bx=X+40+(cr%2)*4;
   k=(Y+40)%5===0||bx%8===0?K:(Math.floor(bx/8)*3+cr*5)%4<2?'#3a160c':'#1d2024'; // whole bricks in one flat colour, so the wall stays quiet behind the fire
   if(o.arch){const A=Math.hypot(dx,Math.min(0,dy+1)),ang=Math.atan2(dx,-(dy+1));if(A>12.5&&dy<9){k=A<13.5?K:A<17?((dy<-1?Math.abs(((ang/.3)+100.5)%1-.5)*.3*A<.6:(Y+40)%4===0)?K:(X<0?'#74211a':'#3a160c')):ST[5]}else if(dy<9)k=K}
   const b=F.base+3;if(dy>b-2){k=dy>b+2.5?'#3a160c':(X*5+Y*3+60)%4===0?K:dy<b?'#f6b45a':dy<b+1?'#e08a3e':'#b24e1e'}
   let best=0;for(const[fx,h,w,ln]of F.t){const u=F.base+1.5-dy;if(u<0||u>h)continue;const t=u/h,hw=w*Math.pow(1-t,.8)*(t<.15?.8+t:1),d=Math.abs(dx-fx-ln*t*t);if(d>hw+.3)continue;const v=(1-d/(hw+.6))*(1-t*.75);best=Math.max(best,v>.62?5:v>.42?4:v>.26?3:v>.12?2:1)}
   if(best)k=['','#b24e1e','#e08a3e','#f6b45a','#ffd994','#ffe9b8'][best];
   const gw=o.disc>19.5?13:11;if((Math.abs(X)===gw&&dy>2&&dy<14)||(Math.abs(X)<=gw&&Y===F.base+2&&!best))k=Y<5?ST[0]:ST[3];if(Y===F.base+4&&Math.abs(X)<gw)k=ST[2];if(Y>F.base+4&&Y<F.base+7&&Math.abs(X)<gw&&(X+30)%5===0)k=ST[3]}
  c.data.set([...hx(k),255],(y*N+x)*4)}return c}
const base={rim:'steel',clasps:4,cw:4.2,off:PI/4,disc:18.4,hoop:'bronze'};
export const G={a1:{...base,fire:'three'},a2:{...base,fire:'sweep'},b1:{...base,clasps:8,cw:2.6,off:PI/8,rivets:1,fire:'three'},b2:{...base,clasps:8,cw:2.6,off:0,rivets:1,fire:'sweep'},
 c1:{...base,rim:'bronze',hoop:'steel',fire:'three'},c2:{...base,rim:'bronze',hoop:'steel',disc:19.6,fire:'wide'},d1:{...base,rim:'stone',arch:1,disc:19.6,fire:'three'},d2:{...base,rim:'stone',arch:1,disc:19.6,fire:'sweep'},e1:{...base,disc:20.4,fire:'tall'},e2:{...base,disc:20.4,fire:'wide'}};
mkdirSync('guide/r2',{recursive:true});for(const k in G)writeFileSync(`guide/r2/${k}.png`,encodePNG(guide(G[k])));
