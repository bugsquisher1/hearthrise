// node tiers.mjs <out.png> <scale> <file>... : pieces side by side on one shared ground line, on the window charcoal. No generation.
import {readFileSync,writeFileSync} from 'node:fs';import {decodePNG,encodePNG,createImage} from '../../../../tools/world-art/png.mjs';
const [out,S,...f]=process.argv.slice(2),s=+S,G=8,I=f.map(p=>decodePNG(readFileSync(p))),W=I.reduce((a,i)=>a+i.width*s+G,G),H=40*s+2*G,c=createImage(W,H);
for(let q=0;q<c.data.length;q+=4)c.data.set([29,32,36,255],q);
let x=G;for(const i of I){let low=0;for(let y=0;y<i.height;y++)for(let k=0;k<i.width;k++)if(i.data[(y*i.width+k)*4+3])low=y;
 for(let y=0;y<=low;y++)for(let k=0;k<i.width;k++){const q=(y*i.width+k)*4;if(i.data[q+3])for(let b=0;b<s;b++)for(let a=0;a<s;a++)c.data.set([...i.data.subarray(q,q+3),255],((G+(y+i.height-1-low)*s+b)*W+x+k*s+a)*4)}x+=i.width*s+G}
writeFileSync(out,encodePNG(c));console.log(W+'x'+H);
