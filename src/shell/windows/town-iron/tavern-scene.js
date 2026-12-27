// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/tavern-scene.js — THE COPPER TANKARD WITH ITS FRONT WALL TAKEN AWAY (?ui=iron; the owner's approved Tavern, 2026-12-22):
// the common room, the barkeep, five patrons who really drink from what they hold, and the fireworks over the roof while a round is on.
//
// Drawn at 1 art px, shown at 2. A patron is one of the town's people with the far arm cut away and a new one drawn from the shoulder to a hand that
// holds the tankard; the hand moves between the table, the mouth and a raised toast. `lively`: a round's fireworks are up, by the server's clock.
// ════════════════════════════════════════════════════════════════════════
import { IMG, el, rn, lit, std, pxCanvas } from './brush.js';
import { night, plaza, person, layer } from './havora-scene.js';
import { strip, folk, beat, still } from './strip.js';
import { breathAt } from '../../../render/motion.js';

/* where the room stands in a w × h picture: the floor, the roof's foot and height, its walls, the two tables and the bar */
function roomOf(w, h) {
  const fl = h - 22, rm = 92, top = fl - rm, RH = h > 310 ? 54 : Math.min(36, Math.max(20, top - 60));
  return { fl, rm, top, RH, rf: top - RH, L: 16, R: w - 16, T1: (w * 0.335) | 0, T2: (w * 0.545) | 0, BX: w - 116 };
}
/** Where the two signs hang, in screen px from the top: the Tavern's own, and the round's. */
export function signsAt(h) { const g = roomOf(400, h); const name = (g.top - 9) * 2; return { name, round: Math.max(8, Math.min((g.rf - 3) * 2, name - 92)) }; }

function theRoom(r, x, w, h, lively) {
  const { fl, rm, top, RH, rf, L, R, T1, T2, BX } = roomOf(w, h);
  const n=rn(131),W=R-L;
   /* roof: brown shingle, two lit dormers, the chimney */
   for(let y=0;y<RH;y++){const q=Math.round((RH-1-y)*.6),X=L-10+q,ww=W+20-2*q;r(X,rf+y,ww,1,y%6===5?'#33201a':'#503126');
     if(y%6===0)for(let i=0;i<ww;i+=12)if(n()<.7)r(X+i,rf+y,8,1,'#6d4634');if(y%6!==5)for(let i=0;i<ww;i+=8)r(X+(i+(y/6|0)*4)%ww,rf+y,1,1,'#38241c');r(X-1,rf+y,2,1,'#0c0806');
     r(X+ww-1,rf+y,2,1,'#0c0806')}
   r(L+12,rf-2,W-24,3,'#7a5038');r(L+12,rf-3,W-24,1,'#0c0806');const cx=L+20;for(let y=rf-22;y<rf+14;y+=5){r(cx,y,18,5,'#565a60');r(cx,y+4,18,1,'#2b2d30');
     r(cx+((y%2)*7)+4,y,1,4,'#2b2d30')}r(cx-2,rf-24,22,4,'#70757c');r(cx-2,rf-20,22,1,'#17191c');
   for(const X of lively?[]:[w*.3|0,w*.66|0]){for(let k=0;k<9;k++){r(X+9-k-2,rf+3+k,2*k+4,1,'#6d4634');r(X+9-k-3,rf+3+k,1,1,'#0c0806');r(X+9+k+2,rf+3+k,1,1,'#0c0806')}
     r(X,rf+12,19,16,'#0c0806');r(X+1,rf+12,17,15,'#a99c80');r(X+5,rf+14,9,11,'#3a2416');r(X+6,rf+15,7,9,'#f0b45a');r(X+9,rf+15,1,9,'#3a2416');r(X+6,rf+19,7,1,'#3a2416');
     lit(x,X+9,rf+19,18,.3)}
   r(L-10,top-1,W+20,5,'#0c0806');r(L-9,top,W+18,3,'#7a5433');
   /* the common room */
   r(L,top+4,W,rm-4,'#9c9072');for(let i=0;i<W*rm/50;i++)r(L+n()*(W-3)|0,top+4+n()*(rm-34)|0,2,1,n()<.5?'#8a7e62':'#aea285');
     for(let X=L;X<R;X+=8){r(X,fl-30,8,30,n()<.4?'#573a24':'#61422a');r(X,fl-30,1,30,'#33210f')}r(L,fl-31,W,2,'#8a6039');
   const sh=x.createLinearGradient(0,top,0,fl);sh.addColorStop(0,'rgba(10,7,4,.55)');sh.addColorStop(.5,'rgba(10,7,4,.22)');sh.addColorStop(1,'rgba(10,7,4,.34)');
     x.fillStyle=sh;x.fillRect(L,top+4,W,rm-4);
   for(let X=L+30;X<R-20;X+=52){r(X,top+4,8,7,'#0c0806');r(X+1,top+4,6,6,'#5a3f26');r(X+1,top+4,1,6,'#8a6039')}r(L,top+4,W,4,'#3a2517');r(L,top+7,W,1,'#120c07');
     for(const X of [L-3,R-3]){r(X,top,6,rm,'#120c07');r(X+1,top+1,4,rm-1,'#5a3f26');r(X+1,top+1,1,rm-1,'#8a6039')}
   const win=(X,Y)=>{r(X-2,Y-2,24,24,'#120c07');r(X-1,Y-1,22,22,'#7a5433');r(X,Y,20,20,'#16222f');r(X,Y+14,20,6,'#111a19');
     if(lively){for(const [a,b,c] of [[5,5,'#ffd27a'],[14,8,'#e0662a'],[10,3,'#9fc8e0']]){r(X+a-2,Y+b,5,1,c);r(X+a,Y+b-2,1,5,c)}lit(x,X+10,Y+9,26,.3,'255,190,110')}
     r(X+9,Y,2,20,'#5a3f26');r(X,Y+9,20,2,'#5a3f26');r(X-3,Y+21,26,2,'#8a6039')};win((T1+T2>>1)-10,top+16);
   /* a dartboard, a stag's head, hams over the bar: a room people come back to */
   {const X=T1-14,Y=top+27;for(let q=9;q>0;q--)for(let a=-q;a<=q;a++){const b=Math.sqrt(q*q-a*a)|0;
     r(X-b,Y+a,2*b+1,1,q===9?'#120c07':q>7?'#3a2517':q>5?'#d8c391':q>3?'#8a2a1e':q>1?'#d8c391':'#4d6b45')}r(X+3,Y-4,5,1,'#c9cfd0');r(X+7,Y-5,2,3,'#a93a28');
     r(X-2,Y+3,5,1,'#c9cfd0');r(X+2,Y+2,2,3,'#3d6b8a')}
   {const X=T2+14,Y=top+33;r(X-6,Y-4,13,12,'#120c07');r(X-5,Y-3,11,10,'#74502f');r(X-3,Y-6,7,10,'#6d4a2c');r(X-3,Y-6,2,10,'#8f683e');r(X-1,Y+2,3,4,'#3a2416');
     r(X-2,Y-3,1,1,'#120c07');r(X+2,Y-3,1,1,'#120c07');for(const d of [-1,1])for(let k=0;k<9;k++){r(X+d*(3+k*.8)|0,Y-7-k,2,1,'#cfc3a0');
     if(k%3===2)r(X+d*(5+k)|0,Y-9-k,1,3,'#cfc3a0')}}
   /* the fireplace, its mantel and what hangs over it */
   const HX=L+10;r(HX-3,top+10,48,rm-54,'#0c0806');r(HX-2,top+11,46,rm-55,'#565a60');for(let y=top+11;y<fl-44;y+=7){r(HX-2,y+6,46,1,'#33363a');
     for(let i=(y%2)*6;i<46;i+=13)r(HX-2+i,y,1,6,'#33363a')}{/* a pewter plate and two tankards on the mantel */const Y=fl-47;r(HX+16,Y-15,13,14,'#120c07');
     r(HX+17,Y-14,11,12,'#b9713c');r(HX+18,Y-13,9,10,'#d8945a');r(HX+20,Y-11,5,6,'#a45f2e');for(const X of [HX+3,HX+34]){r(X,Y-8,7,8,'#120c07');r(X+1,Y-7,5,6,'#b9713c');
     r(X+1,Y-7,1,6,'#efb27a')}}r(HX-6,fl-47,54,4,'#0c0806');r(HX-5,fl-46,52,3,'#74502f');r(HX-5,fl-46,52,1,'#a8784a');
   r(HX-4,fl-43,50,43,'#0c0806');r(HX-3,fl-42,48,42,'#5c6066');for(let y=fl-42;y<fl;y+=7){r(HX-3,y+6,48,1,'#33363a');for(let i=(y%2)*6;i<48;i+=12)r(HX-3+i,y,1,6,'#3b3e43')}
     for(let y=0;y<30;y++){const q=y<9?Math.round(9+6*Math.sqrt(y/9)):15;r(HX+21-q,fl-30+y,2*q,1,'#0b0908')}r(HX+9,fl-4,24,3,'#3a2416');r(HX+11,fl-6,20,3,'#54341d');
   lit(x,HX+21,fl-12,96,.5);
   /* the bar: bottles and casks behind it */
   for(const [Y,k0] of [[top+34,0],[top+50,3]]){r(BX+4,Y,88,4,'#0c0806');r(BX+4,Y,88,3,'#5a3f26');r(BX+4,Y,88,1,'#8a6039');
     for(let i=0;i<11;i++){const X=BX+7+i*8,c=[['#4d6b45','#7fa06c'],['#7f3a26','#b8603c'],['#4d6a78','#7c9aa8'],['#b08b3e','#dcb865']][(i+k0)%4];
     if((i+k0)%5===4){r(X,Y-6,6,6,'#0c0806');r(X+1,Y-5,4,4,'#9aa1a5');continue}r(X,Y-9,5,9,'#0c0806');r(X+1,Y-7,3,6,c[0]);r(X+1,Y-7,1,6,c[1]);r(X+2,Y-11,1,3,'#8a6a3a')}}
   /* lamps and strings of bunting */
   for(const X of [L+65,T2-14,R-12]){r(X,top+8,1,9,'#5a616b');r(X-3,top+17,8,10,'#0c0806');r(X-2,top+18,6,8,'#f0b45a');r(X-1,top+20,4,4,'#ffe6a6');lit(x,X,top+22,56,.34)}
   if(lively)for(let X=L+66;X<BX-6;X+=9){const d=Math.sin((X-L)/52*Math.PI)*3|0;r(X,top+9+d,9,1,'#8d7a58');
     for(let k=0;k<4;k++)r(X+1+k,top+10+d+k,7-2*k,1,['#a93a28','#c9a65c','#4d6a78'][((X-L)/9|0)%3])}
   /* floor and street */
   r(L-4,fl,W+8,4,'#0c0806');r(L-3,fl,W+6,3,'#74502f');r(L-3,fl,W+6,1,'#a8784a');plaza(x,w,fl+4,h);x.fillStyle='rgba(8,9,13,.55)';x.fillRect(0,fl+4,w,h);
     lit(x,HX+21,fl+8,60,.2);
   r(L-3,fl+4,W+6,2,'rgba(0,0,0,.5)')
}

/* the bar stands in front of whoever tends it */
function theBar(r, x, BX, fl) {
  const n=rn(7),b=fl;r(BX,b-29,96,29,'#0c0806');r(BX+1,b-23,94,22,'#5a3a22');for(let i=0;i<94;i+=12){r(BX+1+i,b-23,1,22,'#33210f');r(BX+4+i,b-19,7,14,'#4a2f1b');
    r(BX+4+i,b-19,7,1,'#2a190f')}r(BX-3,b-30,102,7,'#0c0806');r(BX-2,b-29,100,5,'#8a5c36');r(BX-2,b-29,100,1,'#c08a55');
    for(let i=0;i<12;i++)r(BX+n()*84|0,b-27+(n()*2|0),9,1,'#6f4728');std(x,'kegs',BX+49,b-29);r(BX+12,b-35,8,6,'#0c0806');r(BX+13,b-34,6,5,'#c9b98e')
}

/* ── THE PATRONS ── what is cut from each picture, the shoulder, the mouth, and the sleeve's two colours */
const PEOPLE = Object.freeze({
  carter: { who: 'folk_carter', cut: [[37, 30, 8, 18]], sh: [36, 33], mo: [36, 30], c: ['#cfc7b0', '#8f8774'] }, brute: { who: 'outfit_brute', cut: [[37, 31, 14, 23], [40, 53, 12, 6]], sh: [36, 31], mo: [36, 28], c: ['#d9d4c2', '#96907e'] },
  fish: { who: 'folk_fishmonger', cut: [[37, 19, 12, 36]], sh: [36, 34], mo: [34, 31], c: ['#6d8a45', '#465c2c'] }, reeve: { who: 'reeve', cut: [[37, 32, 8, 17]], sh: [36, 34], mo: [34, 31], c: ['#8a6238', '#573c20'] },
  porter: { who: 'folk_dock_porter', cut: [[38, 31, 9, 20]], sh: [38, 33], mo: [37, 30], c: ['#d9a27c', '#a87250'] },
});

/** Everyone at the tables, on one canvas; each drinks to a rhythm of their own, and all of them toast a round. */
function patrons(host, doc, w, h, up) {
  const { fl, T1, T2, BX } = roomOf(w, h), cv = pxCanvas(w, h, () => {}), x = cv.getContext('2d'), tmp = el('canvas'), ART = {};
  cv.classList.add('ti-live', 'ti-layer');
  host.appendChild(cv);
  tmp.width = tmp.height = 64;
  const tx = tmp.getContext('2d', { willReadFrequently: true }), r = (X, Y, W, H, c) => { x.fillStyle = c; x.fillRect(X | 0, Y | 0, W, H); };
  for (const [k, p] of Object.entries(PEOPLE)) ART[k] = folk(p.who, 'idle', 's');
  const tankard=(X,Y,tilt)=>{/* held by the middle; tilt 1 = drinking */if(tilt){r(X-4,Y-4,8,7,'#0c0806');r(X-3,Y-3,6,5,'#b9713c');r(X-3,Y-3,6,1,'#efb27a');
    r(X+1,Y-3,1,5,'#7d4520');r(X-4,Y-3,1,5,'#f2ead2');return}r(X-3,Y-5,7,9,'#0c0806');r(X-2,Y-4,5,7,'#b9713c');r(X-2,Y-4,1,7,'#efb27a');r(X-2,Y,5,1,'#7d4520');
    r(X-3,Y-6,7,2,'#f2ead2');r(X-2,Y-7,3,1,'#fffbe8')};
  const line=(a,b,c,W)=>{const N=Math.max(1,Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]))|0;for(let i=0;i<=N;i++)r(a[0]+(b[0]-a[0])*i/N-(W>>1),a[1]+(b[1]-a[1])*i/N-(W>>1),W,W,c)};
  const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],ease=k=>Math.max(0,Math.min(1,k));
  /* where a hand is at a moment: [how far from the table to the mouth, how far to the toast] */
  const pose=(kind,t,ph)=>{if(up){const L={sip:3.2,talk:2.6,long:4,stand:3}[kind],q=((t+ph)%L)/L;if(q<.12)return [0,q/.12];if(q<.5)return [0,1-.16*(Math.floor(q*22)%2)];
    if(q<.62){const k=(q-.5)/.12;return [k,1-k]}if(q<.88)return [1,0];return [1-(q-.88)/.12,0]}
   const L={sip:6,talk:9,long:7.5,stand:8}[kind],q=((t+ph*1.7)%L)/L,a={sip:.24,talk:.14,long:.4,stand:.2}[kind];if(q<.07)return [q/.07,0];if(q<a)return [1,0];
     if(q<a+.07)return [1-(q-a)/.07,0];return [0,0]};
  const man=(k,X,ph,kind,t,fy,rest)=>{const D=PEOPLE[k],A=ART[k];if(!A)return;
    const fr=breathAt(t*1000,Math.round(ph*3))%A.n,[m,c]=pose(kind,t,ph),lift=up&&c>.8?1:0,bob=kind==='talk'&&!up&&Math.floor(t*1.4+ph)%3===0?1:0;
   tx.clearRect(0,0,64,64);tx.drawImage(A.image,fr*(A.image.width/A.n),0,64,64,0,0,64,64);for(const z of D.cut)tx.clearRect(...z);
   /* close the edge the arm left open */const d=tx.getImageData(D.cut[0][0]-1,D.cut[0][1],1,D.cut[0][3]).data;tx.fillStyle='#0c0806';
     for(let y=0;y<D.cut[0][3];y++)if(d[y*4+3]>40)tx.fillRect(D.cut[0][0],D.cut[0][1]+y,1,1);
   const ox=X-32,oy=fy-58-lift-bob;x.drawImage(tmp,ox|0,oy|0);const sh=[ox+D.sh[0],oy+D.sh[1]],mo=[ox+D.mo[0]+3,oy+D.mo[1]+1],to=[ox+D.sh[0]+6,oy+D.sh[1]-15];
     let H=mix(rest,mo,ease(m));H=mix(H,to,ease(c));H=[Math.round(H[0]),Math.round(H[1])];
   const el2=[(sh[0]+H[0])/2+4-c*3,(sh[1]+H[1])/2+(c>.5?0:3)];line(sh,el2,'#0c0806',5);line(el2,H,'#0c0806',5);line(sh,el2,D.c[1],3);
     line([sh[0]-1,sh[1]],[el2[0]-1,el2[1]],D.c[0],2);line(el2,H,'#a87250',3);line([el2[0]-1,el2[1]],[H[0]-1,H[1]],'#dba67f',2);
   tankard(H[0]-(m>.9?3:0),H[1]-1,m>.9);r(H[0]-1,H[1]-2,4,4,'#0c0806');r(H[0],H[1]-1,3,2,'#e0b083');
   if(up&&c>.8&&Math.floor(t*6+ph)%3===0){r(H[0]-4,H[1]-9,2,2,'#f2ead2');r(H[0]+4,H[1]-10,1,2,'#f2ead2')}};
  const table=(X,k)=>{const y=fl-12;x.fillStyle='rgba(8,5,3,.55)';x.fillRect(X-28,y+5,57,fl-y-5);r(X-33,y-1,67,6,'#0c0806');r(X-32,y,65,4,'#8a5c36');r(X-32,y,65,1,'#c08a55');
    for(let i=0;i<5;i++)r(X-28+i*12,y+2,7,1,'#6f4728');for(const a of [-28,24]){r(X+a,y+5,5,fl-y-5,'#0c0806');r(X+a+1,y+5,3,fl-y-5,'#6b4527');r(X+a+1,y+5,1,fl-y-5,'#94663c')}
    r(X-23,fl-5,47,2,'#54341d');
   /* a candle and what is left of supper */r(X-1,y-7,3,7,'#efe6cf');r(X-1,y-9,2,2,'#ffd27a');r(X-3,y-1,7,1,'#b59658');lit(x,X,y-8,26,.34);if(k){r(X-30,y-3,11,3,'#0c0806');
     r(X-29,y-3,9,2,'#c9b98e');r(X-27,y-5,5,3,'#a8652f');r(X-27,y-5,5,1,'#d0924c')}else{r(X-29,y-5,9,5,'#0c0806');r(X-28,y-4,7,3,'#e0b64c');r(X-28,y-4,7,1,'#f7dc8a');
     r(X-25,y-3,1,1,'#a8792c')}};
  const chair=X=>{r(X-11,fl-27,23,16,'#0c0806');r(X-10,fl-26,21,14,'#4f3019');for(let k=0;k<21;k+=5)r(X-10+k,fl-26,1,14,'#2d1a0c');r(X-10,fl-26,21,2,'#84572f')};
  const cat=(X,Y,t)=>{const b=Math.floor(t*1.2)%4===0?1:0;r(X,Y-6-b,13,6+b,'#0c0806');r(X+1,Y-5-b,11,4+b,'#b8743c');for(let k=2;k<11;k+=3)r(X+k,Y-5-b,1,2,'#7d4520');
    r(X-3,Y-7,6,6,'#0c0806');r(X-2,Y-6,4,4,'#cf8a4c');r(X-3,Y-8,2,2,'#0c0806');r(X+1,Y-8,2,2,'#0c0806');r(X-2,Y-4,1,1,'#120c07');r(X+9,Y-2,6,2,'#0c0806');
    r(X+9,Y-2,5,1,'#b8743c')};
  const at = (t) => {
    x.clearRect(0, 0, w, h);
    cat(T1 - 58, fl + 1, t);
    const seats = /** @type {[string, number, number, string][]} */ ([['carter', T1 - 16, 0, 'sip'], ['fish', T1 + 14, 2.1, 'talk'], ['reeve', T2 - 16, 1.2, 'long'], ['brute', T2 + 14, 3.4, 'sip']]);
    for (const p of seats) chair(p[1]);
    for (const p of seats) man(p[0], p[1], p[2], p[3], t, fl + 5, [p[1] + 9, fl - 16]);
    table(T1, 0); table(T2, 1);
    man('porter', BX + 13, 0.6, 'stand', t, fl + 3, [BX + 24, fl - 14]);   // one stands at the bar and leans on it
  };
  if (still(doc)) { at(up ? 1.05 : 0.9); return; }
  let t = 0;
  at(0);
  beat(cv, 110, () => { t += 0.11; at(t); return true; });
}

const SHELLS = /** @type {readonly (readonly [string, number, number, number, number])[]} */ (Object.freeze([['fw_gold', 140, 15, 70, 62], ['fw_cinder', 136, 14, 68, 64], ['fw_frost', 140, 14, 70, 62]]));   // [picture, frame, frames, its heart]
function fireworks(host, doc, w, h) {
  const { rf } = roomOf(w, h), sky = layer(), n = rn(97), cy = Math.max(38, rf * 0.42), show = (k, X, Y, o) => { const [key, fw, frames, cx, cyy] = SHELLS[k], s = strip(IMG[key], fw, frames, (X - cx) | 0, (Y - cyy) | 0, 10, o); if (s) sky.appendChild(s); };
  host.appendChild(sky);
  if (still(doc)) { show(0, w * 0.25, cy + 4, { at: 6 }); show(2, w * 0.76, cy, { at: 6 }); show(1, w * 0.52, cy - 12, { at: 5 }); return; }
  let k = 0;
  const shoot = () => {
    const X = (w * (0.18 + n() * 0.64)) | 0, Y = (30 + n() * Math.max(6, rf - 92)) | 0, burst = k++ % 3, rise = strip(IMG.fw_rise, 7, 5, X - 3, rf - 10, 12, { once: true, done: () => show(burst, X, Y, { once: true }) });
    if (rise) { rise.classList.add('is-rise'); rise.style.setProperty('--rise', (Y - rf + 10) * 2 + 'px'); sky.appendChild(rise); }
    return true;
  };
  shoot();
  beat(sky, 700, shoot);
}

/** The Tavern and the sky over it. */
export function drawTavern(host, doc, lively) {
  const w = host.clientWidth >> 1, h = host.clientHeight >> 1, { fl, top, rf, L, BX } = roomOf(w, h);
  host.replaceChildren(pxCanvas(w, h, (r, x) => {
    night(x, r, w, top + 20, true);
    if (lively) { lit(x, w * 0.3, rf - 26, 110, 0.16, '255,200,110'); lit(x, w * 0.72, rf - 30, 110, 0.14, '150,200,255'); }
  }));
  if (lively) fireworks(host, doc, w, h);
  const over = (draw) => { const c = pxCanvas(w, h, draw); c.classList.add('ti-live', 'ti-layer'); host.appendChild(c); };
  over((r, x) => theRoom(r, x, w, h, lively));
  const fire = strip(IMG.hf_grate, 64, 8, L - 1, fl - 62, 8);
  if (fire) { fire.classList.add('is-grate'); host.appendChild(fire); }
  person(host, 'folk_tavern_keeper', 'idle', 's', BX + 36, fl - 13, 0);
  over((r, x) => theBar(r, x, BX, fl));
  patrons(host, doc, w, h, lively);
}
