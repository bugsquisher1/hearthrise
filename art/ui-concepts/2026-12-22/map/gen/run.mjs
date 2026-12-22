// node run.mjs <call 1|2> [repeat names...]   One create-1-direction-object call per run: one item per place, PixelLab subscription generations only.
// Stops before the call when the plan has fewer than 10 generations left, the bought credit is not exactly $25, the canvas is not in the
// 10-generation band (43-64 px, PixelLab tool guide; this endpoint has no price check), or the call already ran. The key is never written out.
// The endpoint takes no seed. The job is written to manifest.json as soon as it is accepted, and "node run.mjs <call>" then only fetches it.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
const D=dirname(fileURLToPath(import.meta.url)),API='https://api.pixellab.ai/v2',H={Authorization:'Bearer '+process.env.PIXELLAB_API_KEY,'Content-Type':'application/json'},MAX=10,CREDIT=25;
const P=JSON.parse(readFileSync(join(D,'places.json'))),MAN=join(D,'manifest.json'),RAW=join(D,'raw');
const n=+process.argv[2],repeats=process.argv.slice(3);if(!P.calls[n-1])throw Error('call must be 1 or 2');
const man=existsSync(MAN)?JSON.parse(readFileSync(MAN)):{endpoint:P.endpoint,size:P.size,style:P.style,style_images:P.style_images,calls:[]},save=()=>writeFileSync(MAN,JSON.stringify(man,null,1)+'\n');
const jget=async p=>{const r=await fetch(API+p,{headers:H}),t=await r.text();if(!r.ok)throw Error(p+' '+r.status+' '+t.slice(0,300));return JSON.parse(t)};
const bal=async()=>{const b=await jget('/balance');return{gens:b.subscription.generations,usd:b.credits.usd}};
let c=man.calls.find(x=>x.call===n);
if(!c){
 const all=P.calls.flat(),items=[...P.calls[n-1].map(([name,item])=>({name,item,file:`raw/${name}.png`})),...repeats.map(name=>{const f=all.find(a=>a[0]===name);if(!f)throw Error('unknown '+name);return{name,item:f[1],file:`raw/${name}-2.png`}})];
 if(items.length!==16)throw Error('STOP the call returns 16 pictures, items: '+items.length);
 const imgs=P.style_images.map(f=>readFileSync(join(D,f))),big=Math.max(...imgs.flatMap(b=>[b.readUInt32BE(16),b.readUInt32BE(20)]));
 if(big!==P.size[0]||big<43||big>64)throw Error('STOP largest style image is '+big+', wanted '+P.size[0]);
 const before=await bal();if(before.usd!==CREDIT)throw Error('STOP bought credit '+before.usd);if(before.gens<MAX)throw Error('STOP plan short '+before.gens);
 console.log('before',before,'canvas',big,'items',items.length);if(process.env.DRY)process.exit();
 const r=await fetch(API+'/create-1-direction-object',{method:'POST',headers:H,body:JSON.stringify({description:P.style,view:'top-down',style_images:imgs.map(b=>({type:'base64',base64:b.toString('base64'),format:'png'})),item_descriptions:items.map(i=>i.item)})}),t=await r.text();
 if(!r.ok)throw Error('refused '+r.status+' '+t.slice(0,500));
 const a=JSON.parse(t);c={call:n,object_id:a.object_id,job_id:a.background_job_id,n_frames:a.n_frames,quoted:a.usage??null,seed:null,balance_before:before,items};man.calls.push(c);save();console.log('accepted',a.object_id,a.n_frames,JSON.stringify(a.usage));
}
let o;for(const t0=Date.now();;){o=await jget('/objects/'+c.object_id);if(['review','completed','failed'].includes(o.status))break;if(Date.now()-t0>540000)throw Error('still '+o.status+', run again to fetch');await new Promise(s=>setTimeout(s,5000))}
c.status=o.status;c.balance_after=await bal();c.cost=c.balance_before.gens-c.balance_after.gens;save();
if(o.status!=='failed'){mkdirSync(RAW,{recursive:true});const u=o.frame_urls||[];await Promise.all(u.map(async(x,i)=>{const r=await fetch(x);if(!r.ok)throw Error('frame '+i+' '+r.status);writeFileSync(join(D,c.items[i]?.file||`raw/extra-${n}-${i}.png`),Buffer.from(await r.arrayBuffer()))}));console.log('saved',u.length)}
console.log(o.status,'cost',c.cost,'left',c.balance_after.gens,'usd',c.balance_after.usd);if(c.balance_after.usd!==CREDIT)console.log('!!! CREDIT MOVED');
