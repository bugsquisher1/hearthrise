/* The Hearth at night: the town the game's own renderer drew (art/square.png), graded to dusk and lit by its own fire, at a whole-number zoom.
   Heroes stand in it as the World draws them. Everything is drawn at art size on a small canvas and enlarged by whole pixels. */
const SC={W:1600,H:900,FIRE:[770,559],lit:[],level:0,want:0,boost:0,z:2,ox:0,oy:0,figs:[],sparks:[],t0:0};
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>v/16);
const LAMPS=[[800,525,58,.5],[607,856,120,.75],[1023,856,120,.75],[288,634,90,.6],[561,62,46,.45],[685,62,46,.45],[512,127,44,.4],[720,127,44,.4],[660,215,95,.42]]; // lantern, braziers, lamp post, lit windows, the market stall
const PANES=[[551,52,20,21],[675,52,20,21],[503,117,19,20],[711,117,19,20]];
const AMB=[.24,.27,.42],WARM=[1.12,.74,.42];
SC.k=(x,y,h)=>{ // light at an art pixel: h is the fire's strength
 const dx=(x-800)/1.15,dy=y<560?(y-600)*1.25:(y-600)*.9,d=Math.sqrt(dx*dx+dy*dy);let l=h*1.18*Math.pow(Math.max(0,1-d/(300+90*h)),1.35);
 for(const [a,b,r,s] of LAMPS){const e=Math.hypot(x-a,y-b);if(e<r)l+=s*Math.pow(1-e/r,1.4)}return l};
function grade(h){const c=el('canvas');c.width=SC.W;c.height=SC.H;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(SC.img,0,0);const D=x.getImageData(0,0,SC.W,SC.H),p=D.data;let i=0;
 for(let Y=0;Y<SC.H;Y++)for(let X=0;X<SC.W;X++,i+=4){let l=SC.k(X,Y,h);l=Math.floor(l*22+BAY[(Y&3)*4+(X&3)])/22; // the light falls in steps, one pixel grid with the art
  const r=p[i],g=p[i+1],b=p[i+2],hot=r>200&&g>120&&b<130&&r-b>90; // coals, lamp panes and flames keep their own light
  if(hot)continue;p[i]=r*(AMB[0]+l*WARM[0]);p[i+1]=g*(AMB[1]+l*WARM[1]);p[i+2]=b*(AMB[2]+l*WARM[2])}
 x.putImageData(D,0,0);for(const [a,b,w,hh] of PANES){const q=x.getImageData(a,b,w,hh),o=SC.src.getImageData(a,b,w,hh).data;for(let j=0;j<o.length;j+=4){const v=o[j]+o[j+1]+o[j+2];if(v<150&&Math.abs(o[j]-o[j+2])<34){q.data[j]=214;q.data[j+1]=142;q.data[j+2]=62}}x.putImageData(q,a,b)}
 return c}
/* The smoke was captured over the daylit roofs. Keep only the pixels that differ from them, as pale night smoke. */
function plume(im){const c=el('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const D=x.getImageData(0,0,c.width,c.height),p=D.data,b=SC.src.getImageData(760,220,80,140).data;
 for(let Y=0;Y<140;Y++)for(let X=0;X<c.width;X++){const i=(Y*c.width+X)*4,j=(Y*80+X%80)*4,d=Math.abs(p[i]-b[j])+Math.abs(p[i+1]-b[j+1])+Math.abs(p[i+2]-b[j+2]);if(d<72)p[i+3]=0;else{p[i]*=.72;p[i+1]*=.76;p[i+2]*=.92}}x.putImageData(D,0,0);return c}
const STR=[.5,.7,.76,1.12];
SC.boot=async function(art){[SC.img,SC.heroes,SC.fx,SC.smoke]=await Promise.all(['square','heroes','fx','smoke'].map(n=>load(art+n+'.png')));
 SC.meta=window.DOOR_META||await fetch(art+'sprites.json').then(r=>r.json());
 const c=el('canvas');c.width=SC.W;c.height=SC.H;SC.src=c.getContext('2d',{willReadFrequently:true});SC.src.drawImage(SC.img,0,0);SC.lit=STR.map(grade);SC.smoke=plume(SC.smoke);
 const s=el('canvas');s.width=SC.heroes.width;s.height=SC.heroes.height;SC.hx=s.getContext('2d',{willReadFrequently:true});SC.hx.drawImage(SC.heroes,0,0)};
/* the World's own recolour (src/world/hero-dye.js) */
function hsvOf(h){const [r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),mx=Math.max(r,g,b),d=mx-Math.min(r,g,b);let H=0;if(d)H=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return[H*60,mx?d/mx:0,mx]}
function hsv2(h,s,v){const c=v*s,x=c*(1-Math.abs(((h/60)%2)-1)),m=v-c,i=Math.floor(h/60)%6;return[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][i].map(q=>Math.round((q+m)*255))}
const FC_=new Map();
SC.frame=function(who,clip,n,dyes,lr,lg,lb){const key=[who,clip,n,dyes?dyes.join():'',lr,lg,lb].join('|');let c=FC_.get(key);if(c)return c;
 const M=SC.meta,C=M.clips[clip],X=(C.x+n)*64,Y=M.who.indexOf(who)*128,P=SC.hx.getImageData(X,Y,64,64),p=P.data;
 if(dyes){const m=SC.hx.getImageData(X,Y+64,64,64).data;for(let i=0;i<p.length;i+=4){if(!p[i+3]||m[i+3]<128)continue;const r=m[i]>247,g=m[i+1]>247,b=m[i+2]>247,k=r&&g?3:r?0:g?1:b?2:-1;if(k<0||!dyes[k])continue;
   const [h,s,dv]=hsvOf(dyes[k]),v=Math.max(p[i],p[i+1],p[i+2])/255,q=hsv2(h,s,v*(.4+.6*dv));p[i]=q[0];p[i+1]=q[1];p[i+2]=q[2]}}
 for(let i=0;i<p.length;i+=4){p[i]*=lr;p[i+1]*=lg;p[i+2]*=lb}
 c=el('canvas');c.width=c.height=64;c.getContext('2d').putImageData(P,0,0);if(FC_.size>900)FC_.clear();FC_.set(key,c);return c};
SC.view=function(W,H,z,fx,fy,px,py){SC.z=z;const c=$('world');c.width=Math.ceil(W/z);c.height=Math.ceil(H/z);c.style.width=c.width*z+'px';c.style.height=c.height*z+'px';
 SC.ox=Math.max(0,Math.min(SC.W-c.width,Math.round(fx-px/z)));SC.oy=Math.max(0,Math.min(SC.H-c.height,Math.round(fy-py/z)))};
SC.at=(x,y)=>[(x-SC.ox)*SC.z,(y-SC.oy)*SC.z];
SC.ignite=()=>{SC.want=1;SC.boost=performance.now()+900;SC.burn=performance.now()};
SC.draw=function(now){const c=$('world'),x=c.getContext('2d');x.imageSmoothingEnabled=false;const full=SC.want===1,bl=now<SC.boost;
 const fl=(Math.floor(now/170)*7919%11)<4;const L=!full?0:bl?3:fl?2:1;
 x.drawImage(SC.lit[L],-SC.ox,-SC.oy);
 if(SC.flag)SC.pennant(x,now);
 // smoke, tinted to the night
 const sf=Math.floor(now/160)%16;x.globalAlpha=full?.5:.3;x.drawImage(SC.smoke,sf*80,0,80,122,760-SC.ox,220-SC.oy,80,122);x.globalAlpha=1;
 // the fire: low flames on the coals while it waits, the whole Hearth once it is lit
 const F=SC.meta.fx,[fx,fy]=SC.FIRE,put=(k,n,X,Y)=>{const f=F[k];x.drawImage(SC.fx,n*76,f.y,f.w,f.h,X-SC.ox,Y-SC.oy,f.w,f.h)};
 if(full)put('hearth_fire',Math.floor(now/125)%8,fx,fy);else put('hearth_flare',Math.floor(now/130)%6,fx+4,fy+13);
 if(SC.burn){const n=Math.floor((now-SC.burn)/83);if(n<8)put('hearth_burn_sparks',n,fx-6,fy-4);else SC.burn=0}
 // embers that leave the mouth and climb
 if(SC.sparks.length<(full?16:5)&&Math.random()<(full?.14:.03))SC.sparks.push({x:785+Math.random()*32,y:600,v:.25+Math.random()*.35,s:Math.random()*6,l:60+Math.random()*110,a:0});
 SC.sparks=SC.sparks.filter(p=>{p.a++;p.y-=p.v;const X=Math.round(p.x+Math.sin(p.a/14+p.s)*3+p.a*.03),k=p.a/p.l;x.fillStyle=k<.3?'#ffd994':k<.65?'#f0a04a':'#a8441c';if(p.a%9!==0)x.fillRect(X-SC.ox,Math.round(p.y)-SC.oy,1,1);return p.a<p.l});
 for(const f of [...SC.figs].sort((a,b)=>a.y-b.y)){f.cy+=(f.y-f.cy)*.16;f.cx+=(f.x-f.cx)*.16;const X=Math.round(f.cx),Y=Math.round(f.cy);let clip=f.clip,n;const C0=SC.meta.clips;
  if(f.act){const q=Math.floor((now-f.act)/100);if(q<6){clip='attack:s';n=q}else f.act=0}
  if(n==null){if(Math.abs(f.y-f.cy)>1&&!f.act&&f.y>f.cy){clip='walk:s';n=Math.floor(now/125)%6}else n=Math.floor(now/200+f.ph)%C0[clip].n}
  const l=Math.min(1,SC.k(X,Y-40,STR[L===3?3:L===0?0:1])*.75),b=f.dim?.7:f.hov?1.12:1,fill=f.bright||0;
  const q=(a,w)=>+(Math.min(1.15,Math.max(fill,a+l*w)*b)).toFixed(2);
  const im=SC.frame(f.who,clip,n,f.dyes,q(AMB[0]+.06,.9),q(AMB[1]+.06,.72),q(AMB[2]+.02,.5));
  x.fillStyle='rgba(6,6,14,.45)';x.fillRect(X-13-SC.ox,Y-1-SC.oy,26,4);x.fillRect(X-9-SC.ox,Y-2-SC.oy,18,7);
  if(f.on){x.fillStyle='rgba(255,196,104,.55)';for(let a=0;a<44;a++){const t=a/44*6.283;x.fillRect(Math.round(X+Math.cos(t)*19)-SC.ox,Math.round(Y+1+Math.sin(t)*6)-SC.oy,1,1)}}
  x.drawImage(im,X-32-SC.ox,Y-58-SC.oy)}};
SC.fig=(o)=>Object.assign({clip:'idle:s',ph:Math.random()*4,cx:o.x,cy:o.y},o);
/* How far down a sprite's picture its head starts, so a name sits just over it. */
const TOP_={};SC.top=who=>{if(TOP_[who])return TOP_[who];const p=SC.hx.getImageData(0,SC.meta.who.indexOf(who)*128,64,64).data;for(let i=3;i<p.length;i+=4)if(p[i]>90)return TOP_[who]=58-((i>>2)>>6);return 44};
/* The pennant that carries the middle H of the name: hung on the chimney over the town's own small one. */
SC.pennant=function(x,now){const W=46,H=86,X0=800-W/2-SC.ox,Y0=350-SC.oy,R=['#3f0d10','#5e1319','#761a1e','#8d2422','#a83029'],P=(a,b,w,h,c)=>{x.fillStyle=c;x.fillRect(X0+a,Y0+b,w,h)};const s=Math.floor(now/420)%4,sw=[0,0,1,1][s];
 for(let a=0;a<W;a++){const u=a/W,fold=Math.sin(u*15+s*.35)*.5+.5,tail=H-Math.abs(a-W/2)*-.0-(12-Math.abs(a-W/2)*.55)-((a*7919)%5===0?3:(a*31)%3);for(let b=0;b<tail;b++){const d=b/H,k=Math.max(0,Math.min(4,Math.floor(fold*3+1.3-(d<.06?1.4:0)-d*.9+BAY[(b&3)*4+(a&3)]*.8-.3)));P(a+(b>50?sw:0),b,1,1,a===0||a===W-1?'#1a0708':R[k])}P(a+(tail>50?sw:0),Math.floor(tail),1,1,'#1a0708')}
 for(const a of [3,W-4])for(let b=4;b<H-22;b++)P(a,b,1,1,b%7?'#9a7638':'#d8b46c');
 P(-5,-3,W+10,4,'#050607');P(-4,-2,W+8,1,'#b59658');P(-4,-1,W+8,1,'#6b5632');P(-7,-4,4,6,'#050607');P(-6,-3,2,4,'#d8b46c');P(W+3,-4,4,6,'#050607');P(W+4,-3,2,4,'#d8b46c')};
/* The name in forged letters: Cinzel cut at art size, then struck with a lit top edge, bronze bands, a dark rim and coals along the foot. */
function wordmark(cv,size){const T='HEARTHRISE',m=el('canvas'),x=m.getContext('2d');const f=(s)=>`700 ${s}px Cinzel`;x.font=f(size);let w=0;const gap=Math.round(size*.07),ad=[...T].map(ch=>{const a=x.measureText(ch).width;w+=a+gap;return a});ad[4]+=5;ad[5]+=5;w+=10; // room for the pennant either side of the middle H

 const W=Math.ceil(w)+8,H=Math.round(size*1.05)+8;m.width=W;m.height=H;x.font=f(size);x.textBaseline='alphabetic';x.fillStyle='#fff';let X=4;[...T].forEach((ch,i)=>{x.fillText(ch,Math.round(X),H-8);X+=ad[i]+gap});
 const d=x.getImageData(0,0,W,H).data,on=(a,b)=>a>=0&&b>=0&&a<W&&b<H&&d[(b*W+a)*4+3]>118;let top=H,bot=0;for(let b=0;b<H;b++)for(let a=0;a<W;a++)if(on(a,b)){top=Math.min(top,b);bot=Math.max(bot,b)}
 cv.width=W;cv.height=H;const o=cv.getContext('2d'),P=(a,b,c)=>{o.fillStyle=c;o.fillRect(a,b,1,1)},rnd=rng(77);const band=['#ecd9a4','#dcc07e','#c9a763','#b59658','#a2844c','#8f7445','#8a6238','#9a5226'];
 for(let b=0;b<H;b++)for(let a=0;a<W;a++){if(!on(a,b)){let near=false;for(let i=-1;i<=1;i++)for(let j=-2;j<=1;j++)if(on(a+i,b+j))near=true;if(near)P(a,b,'#050607');continue}
  const t=(b-top)/(bot-top);let i=Math.min(7,Math.floor(t*8+(BAY[(b&3)*4+(a&3)]-.5)*.9));i=Math.max(0,i);let col=band[i];if(!on(a,b-1)||!on(a-1,b)&&t<.7)col=t<.55?'#fff1cc':'#d9b878';else if(!on(a,b+1))col=t>.8?'#f0a04a':'#5e4a2c';else if(!on(a+1,b))col=t>.7?'#7c2c14':'#6b5632';else if(rnd()<.03)col=band[Math.min(7,i+1)];P(a,b,col)}
 let mid=4;for(let i=0;i<5;i++)mid+=ad[i]+gap;return[W,H,mid+(ad[5]-5)/2]}
