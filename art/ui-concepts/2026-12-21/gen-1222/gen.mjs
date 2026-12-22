// node gen.mjs <block> <asset:take>...   ('all:1' = take 1 of every asset). PixelLab subscription generations only.
// Stops before a call when a block cap or the 300 total would be passed, when the plan is short, or when the bought credit is not exactly $25. The key is never written out.
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {JOBS,BLOCKS,TOTAL_CAP} from './jobs.mjs';
const D=dirname(fileURLToPath(import.meta.url)),API='https://api.pixellab.ai/v2',H={Authorization:'Bearer '+process.env.PIXELLAB_API_KEY,'Content-Type':'application/json'};
const [block,...want]=process.argv.slice(2),B=BLOCKS[block],OUT=join(D,'..',B.dir),MAN=join(OUT,'manifest.json');mkdirSync(OUT,{recursive:true});
const load=b=>{const p=join(D,'..',BLOCKS[b].dir,'manifest.json');return existsSync(p)?JSON.parse(readFileSync(p)):{takes:[]}};
const sum=m=>m.takes.reduce((a,t)=>a+(t.gens||0),0);
const jget=async p=>{const r=await fetch(API+p,{headers:H}),t=await r.text();if(!r.ok)throw Error(p+' '+r.status+' '+t.slice(0,300));return JSON.parse(t)};
const bal=async()=>{const b=await jget('/balance');return{gens:b.subscription.generations,usd:b.credits.usd}};
const man=load(block),jobs=JOBS.filter(j=>j.block===block&&want.some(w=>w===j.key||w==='all:'+j.take)&&!man.takes.some(t=>t.key===j.key&&t.status==='completed'));
const est=jobs.reduce((a,j)=>a+j.est,0),total=Object.keys(BLOCKS).reduce((a,b)=>a+sum(load(b)),0),before=await bal();
if(before.usd!==25)throw Error('STOP bought credit '+before.usd);if(sum(man)+est>B.cap)throw Error(`STOP block ${sum(man)}+${est} > ${B.cap}`);if(total+est>TOTAL_CAP)throw Error(`STOP total ${total}+${est} > ${TOTAL_CAP}`);if(before.gens<est)throw Error('STOP plan short');
if(process.env.DRY){console.log('dry',jobs.map(j=>j.key).join(' '),'est',est,'block',sum(man),'total',total);process.exit()}
man.balance_before??=before;
const one=async j=>{const body={description:j.prompt,no_background:true,seed:j.seed,image_size:{width:j.size[0],height:j.size[1]},target_palette:{colors:j.palette,name:'Hearthrise'}};
 if(j.ref){const b=readFileSync(join(D,'ref',j.ref+'.png'));body.style_image={image:{type:'base64',base64:b.toString('base64'),format:'png'},size:{width:b.readUInt32BE(16),height:b.readUInt32BE(20)},usage_description:'the same creature as a small game sprite: match its markings, gear and colors, draw it much larger and in finer detail'};body.style_options={color_palette:true,outline:false,detail:false,shading:false}}
 const file=`takes/${j.asset}-0${j.take}.png`,rec={key:j.key,asset:j.asset,take:j.take,file,endpoint:'create-image-pro-flash',size:j.size,prompt:j.prompt,seed:j.seed,palette:j.palette,...(j.ref?{reference:`gen-1222/ref/${j.ref}.png`}:{})};
 const r=await fetch(API+'/create-image-pro-flash',{method:'POST',headers:H,body:JSON.stringify(body)}),t=await r.text();if(!r.ok)return{...rec,status:'refused',error:r.status+' '+t.slice(0,300)};
 const a=JSON.parse(t),id=a.background_job_id||a.job_id||a.id;rec.job_id=id;
 for(const t0=Date.now();Date.now()-t0<400000;){await new Promise(s=>setTimeout(s,3000));const q=await jget('/background-jobs/'+id);
  if(q.status==='completed'){const L=q.last_response,im=(L.images||[L.image])[0],b=im?.base64?Buffer.from(im.base64.replace(/^data:.*?,/,''),'base64'):Buffer.from(await(await fetch(L.image_url)).arrayBuffer());
   mkdirSync(join(OUT,'takes'),{recursive:true});writeFileSync(join(OUT,file),b);const u=q.usage||L.usage||L.billing;return{...rec,status:'completed',gens:u?.generations??j.est}}
  if(q.status==='failed')return{...rec,status:'failed',gens:0,error:JSON.stringify(q.last_response).slice(0,300)}}
 return{...rec,status:'pending',gens:j.est}};
const out=[];await Promise.all(jobs.map(async(j,i)=>{await new Promise(s=>setTimeout(s,i*2100));try{out.push(await one(j))}catch(e){out.push({key:j.key,asset:j.asset,take:j.take,status:'error',error:String(e)})}}));
const after=await bal();man.takes.push(...out);man.takes.sort((a,b)=>a.asset<b.asset?-1:a.asset>b.asset?1:a.take-b.take);man.balance_after=after;man.gens_total=man.balance_before.gens-after.gens;writeFileSync(MAN,JSON.stringify(man,null,1)+'\n');
for(const o of out)console.log(o.key,o.status,o.gens??'',o.error||'');console.log('batch',before.gens-after.gens,'block',man.gens_total,'left',after.gens,'usd',after.usd);if(after.usd!==25)console.log('!!! CREDIT MOVED');
