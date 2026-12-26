// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/home-land.js — THE SKY, THE LAND AND THE GEOMETRY OF THE SIX HOMES
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// homeGeo places every wall, floor and yard once; the drawing, the rooms' presses and the living things all read it.
// ════════════════════════════════════════════════════════════════════════
import { IMG, el, rn, lit, std, trim } from './brush.js';
import { homeHouse } from './home-house.js';
import { readsTrue } from '../../../render/true-pixels.js';
import { estateLand, estateGrounds, estateFront } from './estate-grounds.js';

/* where each property's walls and rooms stand. w: outer width, s: wall between the hall and the store room, two: a second floor */
const HGEO=[{X:14,w:136,s:80,two:0},{X:14,w:172,s:104,two:1},{X:12,w:186,s:116,two:1},{X:12,w:190,s:118,two:1},{X:24,w:182,s:112,two:1},{X:24,w:182,s:112,two:1}];
export const HPAL=[
 {wall:'#a1957a',lo:'#8a7e63',hi:'#b8ac8e',beam:['#4f351f','#79532f','#170e08'],floor:['#6a4a2c','#8f683e','#33210f']},
 {wall:'#a69c80',lo:'#8c8266',hi:'#beb496',beam:['#54341d','#84572f','#170e08'],floor:['#6e4629','#9a6a3d','#33210f']},
 {wall:'#6f5538',lo:'#564027',hi:'#87694a',beam:['#4a3220','#7a5633','#150d07'],floor:['#664526','#8d6439','#2d1c0d']},
 {wall:'#5a4433',lo:'#443225',hi:'#735741',beam:['#3f2a1b','#6c4a2e','#120b06'],floor:['#5a3420','#87512f','#25130a']},
 {wall:'#565a60',lo:'#44474d',hi:'#6b7077',beam:['#5c6066','#828790','#121315'],floor:['#4a4d52','#70757c','#1d1f22']},
 {wall:'#8b8069',lo:'#7a705b',hi:'#a79b7f',beam:['#7a746a','#a59d8d','#171512'],floor:['#5c574d','#8a8272','#211f1b']}];
export function homeGeo(t,w,h){const ex=t===5?Math.max(0,Math.min(26,w-346)):0,g=ex?{...HGEO[t],w:HGEO[t].w+ex,s:HGEO[t].s+ex}:HGEO[t],GY=Math.round(h*.63),G=66,U=62;
  return {t,w,h,HX:g.X,HW:g.w,split:g.X+g.s,GY,G,U,gt:GY-G,ut:GY-G-U,sw:[0,24,24,28,30,42][t],two:!!g.two,top:g.two?GY-G-U:GY-G,CY:GY+12,CH:h-GY-24,
  YX:(t>=4?g.X+g.w+22:g.X+g.w+12)}}
/* ── the sky and the land, which change with the property ── */
export function homeSky(r,x,g){const n=rn(41+g.t),{w,GY,t}=g,sk=x.createLinearGradient(0,0,0,GY);sk.addColorStop(0,'#0f1722');sk.addColorStop(.55,'#24323f');
  sk.addColorStop(.85,'#4a4745');sk.addColorStop(1,'#6b5443');x.fillStyle=sk;x.fillRect(0,0,w,GY);
 for(let i=0;i<34;i++)r(n()*w|0,n()*GY*.5|0,1,1,n()<.3?'#cfd6d2':'#6d7c86');
 const mx=w-34,my=22;lit(x,mx+5,my+5,30,.14,'200,214,220');for(let y=0;y<11;y++){const k=Math.round(5.4*Math.sqrt(1-Math.pow((y-5)/5.6,2)));r(mx+5-k,my+y,2*k,1,'#cdd3c8');
   }r(mx+3,my+3,2,2,'#aab2aa');r(mx+7,my+6,2,1,'#aab2aa');r(mx+5,my+8,1,1,'#aab2aa');
 /* far hills, then the wood */
 for(let X=0;X<w;X++){const H=26+Math.sin(X*.021+t)*9+Math.sin(X*.05)*4;r(X,GY-56-H|0,1,H+4,'#222d35')}
 for(let i=-4;i<w;i+=7){const H=15+(n()*19|0),B=GY-52;for(let k=0;k<H;k++)r(i+7-(k*7/H|0),B-H+k,1+2*(k*7/H|0),1,k%4===3?'#131b1b':'#18221f')}}
export function homeLand(r,x,g){const n=rn(77),{w,h,GY,YX,t}=g,yt=GY-54,im=IMG.till;if(im){x.save();x.beginPath();x.rect(0,yt,w,h);x.clip();for(let Y=yt;Y<h;
  Y+=32)for(let X=0;X<w;X+=32)x.drawImage(im,64,32,32,32,X,Y,32,32);x.restore()}
 const gv=x.createLinearGradient(0,yt,0,h);gv.addColorStop(0,'rgba(14,20,18,.6)');gv.addColorStop(1,'rgba(14,18,12,.3)');x.fillStyle=gv;x.fillRect(0,yt,w,h);
 for(let i=0;i<60;i++){const X=YX+n()*(w-YX)|0,Y=GY-46+n()*(h-GY+40)|0,k=n();if(k<.5){r(X,Y,1,3,'#54743a');r(X+2,Y+1,1,2,'#3b5729')}else if(k<.72)r(X,Y,2,1,'#6b7a45');
   else if(k<.86&&t<4){r(X,Y,1,1,['#d8c36a','#c9d0c4','#b86a5a'][i%3]);r(X,Y+1,1,2,'#3b5729')}else{r(X,Y,3,2,'#5f5d52');r(X,Y,3,1,'#7f7c6e')}}
 /* the way to the door: trodden earth, then gravel, then flags, then a paved court */
 const py=GY-3,C=t<=2?['#6b5236','#7d6343','#523d27']:['#6d6a61','#86837a','#4a4842'];
 if(t>=4){for(let Y=GY-32;Y<GY+44;Y+=9)for(let X=YX-6-((Y/9|0)%2)*8;X<w;X+=16){const c=n()<.3?'#5c5f63':n()<.5?'#505357':'#565a5e';r(X,Y,15,8,c);r(X,Y,15,1,'#6e7277');
   r(X+15,Y,1,8,'#2c2e31');r(X,Y+8,16,1,'#2c2e31')}}
 else for(let X=YX-10;X<w+2;X++){const k=(X-YX)/(w-YX),cy=py+4+Math.sin(k*4)*5+k*6,H=5+k*3+(n()*2|0);r(X,cy-H/2|0,1,H,C[0]);r(X,(cy-H/2|0),1,1,C[2]);
   if(n()<.3)r(X,cy+n()*3-1|0,2,1,C[1]);if(t===3&&X%9===0)r(X,cy-H/2+1|0,1,H-1,C[2])}}
/* ── ground under the house ── */
export function homeEarth(r,x,g){const n=rn(53),{h,GY,YX}=g,EW=YX-3;r(0,GY,EW,h-GY,'#2b2018');for(let Y=GY+3;Y<h;Y++){const k=(Y-GY)/(h-GY);
  if(k>.36&&k<.4||k>.7&&k<.73)r(0,Y,EW,1,'#241a13')}
 for(let i=0;i<340;i++)r(n()*EW|0,GY+(n()*(h-GY)|0),1+(n()*3|0),1,n()<.5?'#3a2b1f':'#1f1711');for(let i=0;i<26;
   i++){const X=n()*(EW-8)|0,Y=GY+8+(n()*(h-GY-14)|0),W=4+(n()*5|0);r(X,Y,W,4,'#4a443c');r(X+1,Y,W-2,1,'#6b655a');r(X+1,Y+4,W-1,1,'#17110c')}
 for(let i=0;i<9;i++){let X=6+n()*(EW-12),Y=GY+3;const L=10+n()*18;for(let k=0;k<L;k++){r(X|0,Y+k|0,1,1,k<L*.6?'#6b5034':'#4d3925');X+=n()<.5?0:(n()<.5?1:-1)}}
 r(0,GY,EW,2,'#4b6a33');r(0,GY+2,EW,1,'#2f4524');for(let y=GY;y<h;y++)r(EW-1+((y*7)%3?0:1),y,2,1,'#17110c')}
/* ── what stands around the property ── */
export function homeGrounds(r,x,g){const {t,w,GY,YX}=g,back=GY-36;if(t>=3){estateLand(r,x,g);return estateGrounds(r,x,g)}
 if(t===0){std(x,'alder',w-58,back+6);std(x,'bushA',YX+24,back);std(x,'bushA',w-88,back+4)}
 if(t===1){std(x,'oak',w-62,back+4);std(x,'hedge',YX+6,back);std(x,'hedge',YX+42,back);std(x,'bushA',w-90,back+4)}
 if(t===2){const im=trim('barn');if(im){x.save();x.beginPath();x.rect(YX-8,0,w,back+4);x.clip();std(x,'barn',w-im.width-2,back+2);x.fillStyle='rgba(14,18,26,.34)';
   x.globalCompositeOperation='source-atop';x.fillRect(w-im.width-2,0,im.width,0);x.restore()}std(x,'hayrick',YX+2,back+5)}}
/* the front of the yard, past the Garden */
export function homeFront(r,x,g){const {t,w,h,YX}=g;if(t>=3)return estateFront(r,x,g);if(t===0){for(let X=YX+2;X<w;
  X+=30)std(x,'fencew',X,h-1)}else if(t===1){for(let X=YX+1;X<w;X+=37)std(x,'fence2',X,h-1)}else if(t===2){for(let X=YX+1;X<w;X+=30)std(x,'fencew',X,h-1)}}
/* the shape of the next property against the sky, no more than a darker patch of night with moonlight on its edge */
const HSIL={};
export function homeShade(t,w,h){const k=t+'x'+w+'x'+h;if(HSIL[k])return HSIL[k];const g=homeGeo(t,w,h),c=el('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=false;const r=(X,Y,W,H,col)=>{x.fillStyle=col;x.fillRect(X,Y,W,H)};
  if(!readsTrue(c.ownerDocument))return HSIL[k]=c;
  homeHouse(r,x,g,{chests:0,dummy:0});
 const d=x.getImageData(0,0,w,h),a=d.data,o=new Uint8ClampedArray(a.length);const on=(X,Y)=>X>=0&&Y>=0&&X<w&&Y<h&&a[(Y*w+X)*4+3]>235;for(let Y=0;Y<g.GY;Y++)for(let X=0;
   X<w;X++){if(!on(X,Y))continue;const e=!on(X,Y-1)||!on(X-1,Y)||!on(X+1,Y),i=(Y*w+X)*4;o[i]=e?150:104;o[i+1]=e?172:128;o[i+2]=e?188:148;o[i+3]=e?96:30}d.data.set(o);
   x.putImageData(d,0,0);return HSIL[k]=c}
