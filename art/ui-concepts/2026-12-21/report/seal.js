/* The Rare Seal and its scroll: script-drawn concept art, shared by the Hunt Report and the Inventory. Plain canvas, no kit needed.
   SEAL.draw(ctx, cx, cy, R, rarity)   the wax seal at any size, in art pixels. rarity: 'rare' | 'very_rare' | 'signature'
   SEAL.icon(rarity)                   a 22 x 22 art px data URL for a bag square (draw it at 2x in a 44 px socket)
   SEAL.scroll(ctx, cx, cy, w, h, o)   the rolled parchment. o: { seed, straps (true), rarity, seal (radius, 0 for none), tails }
   SEAL.shards(R, rarity, n)           the seal broken into n pieces: [{ c (canvas), x, y (offset), vx, vy }]
   The wax is a height map lit from the top left, so the hearth arch reads as pressed into it at 34 px and at 20 px. */
(function(){
const PAL={rare:['#0b1628','#14284a','#21406f','#315b98','#4d80c4','#8fbaea'],very_rare:['#190d2b','#2e1a4b','#452a70','#5f3d95','#8560bf','#bba0e4'],signature:['#2a0908','#50120e','#7a1e15','#a3331f','#cf5d38','#f4ab72']};
const hash=(x,y,s)=>{let h=(x*374761393+y*668265263+s*1442695041)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296};
/* how high the wax stands at a point, -1 outside. The rim is thick and uneven, the middle is pressed flat, the stamp stands out of it */
function height(x,y,R){const a=Math.atan2(y,x),d=Math.hypot(x,y),edge=R+(Math.sin(a*2+.7)*.035+Math.sin(a*5+2.1)*.022+Math.sin(a*7)*.028)*R+(a>1.1&&a<1.75?R*.1:0);
 if(d>edge)return -1;const q=d/R,rim=q>.7?Math.sin(Math.min(1,(edge-d)/(edge-R*.7))*Math.PI*.62)*3.2:1.5-(q>.62?(q-.62)*6:0);
 if(q>.68||R<10)return rim;const X=x/R,Y=y/R,big=R>13;let h=1.1; // the hearth: an arch, its sill and a flame
 const ar=Math.hypot(X,Y+.06),th=big?.13:.15;const inArch=Y<.0?(ar<.52&&ar>.52-th):(Math.abs(X)<.52&&Math.abs(X)>.52-th&&Y<.42);
 if(inArch)h=2.5;if(Y>=.36&&Y<.36+(big?.11:.15)&&Math.abs(X)<.58)h=2.6;
 const f=Y<-.2||Y>.33?-1:(.2*(1-Math.abs((Y-.12)/.34)**1.5));if(Y>-.26&&Y<.34&&Math.abs(X+Math.sin(Y*9)*.03)<f)h=2.8;return h}
function pixels(R,rar){const P=PAL[rar]||PAL.rare,out=[],m=Math.ceil(R*1.2);
 for(let y=-m;y<=m;y++)for(let x=-m;x<=m;x++){const h=height(x,y,R);if(h<0)continue;const g=(X,Y)=>{const v=height(X,Y,R);return v<0?-.6:v};
  const l=(h-g(x-1,y-1))*.62+(g(x+1,y+1)-h)*-.0+(h-g(x+1,y+1))*-.42+((h-1.1)*.12);let k=2+Math.round(l*1.25+(hash(x,y,5)-.5)*.35);
  if(height(x+1,y+1,R)<0||height(x,y+1,R)<0)k=0;else if(height(x-1,y,R)<0&&height(x,y-1,R)<0)k=Math.min(k,3);
  k=Math.max(0,Math.min(5,k));if(k===5&&!(x+y<-R*.35)&&R>13)k=4;out.push([x,y,P[k]])}return out}
const CACHE={};const px=(R,rar)=>CACHE[R+rar]||(CACHE[R+rar]=pixels(R,rar));
function draw(c,cx,cy,R,rar){c.fillStyle='rgba(20,10,4,.42)';for(const [x,y] of px(R,rar))c.fillRect(cx+x+1,cy+y+2,1,1);for(const [x,y,k] of px(R,rar)){c.fillStyle=k;c.fillRect(cx+x,cy+y,1,1)}}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function icon(rar){const c=canvas(22,22),x=c.getContext('2d');
 // two short ribbon tails under the wax keep the silhouette from reading as a coin
 const P=PAL[rar]||PAL.rare;for(const s of [-1,1])for(let i=0;i<7;i++){x.fillStyle='#050607';x.fillRect(11+s*(3+(i>>1))-3,14+i,6,1);x.fillStyle=i>4&&i%2?P[1]:P[2];x.fillRect(11+s*(3+(i>>1))-2,14+i,4,i>5?0:1)}
 draw(x,10,9,8,rar);
 // at this size the stamp is drawn by hand: a lit arch, its dark mouth and one flame
 const g=(X,Y,w,h,k)=>{x.fillStyle=k;x.fillRect(X,Y,w,h)};g(8,4,5,1,P[4]);g(7,5,1,7,P[4]);g(13,5,1,7,P[1]);g(8,5,5,7,P[0]);g(6,12,9,1,P[4]);g(6,13,9,1,P[1]);g(9,8,3,3,P[4]);g(10,6,1,5,P[5]);g(9,9,1,2,P[4]);return c.toDataURL()}
const PAPER=['#3a2a1c','#6e573a','#a8906a','#cdb88d','#ddcda4','#d2be94','#b9a378','#957c56','#6e573a','#3a2a1c'];
function scroll(c,cx,cy,w,h,o){o=o||{};const s=o.seed||1,X=Math.round(cx-w/2),Y=Math.round(cy-h/2),r=(x,y,W,H,k)=>{c.fillStyle=k;c.fillRect(x,y,W,H)};
 r(X+6,Y+h,w-8,2,'rgba(5,6,7,.55)');r(X+12,Y+h+2,w-20,1,'rgba(5,6,7,.3)');
 // the loose outer edge of the sheet, torn, lying along the roll
 for(let i=0;i<w;i++){const inset=i<7||i>w-8?1:0;for(let j=inset;j<h-inset;j++){let k=Math.min(9,Math.floor(j/h*10));if(hash(X+i,j,s)<.07)k=Math.min(9,k+1);r(X+i,Y+j,1,1,PAPER[k])}
  const tear=Math.round(h*.66+(hash(i>>2,3,s)-.5)*3+(hash(i,4,s)-.5)*1.4);if(i>4&&i<w-5){r(X+i,Y+tear,1,1,'#6e573a');r(X+i,Y+tear-1,1,1,'#e6d8b2');if(hash(i,6,s)<.22)r(X+i,Y+tear-2,1,1,'#957c56')}}
 // stains, creases and burnt nicks
 for(let i=0;i<w/14;i++){const x=X+10+Math.floor(hash(i,1,s+3)*(w-22)),y=Y+3+Math.floor(hash(i,2,s+3)*(h-8));r(x,y,2+Math.floor(hash(i,3,s)*3),1,'rgba(96,66,32,.35)')}
 for(let i=0;i<4;i++){const x=X+14+Math.floor(hash(i,7,s)*(w-30));r(x,Y,2,1,'#2c180d');r(x,Y+1,1,1,'#573619')}
 // the ends: the rolled sheet seen from the side
 for(const e of [0,1]){const ex=e?X+w-1:X,d=e?1:-1;for(let j=1;j<h-1;j++){const q=Math.abs(j-h/2+.5)/(h/2),b=Math.round(3*Math.sqrt(Math.max(0,1-q*q)));for(let i=0;i<=b;i++)r(ex+d*i,Y+j,1,1,i===b?'#3a2a1c':(i+Math.floor(q*4))%2?'#957c56':'#cdb88d')}r(ex,Y+Math.round(h/2)-1,1,2,'#3a2a1c')}
 // leather straps with a bronze buckle
 if(o.straps!==false)for(const sx of [.2,.8])strap(c,Math.round(X+w*sx),Y,h);
 if(o.seal){if(o.tails!==false)tails(c,cx,cy,o.seal,o.rarity,h);draw(c,cx,cy,o.seal,o.rarity)}}
function strap(c,x,Y,h,dy){dy=dy||0;const r=(a,b,W,H,k)=>{c.fillStyle=k;c.fillRect(a,b+dy,W,H)};r(x-4,Y-1,9,h+2,'#160d07');for(let j=0;j<h;j++){const q=j/h;r(x-3,Y+j,7,1,q<.12?'#4a3020':q<.3?'#7a5434':q<.55?'#66452b':q<.8?'#4a3020':'#2c1a10')}
 for(let j=2;j<h-1;j+=3){r(x-2,Y+j,1,1,'#a8845c');r(x+2,Y+j,1,1,'#a8845c')}
 const b=Y+Math.round(h/2)-4;r(x-5,b,11,8,'#050607');r(x-4,b+1,9,6,'#8f7445');r(x-4,b+1,9,1,'#e6c986');r(x-4,b+2,1,4,'#c9a868');r(x-2,b+3,5,2,'#3a2517');r(x,b+2,1,4,'#e6c986');r(x+4,b+6,1,1,'#4a3b24')}
function tails(c,cx,cy,R,rar,h){const P=PAL[rar]||PAL.rare;for(const s of [-1,1])for(let i=0;i<R+6;i++){const y=cy+Math.round(R*.55)+i,x=cx+s*(Math.round(R*.28)+Math.round(i*.42))-3,n=R+6-i;c.fillStyle='#050607';c.fillRect(x-1,y,8,1);c.fillStyle=(i%7===3)?P[1]:s<0?P[2]:P[1];c.fillRect(x,y,6,1);c.fillStyle=P[3];c.fillRect(x+1,y,1,1);if(n<4){c.clearRect(x+3-(4-n),y,2*(4-n),1)}}}
function shards(R,rar,n){n=n||9;const pts=Array.from({length:n},(_,i)=>{const a=i/n*6.283+hash(i,1,77),d=R*(i%3?.62:.25);return[Math.cos(a)*d,Math.sin(a)*d]}),m=Math.ceil(R*1.2);
 const L=pts.map(p=>({c:canvas(m*2+1,m*2+1),x:-m,y:-m,vx:p[0]*4.2+(hash(p[0]*9|0,2,3)-.5)*16,vy:p[1]*2.4-26-hash(p[1]*9|0,4,3)*18}));
 for(const [x,y,k] of px(R,rar)){let b=0,bd=1e9,b2=1e9;pts.forEach((p,i)=>{const d=Math.hypot(x-p[0],y-p[1])+(hash(x,y,8)-.5)*1.2;if(d<bd){b2=bd;bd=d;b=i}else if(d<b2)b2=d});const g=L[b].c.getContext('2d');g.fillStyle=k;g.fillRect(x+m,y+m,1,1)}L.pts=pts;return L}
/* the cracks before it breaks: the borders between the pieces, spreading from the middle. k 0..1 */
function cracks(c,cx,cy,R,rar,n,k){const S=shards._s||(shards._s={}),key=R+rar+n,L=S[key]||(S[key]=shards(R,rar,n)),P=PAL[rar]||PAL.rare;
 for(const [x,y] of px(R,rar)){if(Math.hypot(x,y)>R*1.15*k)continue;let bd=1e9,b2=1e9;for(const p of L.pts){const d=Math.hypot(x-p[0],y-p[1])+(hash(x,y,8)-.5)*1.2;if(d<bd){b2=bd;bd=d}else if(d<b2)b2=d}
  if(b2-bd<1.05){c.fillStyle='#08060a';c.fillRect(cx+x,cy+y,1,1)}else if(b2-bd<2){c.fillStyle=P[4];if(hash(x,y,9)<.45)c.fillRect(cx+x,cy+y,1,1)}}}
window.SEAL={PAL,draw,icon,scroll,strap,shards,cracks,tails};
})();
