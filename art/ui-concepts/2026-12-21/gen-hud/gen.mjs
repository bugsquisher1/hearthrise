// PixelLab runner for the Hunting HUD art. node gen.mjs <jobs.json> [round2]   (round2 keeps its own ledger and cap in manifest.medallion_r2)
// Subscription generations only: stops if the ledger would pass CAP, if the plan is short, or if bought credit is not exactly $25.00.
// The key is read from PIXELLAB_API_KEY and never written out.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
const D=dirname(fileURLToPath(import.meta.url)),API='https://api.pixellab.ai/v2',H={Authorization:'Bearer '+process.env.PIXELLAB_API_KEY,'Content-Type':'application/json'};
const R2=process.argv[3]==='round2',CAP=R2?55:110,USD=25,MAN=join(D,'manifest.json');
export const PALETTE=['#050607','#0b0c0e','#171918','#1d2024','#2a2f36','#3d434b','#6a7380','#8f98a4','#4a3b24','#6b5632','#8f7445','#b59658','#e6c986','#3a160c','#74211a','#b24e1e','#e08a3e','#ffd994','#e2d9c5','#261816','#3a2a22','#4d3a33'];
const jget=async p=>{const r=await fetch(API+p,{headers:H});const t=await r.text();if(!r.ok)throw Error(p+' '+r.status+' '+t.slice(0,300));return JSON.parse(t)};
const bal=async()=>{const b=await jget('/balance');return{gens:b.subscription.generations,usd:b.credits.usd}};
const jobs=JSON.parse(readFileSync(process.argv[2]));const all=existsSync(MAN)?JSON.parse(readFileSync(MAN)):{palette:PALETTE,takes:[]};const man=R2?(all.medallion_r2??={takes:[]}):all;
const before=await bal();if(before.usd!==USD)throw Error('STOP bought credit '+before.usd);man.balance_before??=before;
const spent=man.balance_before.gens-before.gens,est=jobs.reduce((a,j)=>a+(j.est||6),0);
if(spent+est>CAP)throw Error(`STOP ${spent} spent + ${est} would pass ${CAP}`);if(before.gens<est)throw Error('STOP plan short');
const one=async j=>{const ep=j.endpoint||'create-image-pro-flash',body={description:j.prompt,no_background:true,seed:j.seed};
 if(ep==='create-image-pro-flash'){body.image_size={width:j.size[0],height:j.size[1]};body.target_palette={colors:PALETTE,name:'Hearthrise HUD'}}
 if(j.image)body.image={type:'base64',base64:readFileSync(join(D,j.image)).toString('base64'),format:'png'};
 const rec={asset:j.asset,file:j.file,endpoint:ep,size:j.size,prompt:j.prompt,seed:j.seed,...(j.image?{source:j.image}:{})};
 const r=await fetch(API+'/'+ep,{method:'POST',headers:H,body:JSON.stringify(body)});const t=await r.text();
 if(!r.ok)return{...rec,status:'refused',error:r.status+' '+t.slice(0,300)};
 const a=JSON.parse(t),id=a.background_job_id||a.job_id||a.id;rec.job_id=id;
 for(const t0=Date.now();Date.now()-t0<300000;){await new Promise(s=>setTimeout(s,3000));const q=await jget('/background-jobs/'+id);
  if(q.status==='completed'){const L=q.last_response,im=(L.images||[L.image])[0];const b=im?.base64?Buffer.from(im.base64.replace(/^data:.*?,/,''),'base64'):Buffer.from(await(await fetch(L.image_url)).arrayBuffer());
   mkdirSync(dirname(join(D,j.file)),{recursive:true});writeFileSync(join(D,j.file),b);const u=q.usage||L.usage||L.billing;return{...rec,status:'completed',usage:u,gens:u?.generations??null}}
  if(q.status==='failed')return{...rec,status:'failed',error:JSON.stringify(q.last_response).slice(0,300)}}
 return{...rec,status:'pending'}};
const out=[];await Promise.all(jobs.map(async(j,i)=>{await new Promise(s=>setTimeout(s,i*2100));try{out.push(await one(j))}catch(e){out.push({file:j.file,status:'error',error:String(e)})}}));
const after=await bal();man.takes.push(...out);man.balance_after=after;man.gens_total=man.balance_before.gens-after.gens;writeFileSync(MAN,JSON.stringify(all,null,1)+'\n');
for(const o of out)console.log(o.file,o.status,o.gens,o.error||'',o.job_id||'');console.log('batch',before.gens-after.gens,'total',man.gens_total,'left',after.gens,'usd',after.usd);if(after.usd!==USD)console.log('!!! CREDIT MOVED');
