import {readFileSync} from 'node:fs';import {ROOT,createImage} from './lib.mjs';
const R=JSON.parse(readFileSync(ROOT+'art/world/palette.json')).ramps;
// letters per ramp, index appended by case order
export const KEY={};const L={shadow:'KkjJ',stone:'01234',earth:'abcdefg',leaf:'mnopqr',moss:'uv',bone:'yY',water:'wW',cloth:'xX',skin:'sS',torch:'tT',blood:'zZ',frost:'5 6'.replace(' ',''),venom:'7',gold:'8',bronze:'ABCD',iron:'EFGH',steel:'hiIl',mithril:'MNOP'};
for(const [r,cs] of Object.entries(R))cs.forEach((c,i)=>KEY[L[r][i]]=c);
export const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const back=Object.fromEntries(Object.entries(KEY).map(([k,c])=>[rgb(c).join(),k]));
export function dump(im,x0,y0,x1,y1){const o=[];for(let y=y0;y<y1;y++){let s='';for(let x=x0;x<x1;x++){const i=(y*im.width+x)*4;s+=im.data[i+3]<128?'.':(back[[...im.data.slice(i,i+3)].join()]??'?')}o.push(s)}return o}
export function put(im,rows,x0,y0){rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==='.'||ch===' ')return;const c=rgb(KEY[ch]??(()=>{throw Error('bad '+ch+' row '+y)})());const X=x+x0,Y=y+y0;if(X<0||Y<0||X>=im.width||Y>=im.height)return;const i=(Y*im.width+X)*4;im.data.set([...c,255],i)}));return im}
export const px=(im,x,y,ch)=>put(im,[ch],x,y);
