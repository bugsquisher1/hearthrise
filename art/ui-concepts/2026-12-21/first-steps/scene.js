/* The Hearth at night: the town the game's own renderer drew (art/square.png), graded to dusk and lit by its own fire, at a whole-number zoom.
   Heroes stand in it as the World draws them. Everything is drawn at art size on a small canvas and enlarged by whole pixels. */
const SC={W:1600,H:900,FIRE:[770,559],lit:[],level:0,want:0,boost:0,z:2,ox:0,oy:0,figs:[],sparks:[],t0:0};
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>v/16);
const LAMPS=[[800,525,58,.5],[607,856,120,.75],[1023,856,120,.75],[288,634,90,.6],[561,62,46,.45],[685,62,46,.45],[512,127,44,.4],[720,127,44,.4],[660,215,95,.42]]; // lantern, braziers, lamp post, lit windows, the market stall
const PANES=[[551,52,20,21],[675,52,20,21],[503,117,19,20],[711,117,19,20]];
const AMB=[.24,.27,.42],WARM=[1.12,.74,.42];
const far_=(x,y)=>{const dx=(x-800)/1.15,dy=y<560?(y-600)*1.25:(y-600)*.9;return Math.sqrt(dx*dx+dy*dy)};
SC.k=(x,y,h)=>{ // light at an art pixel: h is the fire's strength
 let l=h*1.18*Math.pow(Math.max(0,1-far_(x,y)/(300+90*h)),1.35);
 for(const [a,b,r,s] of LAMPS){const e=Math.hypot(x-a,y-b);if(e<r)l+=s*Math.pow(1-e/r,1.4)}return l};
let LF=null; // the lamps' share, the same at every strength of the fire
function lampField(){const f=LF=new Float32Array(SC.W*SC.H);for(const [a,b,r,s] of LAMPS)for(let y=Math.max(0,b-r);y<Math.min(SC.H,b+r);y++)for(let x=Math.max(0,a-r);x<Math.min(SC.W,a+r);x++){const e=Math.hypot(x-a,y-b);if(e<r)f[y*SC.W+x]+=s*Math.pow(1-e/r,1.4)}}
function grade(h){const c=el('canvas');c.width=SC.W;c.height=SC.H;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(SC.src.canvas,0,0);const D=x.getImageData(0,0,SC.W,SC.H),p=D.data,R=300+90*h,T=new Float32Array(1025);for(let i=0;i<1025;i++)T[i]=h*1.18*Math.pow(1-i/1024,1.35);let i=0,j=0;
 for(let Y=0;Y<SC.H;Y++)for(let X=0;X<SC.W;X++,i+=4,j++){const q=far_(X,Y)/R;let l=LF[j]+(q<1?T[q*1024|0]:0);l=Math.floor(l*22+BAY[(Y&3)*4+(X&3)])/22; // the light falls in steps, one pixel grid with the art
  const r=p[i],g=p[i+1],b=p[i+2],hot=r>200&&g>120&&b<130&&r-b>90; // coals, lamp panes and flames keep their own light
  if(hot)continue;p[i]=r*(AMB[0]+l*WARM[0]);p[i+1]=g*(AMB[1]+l*WARM[1]);p[i+2]=b*(AMB[2]+l*WARM[2])}
 x.putImageData(D,0,0);for(const [a,b,w,hh] of PANES){const q=x.getImageData(a,b,w,hh),o=SC.src.getImageData(a,b,w,hh).data;for(let j=0;j<o.length;j+=4){const v=o[j]+o[j+1]+o[j+2];if(v<150&&Math.abs(o[j]-o[j+2])<34){q.data[j]=214;q.data[j+1]=142;q.data[j+2]=62}}x.putImageData(q,a,b)}
 return c}
/* The smoke was captured over the daylit roofs. Keep only the pixels that differ from them, as pale night smoke. */
function plume(im){const c=el('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const D=x.getImageData(0,0,c.width,c.height),p=D.data,b=SC.src.getImageData(760,220,80,140).data;
 for(let Y=0;Y<140;Y++)for(let X=0;X<c.width;X++){const i=(Y*c.width+X)*4,j=(Y*80+X%80)*4,d=Math.abs(p[i]-b[j])+Math.abs(p[i+1]-b[j+1])+Math.abs(p[i+2]-b[j+2]);if(d<72)p[i+3]=0;else{p[i]*=.72;p[i+1]*=.76;p[i+2]*=.92}}x.putImageData(D,0,0);return c}
const STR=[.57,.61,.65,.7,.74,.78,1.12];
SC.boot=async function(art){[SC.img,SC.heroes,SC.fx,SC.smoke]=await Promise.all(['square','heroes','fx','smoke'].map(n=>load(art+n+'.png')));
 SC.meta=window.DOOR_META||await fetch(art+'sprites.json').then(r=>r.json());
 const c=el('canvas');c.width=SC.W;c.height=SC.H;SC.src=c.getContext('2d',{willReadFrequently:true});SC.src.drawImage(SC.img,0,0);lampField();board(SC.src);SC.lit=STR.map(grade);glows();SC.smoke=plume(SC.smoke);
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
 // the fire's light wanders between three strengths, never twice at the same pace
 const w_=Math.sin(now/310)+Math.sin(now/173+1)*.7+Math.sin(now/97)*.4,st=w_<-.55?0:w_<.6?1:2;const L=bl&&full?6:(full?3:0)+st;if(SC.onlight&&SC.lv!==L){SC.lv=L;SC.onlight(L)}
 x.drawImage(SC.lit[L],-SC.ox,-SC.oy);
 // every lantern and window on its own clock
 x.globalCompositeOperation='lighter';LAMPS.forEach(([a,b,rr],i)=>{const g=Math.sin(now/(210+i*37)+i*2.1)*.5+Math.sin(now/(83+i*11)+i)*.3+.45;if(g<=.1)return;x.globalAlpha=Math.min(.3,Math.floor(g*5)/5*.3);const G=SC.glow[rr];x.drawImage(G,a-rr-SC.ox,b-rr-SC.oy)});x.globalAlpha=1;x.globalCompositeOperation='source-over';
 if(SC.flag){SC.breeze(x,now);SC.pennant(x,now);if(SC.boardHov)SC.boardEdge(x)}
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
  if(n==null){if(Math.abs(f.y-f.cy)>1&&!f.act&&f.y>f.cy){clip='walk:s';n=Math.floor(now/125)%6}else{if(clip==='idle:n'&&f.ph!=null){const q=(now/1000+f.ph*6.1)%17;if(q<2.2)clip=f.x<800?'idle:se':'idle:sw'}n=Math.floor(now/200+f.ph)%C0[clip].n}}
  const l=Math.min(1,SC.k(X,Y-40,STR[L])*.75),b=f.dim?.76:f.hov?1.12:1,fill=f.bright||0;
  const q=(a,w)=>+(Math.min(1.15,Math.max(fill,a+l*w)*b)).toFixed(2);
  const im=SC.frame(f.who,clip,n,f.dyes,q(AMB[0]+.06,.9),q(AMB[1]+.06,.72),q(AMB[2]+.02,.5));
  x.fillStyle='rgba(6,6,14,.45)';x.fillRect(X-13-SC.ox,Y-1-SC.oy,26,4);x.fillRect(X-9-SC.ox,Y-2-SC.oy,18,7);
  /* the chosen hero stands in a pool of firelight with a gold edge; the one under the pointer gets a pale edge */
  if(f.on){for(const [w,h,k] of [[27,10,.13],[22,8,.17],[17,6,.22]]){x.fillStyle=`rgba(255,178,84,${k})`;for(let b=-h;b<=h;b++){const q=Math.round(w*Math.sqrt(1-b*b/(h*h)));x.fillRect(X-q-SC.ox,Y+1+b-SC.oy,q*2,1)}}
   x.fillStyle='#ffd98a';for(let a=0;a<64;a++){const t=a/64*6.283;x.fillRect(Math.round(X+Math.cos(t)*24)-SC.ox,Math.round(Y+1+Math.sin(t)*8)-SC.oy,1,1)}}
  if(f.on||f.hov){const e=SC.edge(im,f.on?'#ffd98a':'#d8cba6');for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])x.drawImage(e,X-32+a-SC.ox,Y-58+b-SC.oy)}
  x.drawImage(im,X-32-SC.ox,Y-58-SC.oy)}};
const EDGE=new WeakMap();SC.edge=(im,k)=>{let c=EDGE.get(im);if(c&&c.k===k)return c;c=el('canvas');c.k=k;c.width=c.height=64;const x=c.getContext('2d');x.drawImage(im,0,0);x.globalCompositeOperation='source-in';x.fillStyle=k;x.fillRect(0,0,64,64);EDGE.set(im,c);return c};
SC.fig=(o)=>Object.assign({clip:'idle:s',ph:Math.random()*4,cx:o.x,cy:o.y},o);
/* How far down a sprite's picture its head starts, so a name sits just over it. */
const TOP_={};SC.top=who=>{if(TOP_[who])return TOP_[who];const p=SC.hx.getImageData(0,SC.meta.who.indexOf(who)*128,64,64).data;for(let i=3;i<p.length;i+=4)if(p[i]>90)return TOP_[who]=58-((i>>2)>>6);return 44};
/* Stepped warm light for one lamp, on the art's own grid. */
function glows(){SC.glow={};for(const [,,r] of LAMPS){if(SC.glow[r])continue;const c=el('canvas');c.width=c.height=r*2;const x=c.getContext('2d'),D=x.createImageData(r*2,r*2),p=D.data;for(let Y=0;Y<r*2;Y++)for(let X=0;X<r*2;X++){const e=Math.hypot(X-r,Y-r)/r;if(e>=1)continue;const v=Math.floor(Math.pow(1-e,1.6)*7+BAY[(Y&3)*4+(X&3)])/7,i=(Y*r*2+X)*4;p[i]=255;p[i+1]=150;p[i+2]=62;p[i+3]=v*190}x.putImageData(D,0,0);SC.glow[r]=c}}
/* Chimney smoke taken by the night wind: the chimney's mouth is above the picture, so its smoke comes down across the square behind the name. */
SC.breeze=function(x,now){if(!SC.puffs){SC.puffs=[];for(let k=0;k<10;k++){const r=6+k*2,c=el('canvas');c.width=c.height=r*2+2;const g=c.getContext('2d'),R=rng(40+k),bl=Array.from({length:5},()=>[r+(R()-.5)*r,r+(R()-.5)*r*.7,r*(.35+R()*.35)]);for(let Y=0;Y<r*2;Y++)for(let X=0;X<r*2;X++){let v=0;for(const [a,b,q] of bl)v=Math.max(v,1-Math.hypot(X-a,(Y-b)*1.25)/q);if(v>0&&v*1.7*(1-k*.06)>BAY[(Y&3)*4+(X&3)]){g.fillStyle=v>.45?'#8d93a8':'#6d7490';g.fillRect(X,Y,1,1)}}SC.puffs.push(c)}}
 for(let i=0;i<24;i++){const T=19000,u=((now+i*T/24)%T)/T,k=Math.min(9,Math.floor(u*10)),c=SC.puffs[k],X=812+u*250+Math.sin(u*9+i)*5,Y=326+u*74+Math.sin(u*6+i*1.7)*9;x.globalAlpha=Math.min(1,u*7)*(1-u)*.3;x.drawImage(c,Math.round(X-c.width/2)-SC.ox,Math.round(Y-c.height/2)-SC.oy)}x.globalAlpha=1};
/* The banner behind the middle H: worn red cloth, gold thread at its edges, a small stitched hearth under the letter. Twenty-four drawn frames of slow wind. */
const FLAG={W:46,H:86,N:24,X:777,Y:360,f:[]};
function cloth(n){const {W,H,N}=FLAG,c=el('canvas');c.width=W+14;c.height=H+8;const x=c.getContext('2d'),R=['#350a0d','#4e1014','#681619','#7f1d1f','#982727'],ph=n/N*6.283,P=(a,b,k)=>{x.fillStyle=k;x.fillRect(a+7,b+6,1,1)},sway=b=>Math.round(Math.sin(ph-b*.055)*Math.pow(b/H,1.3)*2.1),rd=rng(5),fr_=Array.from({length:W},()=>Math.floor(rd()*4));
 const gold=(a,b,o)=>(a*3+b*5+o)%7<2?'#8f6a30':(a+b+o)%3?'#c79a4a':'#ead08c';
 const IN=['....#######....','..##.......##..','.#...........#.','.#.....f.....#.','#.....ff......#','#.....fff.....#','#....ffFf.....#','#...ffFFff....#','#...fFFFFf....#','#....fFFf.....#','###############','.#...........#.'];
 for(let b=0;b<H;b++){const dx=sway(b);for(let a=0;a<W;a++){const tail=H-9+Math.abs(a-W/2)*.38-fr_[a];if(b>tail)continue;const edge=a===0||a===W-1||b+1>tail,fold=Math.sin(a/W*14+ph+b*.03)*.5+.5,wear=Math.sin(a*.7+b*.23)*Math.sin(b*.31-a*.11);let k=fold*2.5+1.5-(b<5?1.3:0)-b/H*.7+(wear>.82?.7:wear<-.86?-.7:0)+BAY[(b&3)*4+(a&3)]*.8-.35;let col=edge?'#1a0708':R[Math.max(0,Math.min(4,Math.floor(k)))];
   if(b>tail-9&&!edge&&BAY[(b&3)*4+(a&3)]>(tail-b)/9+.25)col='#2a0c0d'; // soot along the hem
   const e=Math.min(a,W-1-a);if(!edge&&b>3&&b<tail-5){if(e===3&&b%6!==5)col=gold(a,b,0);if((e===5&&b%8===2)||(e===6&&(b%8===1||b%8===3))||(e===7&&b%8===2))col=gold(a,b,3)}
   const iy=b-57,ix=a-16;if(iy>=0&&iy<IN.length&&ix>=0&&ix<15){const q=IN[iy][ix];if(q==='#')col=gold(a,b,1);else if(q==='f')col='#d98a3a';else if(q==='F')col='#ffd994'}
   if(a>31&&a<38&&b>71&&b<77&&!edge){col=(a===32||a===37||b===72||b===76)&&(a+b)%2?'#b98f58':'#5e1a1f'} // a mended tear
   P(a+dx,b,col)}}
 const Q=(a,b,w,h,k)=>{x.fillStyle=k;x.fillRect(a+7,b+6,w,h)};Q(-5,-3,W+10,4,'#050607');Q(-4,-2,W+8,1,'#b59658');Q(-4,-1,W+8,1,'#6b5632');for(const a of [-7,W+3]){Q(a,-4,4,6,'#050607');Q(a+1,-3,2,4,'#d8b46c')}return c}
SC.pennant=function(x,now){const n=Math.floor(now/190)%FLAG.N,c=FLAG.f[n]||(FLAG.f[n]=cloth(n));x.drawImage(c,FLAG.X-7-SC.ox,FLAG.Y-6-SC.oy)};
/* The notice board: planks on two posts under a small shingle roof, drawn into the square before it is lit, so the fire falls on it like everything else. */
const BOARD=SC.BOARD={x:969,y:663,w:46,h:49};
function board(x){const {x:X,y:Y}=BOARD,P=(a,b,w,h,c)=>{x.fillStyle=c;x.fillRect(X+a,Y+b,w,h)},R=rng(21);x.fillStyle='rgba(20,14,10,.42)';x.fillRect(X+1,Y+46,46,4);x.fillRect(X+4,Y+45,40,7);
 for(const a of [4,38]){P(a-1,8,6,41,'#0b0705');P(a,9,4,39,'#5d4126');P(a,9,1,39,'#7a5733');P(a+3,9,1,39,'#3c2917')}
 P(2,12,42,28,'#0b0705');for(let i=0;i<4;i++){const y=13+i*6.5|0;P(3,y,40,6,i%2?'#6a4a2b':'#604226');P(3,y,40,1,'#80603a');P(3,y+6,40,1,'#2c1c10');for(let j=0;j<9;j++)P(4+Math.floor(R()*36),y+2+Math.floor(R()*3),2+Math.floor(R()*4),1,R()<.5?'#523820':'#76552f')}
 for(let i=0;i<4;i++){const w=48-i*7,a=-1+i*3.5|0,b=9-i*3;P(a-1,b-1,w+2,5,'#0b0705');P(a,b,w,3,i%2?'#4a4038':'#554a40');for(let k=0;k<w;k+=5)P(a+k+(i%2)*2,b,1,3,'#2e2722');P(a,b,w,1,'#75695c')}
 const page=(a,b,w,h,c,n)=>{P(a-1,b,w+2,h+1,'#2c1c10');P(a,b,w,h,c);for(let k=0;k<n;k++)P(a+2,b+3+k*2,w-4-(k===n-1?3:0),1,'#7d6c52');P(a+(w>>1),b,1,1,'#b5452e')};
 page(6,16,11,14,'#cfc0a0',5);page(20,15,9,10,'#bfae8c',3);page(31,17,9,12,'#d6c8aa',4);page(21,28,12,9,'#c8b896',3)}
SC.boardEdge=function(x){const {x:X,y:Y}=BOARD;x.fillStyle='#ffd994';for(const [a,b,w,h] of [[2,12,42,1],[2,39,42,1],[2,12,1,28],[43,12,1,28]])x.fillRect(X+a-SC.ox,Y+b-SC.oy,w,h)};
/* The name in forged letters: Cinzel cut at art size, spaced by eye rather than by the ruler, struck with a lit top edge, bronze bands and a dark rim.
   heat is the fire's light on it, 0 to 2: it catches the feet of the letters, most in the middle, where the Hearth stands. */
function wordmark(cv,size,heat,only){const T=only||'HEARTHRISE',f=`700 ${size}px Cinzel`,m=el('canvas'),x=m.getContext('2d',{willReadFrequently:true}),CH=Math.round(size*1.05)+8,CW=Math.ceil(size*1.6);m.width=CW;m.height=CH;
 const ink=ch=>{x.clearRect(0,0,CW,CH);x.font=f;x.textBaseline='alphabetic';x.fillStyle='#fff';x.fillText(ch,8,CH-8);const d=x.getImageData(0,0,CW,CH).data,L=[],R=[];for(let b=0;b<CH;b++){let l=1e3,r=-1;for(let a=0;a<CW;a++)if(d[(b*CW+a)*4+3]>118){l=Math.min(l,a);r=a}L.push(l);R.push(r)}return{ch,L,R}};
 const G=[...T].map(ink),want=size*.265,X=[0];for(let i=1;i<G.length;i++){const A=G[i-1],B=G[i];let best=0,err=1e9;for(let o=4;o<CW;o++){let sum=0,n=0,min=99;for(let b=0;b<CH;b++){if(A.R[b]<0&&B.R[b]<0)continue;n++;const g=(B.L[b]>999?size:B.L[b])+o-(A.R[b]<0?0:A.R[b]);sum+=Math.min(g,size*.4);min=Math.min(min,g)}if(min<4)continue;const e=Math.abs(sum/n-want);if(e<err){err=e;best=o}}X.push(X[i-1]+best)}
 const off=4-Math.min(...G[0].L),last=G[G.length-1],W=X[X.length-1]+Math.max(...last.R)+off+5;const n=el('canvas');n.width=W;n.height=CH;const y=n.getContext('2d',{willReadFrequently:true});y.font=f;y.textBaseline='alphabetic';y.fillStyle='#fff';G.forEach((g,i)=>y.fillText(g.ch,X[i]+off+8,CH-8));
 const H=CH,d=y.getImageData(0,0,W,H).data,on=(a,b)=>a>=0&&b>=0&&a<W&&b<H&&d[(b*W+a)*4+3]>118;let top=H,bot=0;for(let b=0;b<H;b++)for(let a=0;a<W;a++)if(on(a,b)){top=Math.min(top,b);bot=Math.max(bot,b)}
 const M=only?0:5,mid=X[M]+off+(Math.min(...G[M].L)+Math.max(...G[M].R)+1)/2;cv.width=W;cv.height=H;const o=cv.getContext('2d'),P=(a,b,c)=>{o.fillStyle=c;o.fillRect(a,b,1,1)},rnd=rng(77);const band=['#ecd9a4','#dcc07e','#c9a763','#b59658','#a2844c','#8f7445','#7d6038','#6f5030'],fire=['#8a4a22','#b8622a','#e08a3e','#ffc070'];
 for(let b=0;b<H;b++)for(let a=0;a<W;a++){if(!on(a,b)){let near=false;for(let i=-1;i<=1;i++)for(let j=-2;j<=1;j++)if(on(a+i,b+j))near=true;if(near)P(a,b,'#050607');continue}
  const t=(b-top)/(bot-top),by=BAY[(b&3)*4+(a&3)];let i=Math.max(0,Math.min(7,Math.floor(t*8+(by-.5)*.9))),col=band[i],worn=rnd()<.03;if(worn)col=band[Math.min(7,i+1)];
  const near=Math.max(0,1-Math.abs(a-mid)/(W*.62)),hot=(t-.5)*2.1*(.45+near*.75)+(heat-1)*.2,k=Math.floor(hot*3+by*.9-.75);if(k>=0)col=fire[Math.min(3,k)];
  if(!on(a,b-1)||(!on(a-1,b)&&t<.7))col=t<.55?'#fff1cc':'#d9b878';else if(!on(a,b+1))col=t>.8?(near>.35-heat*.12?'#ffd08a':'#d98a3e'):'#5e4a2c';else if(!on(a+1,b))col=t>.7?'#7c2c14':'#6b5632';P(a,b,col)}
 return[W,H,mid,top]}
