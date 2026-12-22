// node sheet.mjs out.png scale file... : one row, nearest-neighbour, on the HUD's dark ground
import {readFileSync,writeFileSync} from 'node:fs';import {decodePNG,encodePNG,createImage} from '../../../../tools/world-art/png.mjs';
const [out,sc,...fs]=process.argv.slice(2),s=+sc,ims=fs.map(f=>decodePNG(readFileSync(f)));
const W=ims.reduce((a,i)=>a+i.width*s+16,16),H=Math.max(...ims.map(i=>i.height*s))+32,c=createImage(W,H);
for(let i=0;i<W*H;i++)c.data.set([20,22,26,255],i*4);let x=16;
for(const m of ims){for(let y=0;y<m.height*s;y++)for(let X=0;X<m.width*s;X++){const q=((y/s|0)*m.width+(X/s|0))*4;if(m.data[q+3]>127)c.data.set(m.data.subarray(q,q+3),((y+16)*W+x+X)*4)}x+=m.width*s+16}
writeFileSync(out,encodePNG(c));console.log(ims.map((m,i)=>{let part=0,a=[m.width,m.height,-1,-1];for(let y=0;y<m.height;y++)for(let X=0;X<m.width;X++){const v=m.data[(y*m.width+X)*4+3];if(v>0&&v<255)part++;if(v){a[0]=Math.min(a[0],X);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],X);a[3]=Math.max(a[3],y)}}return fs[i]+` ${m.width}x${m.height} box ${a} semi ${part}`}).join('\n'));
