/* Early game prototype: who stands at the Great Hearth, how they idle, and whose name shows.
   PROTOTYPE DATA: the other players are examples. Positions are screen pixels from the middle of the town view (the hearth's front step). */
const STAND={aldric:[-62,98,'ne'],brannoc:[-196,58,'e'],maela:[70,104,'nw'],tamsin:[202,62,'w']};
/* the ring kept free around the party; everyone else is placed outside it */
const FOLK=[['Hale','fk_coat',-352,26,'e',31],['Ysolde','fk_dawn',372,30,'w',18],['Osric','fk_brute',-330,164,'ne',12],['Wren','fk_knight',318,178,'nw',27],['Rook','fk_axe',-470,-92,'se',44],['Yeva','fk_dawn',452,-70,'sw',9],
 ['Bartholomew Ironwood','fk_knight',-452,112,'e',63],['Persephone Vale','fk_coat',428,124,'w',38],['Tobin','fk_axe',-250,238,'n',7],['Marguerite Ashdown','fk_dawn',212,244,'nw',52],['Corvin','fk_brute',540,176,'w',20],['Ingrid Stormhollow','fk_axe',-560,30,'e',71],['Pell','fk_coat',-540,190,'ne',5],['Alaric of Millrace','fk_brute',-392,-20,'e',33],['Juniper','fk_dawn',330,-24,'w',16]].map(([n,o,x,y,dir,lv],i)=>({n,o,x,y,dir,lv,seed:i*3.7+11}));
const folk=()=>SC.crowd?FOLK:FOLK.slice(0,6);
const DIRS=['s','se','e','ne','n','nw','w','sw'];
/* each hero looks to one side for about two seconds, on its own schedule, then back at the fire or at the party */
function idleKey(o,t){const P=8+o.seed%5,u=(t+o.seed*2.3)%P,k=Math.floor((t+o.seed*2.3)/P);if(!calm&&u>P-2.2){const i=DIRS.indexOf(o.dir);return 'idle:'+DIRS[(i+((k+Math.floor(o.seed))%2?1:7))%8]}return 'idle:'+o.dir}
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const idleFrame=(o,t)=>calm?0:Math.floor(t*(3.7+o.seed*.37%1.3)+o.seed*1.7);
function stand(){HEROES.forEach((h,i)=>{const p=SC.town&&STAND[h.k];h.seed=i*5.3+2;if(p){h.px=p[0];h.py=p[1];h.dir=p[2]}else if(h.k!=='aldric')h.px=h.py=null})}
/* names: the viewed hero first, then the party, then other players from the nearest out. A party name moves up until it is clear; another player's name waits for the pointer instead. */
let hov=null;
function townNames(x,X0,Y0,vh){const put=[],hit=b=>put.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]);x.textAlign='center';x.lineJoin='round';
 const L=HEROES.filter(h=>!h.hid).map(h=>({n:h.n,x:h.px,y:h.py,me:h===vh,own:1})).sort((a,b)=>b.me-a.me).concat(folk().map(f=>({n:f.n,x:f.x,y:f.y,f})).sort((a,b)=>(b.f===hov)-(a.f===hov)||Math.hypot(a.x,a.y-80)-Math.hypot(b.x,b.y-80)));NAMES=[];
 for(const l of L){x.font=(l.own?'700 15px':'500 14px')+" 'Alegreya Sans',sans-serif";const w=x.measureText(l.n).width/2+5,X=Math.round(X0+l.x);let Y=Math.round(Y0+l.y-92),b,ok=false;for(let i=0;i<(l.own||l.f===hov?6:2);i++){b=[X-w,Y-15,X+w,Y+4];if(!hit(b)){ok=true;break}Y-=19}if(!ok)continue;put.push(b);NAMES.push([l.n,b]);
  x.lineWidth=3;x.strokeStyle='#050607';x.strokeText(l.n,X,Y);x.fillStyle=l.me?'#ffe9b8':l.own?'#f0e4c6':l.f===hov?'#ffffff':'#a9bccb';x.fillText(l.n,X,Y)}}
let NAMES=[];
addEventListener('mousemove',e=>{hov=null;if(!SC.town||e.target.id!=='world')return;const o=worldAt();for(const f of folk())if(Math.abs(e.clientX-o[0]-f.x)<24&&e.clientY-o[1]>f.y-88&&e.clientY-o[1]<f.y+12)hov=f;$('world').style.cursor=hov?'pointer':''});
addEventListener('click',e=>{if(hov&&e.target.id==='world')playerMenu(hov.n,e.clientX,e.clientY)});
const worldAt=()=>{const st=$('stage'),r=st.getBoundingClientRect(),g=G.town,W=st.clientWidth/2,H=st.clientHeight/2;const gx=Math.round(Math.max(0,Math.min(g.width-W,SC.cam[0]-W/2))),gy=Math.round(Math.max(0,Math.min(g.height-H,SC.cam[1]-H/2)));return [r.left+(SC.cam[0]-gx)*2,r.top+(SC.cam[1]-gy)*2]};
