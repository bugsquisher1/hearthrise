import {createImage,frame,blit} from './lib.mjs';import {put,px,KEY,rgb} from './pal.mjs';
export const get=(im,x,y)=>im.data[(y*im.width+x)*4+3]>127;
export const cut=(im,w)=>{for(let i=0;i<im.data.length;i+=4)if(w.data[i+3]>127)im.data[i+3]=0;return im};
export const clr=(im,x,y)=>{im.data[(y*im.width+x)*4+3]=0};
const back={};for(const[k,c]of Object.entries(KEY))back[rgb(c).join()]=k;
export const at=(im,x,y)=>{const i=(y*im.width+x)*4;return im.data[i+3]<128?'.':back[[...im.data.slice(i,i+3)].join()]};
// recolour palette letters inside a box, with an optional per-pixel test
export function re(im,[x0,y0,x1,y1],map,test){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const c=at(im,x,y);if(map[c]&&(!test||test(x,y)))px(im,x,y,map[c])}return im}
export function onto(dst,src,dx=0,dy=0){blit(dst,src,0,0,src.width,src.height,dx,dy,true);return dst}
// one dark outline round whatever is drawn (4-neighbour), drawn UNDER nothing: only empty pixels
export function outline(im){const o=[];for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)if(!get(im,x,y)&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>x+a>=0&&y+b>=0&&x+a<im.width&&y+b<im.height&&get(im,x+a,y+b)))o.push([x,y]);o.forEach(([x,y])=>px(im,x,y,'K'));return im}
export function line(pts){const o=[];for(let n=1;n<pts.length;n++){let[x,y]=pts[n-1];const[a,b]=pts[n],dx=Math.abs(a-x),dy=Math.abs(b-y),sx=Math.sign(a-x),sy=Math.sign(b-y);let e=dx-dy;for(;;){if(!o.length||o.at(-1)[0]!==x||o.at(-1)[1]!==y)o.push([x,y]);if(x===a&&y===b)break;const e2=2*e;if(e2>-dy){e-=dy;x+=sx}if(e2<dx){e+=dx;y+=sy}}}return o}
// a haft: 2 px wide, lit side and shade side
export function haft(w,h,a,b,lit='e',shade='c',wide=[1,0],wrap){const c=createImage(w,h);line([a,b]).forEach(([x,y],i)=>{const W=wrap&&wrap(i);px(c,x,y,W?W[0]:lit);px(c,x+wide[0],y+wide[1],W?W[1]:shade)});return outline(c)}
// a chain: links of a flat (2 px, bright) and an edge-on (1 px, dark) in turn
export function chain(w,h,pts,cols=['I','l','h']){const c=createImage(w,h);line(pts).forEach(([x,y],i)=>px(c,x,y,cols[i%3]));return outline(c)}
// a sagging curve through three points
export const sag=(a,m,b,n=24)=>Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return[Math.round(u*u*a[0]+2*u*t*m[0]+t*t*b[0]),Math.round(u*u*a[1]+2*u*t*m[1]+t*t*b[1])]});
export {createImage,frame,put,px,blit};
