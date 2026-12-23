/* The five Storage chests, drawn by script. Each has one look, used three ways: closed (tab, purchase, the Storage Room)
   and open, seen from the front and above, as the body of the Storage window. Buying one changes the window.
   0 Storage Chest: plain pine, rope handles. 1 Millrace: oak with iron corners. 2 Thicketwood: dark timber, engraved vine.
   3 Ironbanded: iron plate over wood. 4 Stonecross: steel and gold. */
const CK='#050607';
const CW=[
 {hi:'#c79a63',mid:'#8f6339',lo:'#6d4828',dk:'#432b18',g1:'#7b5230',g2:'#a5774a',w:28,h:19,well:'#120c08'},
 {hi:'#b67f49',mid:'#74492a',lo:'#56341d',dk:'#331e11',g1:'#5f3a20',g2:'#8b5a34',w:31,h:22,well:'#0f0a08'},
 {hi:'#6d5a45',mid:'#382a22',lo:'#281d18',dk:'#17100d',g1:'#2b201a',g2:'#4a392d',w:33,h:24,well:'#0c0908'},
 {hi:'#7d8691',mid:'#3f464f',lo:'#2d333a',dk:'#191d21',g1:'#363c44',g2:'#4b535d',w:35,h:26,well:'#090b0d'},
 {hi:'#dbe3ea',mid:'#76828e',lo:'#54606c',dk:'#2b333c',g1:'#687480',g2:'#8c99a5',w:36,h:28,well:'#1c090d'}];
const GOLD={hi:'#ffe9a8',mid:'#d9a441',lo:'#8a5c20',dk:'#4a2f10'},BRZ={hi:'#d8b46c',mid:'#8f7445',lo:'#5e4a2c',dk:'#33281a'},IRN={hi:'#8b949e',mid:'#434a53',lo:'#2a2f36',dk:'#16191d'};
/* a metal piece with a lit top and left edge */
const cPlate=(r,X,Y,W,H,m)=>{r(X,Y,W,H,CK);if(W<3||H<3)return;r(X+1,Y+1,W-2,H-2,m.mid);r(X+1,Y+1,W-2,1,m.hi);r(X+1,Y+2,1,H-3,m.hi);r(X+1,Y+H-2,W-2,1,m.lo);r(X+W-2,Y+2,1,H-3,m.lo)};
const cStud=(r,X,Y,m)=>{r(X,Y,2,2,m.dk);r(X,Y,1,1,m.hi)};
/* the engraved vine: a running stem with a leaf above and a leaf below, 12 px a repeat */
const cVine=(r,X,Y,W,m)=>{for(let i=0;i<W;i++){const p=i%12,y=[2,2,1,1,1,2,2,3,3,3,2,2][p];r(X+i,Y+y,1,1,m.mid);r(X+i,Y+y+1,1,1,'#120c09')}for(let i=2;i+4<W;i+=12){r(X+i,Y,3,1,m.hi);r(X+i+1,Y-1,2,1,m.mid);if(i+9<W){r(X+i+6,Y+5,3,1,m.hi);r(X+i+7,Y+6,2,1,m.mid)}}};
const cCross=(r,cx,cy,k)=>{r(cx-1-k,cy-3-k,2+2*k,8+2*k,CK);r(cx-3-k,cy-1-k,6+2*k,3+2*k,CK);r(cx-1,cy-3,2,8,GOLD.mid);r(cx-3,cy-1,6,2,GOLD.mid);r(cx-1,cy-3,1,8,GOLD.hi);r(cx-3,cy-1,6,1,GOLD.hi)};
function chestFront(i,sc){const S=CW[i],c=pxCanvas(S.w,S.h,(r,x)=>drawFront(r,i));c.style.width=S.w*sc+'px';c.style.height=S.h*sc+'px';return c}
function drawFront(r,i){const S=CW[i],w=S.w,h=S.h,n=rn(31+i),lid=[6,8,10,10,11][i],feet=i===4?2:0,bh=h-feet;
 const arc=y=>i===0?0:[[],[2,1,0],[5,3,2,1,0],[2,1,0],[4,2,2,0]][i][y]||0;
 // lid and body
 for(let y=0;y<lid;y++){const a=arc(y);r(a,y,w-2*a,1,CK);if(y)r(a+1,y,w-2*a-2,1,y===1?S.hi:y<lid*.45?S.g2:y<lid-2?S.mid:S.lo)}
 r(0,lid,w,bh-lid,CK);r(1,lid+1,w-2,bh-lid-2,S.mid);r(1,lid+1,w-2,1,S.dk);r(1,bh-2,w-2,1,S.lo);
 const grain=(k,y0,H)=>{for(let j=0;j<k;j++){const X=2+(n()*(w-9)|0);r(X,y0+(n()*H|0),3+(n()*4|0),1,n()<.5?S.g1:S.g2)}};
 if(i<3){grain(6,2,lid-3);grain(12,lid+2,bh-lid-4);const pl=lid+Math.round((bh-lid)/2);r(1,pl,w-2,1,S.dk)}
 const c=w>>1;
 if(i===0){for(const X of [4,w-6]){r(X,1,2,h-2,S.lo);r(X,1,1,h-2,S.g2);r(X,3,1,1,'#2a1a0e');r(X,h-4,1,1,'#2a1a0e')}r(c-2,lid-2,4,5,CK);r(c-1,lid-1,2,3,S.hi);r(c,lid-1,1,3,S.g1);r(0,lid+4,2,4,'#c9b78c');r(w-2,lid+4,2,4,'#a08d62')}
 if(i===1){for(const X of [5,w-9]){cPlate(r,X,0,4,bh,IRN);cStud(r,X+1,3,IRN);cStud(r,X+1,lid+4,IRN)}for(const X of [0,w-4]){cPlate(r,X,bh-5,4,5,IRN);cPlate(r,X,lid,4,4,IRN)}cPlate(r,c-3,lid-2,6,7,IRN);r(c-1,lid+1,2,2,CK)}
 if(i===2){cVine(r,3,3,w-6,BRZ);r(1,lid-1,w-2,1,BRZ.mid);cVine(r,3,lid+6,w-6,BRZ);r(1,lid+2,w-2,1,BRZ.lo);r(1,bh-3,w-2,1,BRZ.mid);
  r(c-4,lid-2,8,8,CK);r(c-3,lid-1,6,6,BRZ.mid);r(c-3,lid-1,6,1,BRZ.hi);r(c-2,lid+5,4,1,CK);r(c-1,lid+1,2,3,CK);for(const X of [0,w-3]){r(X,lid,3,bh-lid,CK);r(X+(X?0:1),lid+1,2,bh-lid-2,BRZ.lo);r(X+(X?0:1),lid+1,1,bh-lid-2,BRZ.mid)}}
 if(i===3){r(9,3,w-18,lid-5,'#43291a');r(9,4,w-18,1,'#5e3c24');r(9,lid+3,w-18,bh-lid-6,'#43291a');r(9,lid+6,w-18,1,'#2a190f');r(9,lid+10,w-18,1,'#5e3c24');
  for(const X of [0,w-9])cPlate(r,X,X||1?1:0,9,bh-1,IRN);cPlate(r,0,lid-2,w,5,IRN);cPlate(r,0,bh-5,w,5,IRN);for(const X of [2,6,w-8,w-4])for(const Y of [3,lid+5,bh-9])cStud(r,X,Y,IRN);for(let X=12;X<w-12;X+=5){cStud(r,X,lid-1,IRN);cStud(r,X,bh-3,IRN)}
  r(c-5,lid-1,10,12,CK);r(c-3,lid,6,3,IRN.hi);r(c-2,lid+1,4,2,CK);r(c-4,lid+3,8,7,'#6a737d');r(c-4,lid+3,8,1,'#aeb7c0');r(c-4,lid+9,8,1,IRN.lo);r(c-1,lid+5,2,3,CK)}
 if(i===4){r(2,lid-3,w-4,1,S.lo);for(const X of [0,w-6]){cPlate(r,X,lid,6,bh-lid,GOLD);r(X+2,lid+3,2,bh-lid-6,GOLD.lo)}for(const X of [6,w-10])cPlate(r,X,0,4,lid,GOLD);cPlate(r,0,lid-2,w,4,GOLD);cPlate(r,0,bh-4,w,4,GOLD);
  for(let X=8;X<w-8;X+=4)r(X,lid-1,2,1,'#fff6d2');for(const X of [1,w-6]){r(X,h-3,5,3,CK);r(X+1,h-3,3,2,GOLD.mid)}
  r(c-6,lid-3,12,13,CK);r(c-5,lid-2,10,11,'#39434e');r(c-5,lid-2,10,1,GOLD.hi);r(c-5,lid+8,10,1,GOLD.lo);r(c-5,lid-2,1,11,GOLD.mid);r(c+4,lid-2,1,11,GOLD.lo);cCross(r,c,lid+3,0);r(c-1,3,2,2,'#e2433a');r(c-1,3,1,1,'#ffb09a')}
}
/* "All": a ring with a key for every chest */
function keyRing(sc){const c=pxCanvas(30,28,r=>{const ring=(cx,cy,R,col,t)=>{for(let y=-R;y<=R;y++)for(let q=-R;q<=R;q++){const d=Math.hypot(q,y);if(d<=R+.3&&d>R-t)r(cx+q,cy+y,1,1,col)}};
  const key=(x,y,L,m,dx)=>{for(let j=0;j<L;j++){const X=x+Math.round(j*dx);r(X-1,y+j,4,1,CK)}for(let j=0;j<L-1;j++){const X=x+Math.round(j*dx);r(X,y+j,2,1,m.mid);r(X,y+j,1,1,m.hi)}const e=x+Math.round((L-3)*dx);r(e+1,y+L-6,5,5,CK);r(e+1,y+L-5,4,1,m.mid);r(e+1,y+L-3,3,1,m.mid)};
  key(8,11,14,BRZ,-.28);key(14,12,16,IRN,0);key(19,11,14,GOLD,.28);ring(15,7,7,CK,3);ring(15,7,6,BRZ.mid,1.6);ring(15,6,6,BRZ.hi,.7);r(9,8,12,1,'rgba(0,0,0,0)')});c.style.width=30*sc+'px';c.style.height=28*sc+'px';return c}
/* the open chest: the lid folded back with its curved plank inside, the rim with hinges and lock, the well */
function chestArt(w,h,i){const S=CW[i];return pxCanvas(w,h,(r,x)=>{const n=rn(61+i),M=[null,IRN,BRZ,IRN,GOLD][i],grain=(x0,y0,W,H,k,a,b)=>{for(let q=0;q<k;q++){const X=x0+(n()*(W-14)|0);r(X,y0+(n()*H|0),Math.min(4+(n()*12|0),x0+W-X),1,n()<.5?a:b)}};
 const metal=i>2,c=Math.round(w/2);
 // lid
 for(let y=0;y<17;y++){const e=i===0?(y?0:1):y<5?[9,5,3,2,1][y]:1;r(e,y,w-e*2,1,CK);if(y)r(e+1,y,w-e*2-2,1,y<2?S.hi:y<4?S.mid:y<8?S.lo:y<12?S.dk:CKL[i])}
 if(!metal){grain(10,4,w-20,5,26,S.mid,S.dk);grain(10,9,w-20,7,22,S.lo,CKL[i]);r(1,8,w-2,1,CKL[i])}
 // rim, sides and foot
 r(0,17,w,9,CK);r(1,18,w-2,7,S.mid);r(1,18,w-2,1,S.hi);r(1,24,w-2,1,S.dk);
 r(0,26,w,h-26,CK);r(1,26,6,h-27,S.lo);r(w-7,26,6,h-27,S.lo);r(1,26,1,h-27,S.g2);
 r(7,26,w-14,h-33,S.well);r(7,26,w-14,4,'#050303');r(7,26,1,h-33,'#050303');
 r(1,h-8,w-2,7,S.mid);r(1,h-8,w-2,1,S.hi);r(1,h-2,w-2,1,S.dk);
 if(!metal){grain(2,19,w-4,5,40,S.g1,S.g2);grain(2,h-7,w-4,5,36,S.g1,S.g2);for(let y=27;y<h-9;y++)if(n()<.4){r(2+(n()*4|0),y,2,1,n()<.5?S.dk:S.mid);r(w-6+(n()*3|0),y,2,1,n()<.5?S.dk:S.mid)}}
 const at=[.13,.87].map(f=>Math.round(w*f)-7);
 if(i===0){for(const X of at){r(X,1,11,16,CK);r(X+1,1,9,15,S.lo);r(X+1,1,9,2,S.g2);r(X+1,3,1,13,S.mid);for(const Y of [5,12]){r(X+3,Y,1,1,'#22150b');r(X+7,Y,1,1,'#22150b')}}
  for(const X of [0,w-6])for(let y=Math.round(h*.42),k=0;k<26;k++){const b=k<4||k>21;r(X,y+k,6,1,CK);r(X+1+(X?0:b?1:0),y+k,b?3:4,1,k%3?'#c9b78c':'#8d7a50')}
  r(c-5,16,10,13,CK);r(c-4,17,8,11,S.g2);r(c-4,17,8,1,S.hi);r(c-4,27,8,1,S.dk);r(c-1,20,2,5,S.dk)}
 if(i===1||i===3){const W=i===3?22:14;for(const X0 of at){const X=X0-(W-14>>1);cPlate(r,X,0,W,17,IRN);cPlate(r,X,17,W,9,IRN);cPlate(r,X,h-9,W,9,IRN);for(const Y of [4,11,20,h-6]){cStud(r,X+3,Y,IRN);cStud(r,X+W-5,Y,IRN);if(i===3)cStud(r,X+W/2-1,Y,IRN)}}
  for(const X of [0,w-8])for(let y=40;y<h-14;y+=i===3?26:44){cPlate(r,X,y,8,i===3?14:9,IRN);cStud(r,X+3,y+3,IRN);if(i===3)cStud(r,X+3,y+9,IRN)}}
 if(i===1){for(const X of [0,w-12]){cPlate(r,X,h-12,12,12,IRN);cStud(r,X+5,h-7,IRN)}}
 if(i===3){for(let X=6;X<w-6;X+=12)if(Math.abs(X-c)>16&&at.every(a=>X<a-6||X>a+18)){cStud(r,X,21,IRN);cStud(r,X,h-5,IRN);cStud(r,X,3,IRN)}for(let y=10;y<16;y+=3)r(14,y,w-28,1,CKL[i])}
 if(i===2){cVine(r,30,20,w-60,BRZ);r(1,17,w-2,1,BRZ.mid);r(1,25,w-2,1,BRZ.lo);cVine(r,14,h-6,w-28,BRZ);r(1,h-9,w-2,1,BRZ.mid);cVine(r,14,11,Math.round(w*.22),BRZ);cVine(r,w-14-Math.round(w*.22),11,Math.round(w*.22),BRZ);
  for(const X of [0,w-8]){r(X+1,26,1,h-34,BRZ.lo);r(X+6,26,1,h-34,BRZ.mid);for(let y=34;y<h-16;y+=14){r(X+3,y,2,7,BRZ.mid);r(X+2,y+1,1,2,BRZ.hi);r(X+5,y+4,1,2,BRZ.hi)}}
  for(const X of [0,w-14]){cPlate(r,X,17,14,9,BRZ);cPlate(r,X,h-9,14,9,BRZ);cStud(r,X+6,20,BRZ);cStud(r,X+6,h-6,BRZ)}}
 if(i===4){r(1,17,w-2,2,GOLD.mid);r(1,17,w-2,1,GOLD.hi);r(1,24,w-2,1,GOLD.mid);r(1,h-9,w-2,1,GOLD.hi);r(1,h-8,w-2,1,GOLD.mid);r(1,h-2,w-2,1,GOLD.lo);r(10,2,w-20,1,GOLD.mid);r(4,14,w-8,1,GOLD.lo);
  for(let X=18;X<w-18;X+=8)if(Math.abs(X-c)>18){r(X,21,3,1,GOLD.mid);r(X+1,20,1,3,GOLD.hi);r(X,h-5,3,1,GOLD.mid);r(X+1,h-6,1,3,GOLD.hi)}
  for(const X of [0,w-8]){r(X+1,26,1,h-34,GOLD.hi);r(X+6,26,1,h-34,GOLD.lo);for(let y=38;y<h-18;y+=22)cPlate(r,X+1,y,6,10,GOLD)}
  for(const X of [0,w-18]){cPlate(r,X,16,18,11,GOLD);cPlate(r,X,h-11,18,11,GOLD);for(const Y of [21,h-6]){r(X+7,Y-1,4,3,CK);r(X+8,Y-1,2,2,'#c8372f');r(X+8,Y-1,1,1,'#ffb09a')}}
  r(8,h-10,w-16,1,'#5a1a20')}
 // the lock
 if(i>0){const m=i===1?IRN:i===2?BRZ:i===3?{hi:'#aeb7c0',mid:'#6a737d',lo:'#343a42',dk:'#16191d'}:GOLD,q=i===4?13:i===3?12:10,H=i>2?17:15;cPlate(r,c-q,16,q*2,H,m);if(i===4){r(c-9,18,18,12,'#39434e');cCross(r,c,23,1)}else{r(c-2,19,4,4,CK);r(c-1,23,2,4,CK);r(c-2,19,1,1,'#c8662e');cStud(r,c-q+2,18,m);cStud(r,c+q-4,18,m);cStud(r,c-q+2,16+H-4,m);cStud(r,c+q-4,16+H-4,m)}}})}
const CKL=['#3a2515','#24160d','#120c0a','#14171b','#232a32'];
