// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/work-art.js — THE TEN HALL WORKS, dressed to the home they stand in
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// ════════════════════════════════════════════════════════════════════════
import { figure, std, trim } from './brush.js';
import { flameMark } from './estate-brush.js';

/* ── what the works look like in each yard. The same ten works; richer grounds dress them better ── */
const WORKART={};
export function workArt(key,t){const k=key+t;if(k in WORKART)return WORKART[k];let c=null;
 const swap={pile:{2:'shed',3:'shed',4:'kpile'},well:{4:'kwell'},lamp:{3:'glamp'}}[key];if(swap&&swap[t])c=trim(swap[t]);
 else if(key==='lamp'&&t===4)c=figure(17,46,r=>{r(7,10,3,34,'#17191c');r(8,10,1,34,'#5a616b');r(4,42,9,3,'#17191c');r(5,42,7,1,'#6a727c');r(2,8,13,4,'#17191c');
   r(3,9,11,2,'#4a5058');for(let k=0;k<3;k++)r(3+k*4,4,2,5,'#17191c');/** @type {[number,number,number,string][]} */([[5,5,7,'#b5421c'],[6,3,5,'#f08a34'],[7,1,3,'#ffd27a']]).forEach(([X,Y,W,q])=>r(X,Y,W,9-Y,q))});
 else if(key==='lamp'&&t===5)c=figure(27,47,r=>{r(12,12,3,32,'#17140f');r(13,12,1,32,'#c9a65c');r(8,42,11,4,'#17140f');r(9,42,9,2,'#a89d83');r(9,42,9,1,'#c4b99c');
   r(4,14,19,2,'#17140f');r(5,14,17,1,'#c9a65c');for(const X of [1,17]){r(X,16,9,12,'#17140f');r(X+1,17,7,10,'#c9a65c');r(X+2,18,5,8,'#f0b45a');
   r(X+3,19,3,5,'#fff0c0')}flameMark(r,13,13)});
 else if(key==='well'&&t===3)c=figure(32,46,(r,x)=>{std(x,'well',2,46);for(let y=0;y<11;y++){const q=6+y;r(16-q,1+y,2*q,1,y%4===3?'#2b3640':'#4a5a67');
   r(16-q,1+y,q,1,y%4===3?'#3a4852':'#5f717f')}r(14,0,4,2,'#d8b46c')});
 else if(key==='well'&&t===5)c=figure(34,46,(r)=>{for(const X of [4,27]){r(X-1,12,5,24,'#17140f');r(X,12,3,24,'#b8ad90');r(X,12,1,24,'#ddd2b4')}for(let y=0;y<9;
   y++){const q=6+y*1.2;r(17-q-1,4+y,2*q+2,1,'#17140f');r(17-q,4+y,2*q,1,y%4===3?'#6c2019':'#8c2f22');r(17-q,4+y,q,1,'#b04a34')}flameMark(r,17,7);r(16,13,1,12,'#8d7a58');
   r(14,24,5,5,'#17140f');r(15,25,3,3,'#8a6039');r(2,30,30,15,'#17140f');r(3,31,28,13,'#a89d83');r(3,31,28,2,'#ddd2b4');r(6,32,22,3,'#1d3a4e');r(9,32,8,1,'#7fb2cc');
   for(let X=5;X<29;X+=7)r(X,37,1,7,'#7a7159');r(3,40,28,1,'#7a7159');r(1,43,32,2,'#c4b99c')});
 else if(key==='pile'&&t===5)c=figure(40,34,r=>{r(0,6,40,28,'#17140f');r(1,7,38,27,'#a89d83');r(1,7,38,2,'#ddd2b4');for(let y=0;y<24;
   y++){const q=y<8?Math.round(15*Math.sqrt((y+1)/8)):15;r(20-q,10+y,2*q,1,'#1a120b')}for(let y=0;y<4;y++)for(let i=0;i<(y>2?4:5);i++){const X=7+i*5+(y%2)*2,Y=29-y*5;
   r(X,Y,5,5,'#3a2416');r(X+1,Y+1,3,3,'#b98a57');r(X+1,Y+1,2,1,'#dcb37c')}r(17,3,7,5,'#c4b99c')});
 else if(key==='coop'&&t>=2)c=figure(t===2?42:36,42,r=>{const P={2:['#8a4a32','#62301f','#a96246','#6e4629','#84572f'],3:['#4a5a67','#2b3640','#6d808e','#cfc7b0',
   '#e6dfc9'],4:['#4d5258','#33373c','#747a82','#5c6066','#7b8188'],5:['#8c2f22','#6c2019','#b04a34','#a89d83','#d2c7a9']}[t],W=t===2?42:36;
   r(3,14,W-10,18,'#17120c');r(4,15,W-12,16,P[3]);for(let X=4;X<W-9;X+=t>3?8:5)r(X,15,1,16,t>3?'#4a463c':'#3a2517');r(4,15,W-12,1,P[4]);for(let y=0;y<13;
     y++){const q=3+y*(W/2-4)/12,c=(W-4)/2;r(c-q-1,2+y,2*q+2,1,'#17120c');r(c-q,2+y,2*q,1,y%4===3?P[1]:P[0]);r(c-q,2+y,q*.8,1,y%4===3?P[0]:P[2])}
   r(8,20,8,11,'#17120c');r(9,21,6,10,'#2a1a10');r(20,19,8,7,'#17120c');r(21,20,6,5,'#f0a850');r(24,20,1,5,'#3a2416');if(t<4){r(5,32,2,7,'#3a2517');
     r(W-12,32,2,7,'#3a2517')}else r(2,31,W-8,6,P[3]);for(let k=0;k<12;k++){r(W-10+k*.7|0,29+k,5,1,'#17120c');
     r(W-9+k*.7|0,29+k,3,1,k%3?'#8f683e':'#c09664')}if(t===5)flameMark(r,16,5)});
 return WORKART[k]=c||trim(key,{oven:57}[key])}
