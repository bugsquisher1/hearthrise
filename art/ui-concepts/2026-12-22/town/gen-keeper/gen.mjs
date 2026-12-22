// node gen.mjs   Draws the shopkeeper: three takes, PixelLab subscription generations only (owner's yes 2026-12-22 02:47Z: 15 generations).
// Stops before the first call when the cap would be passed, the plan is short, or the bought credit is not exactly $25. The key is never written out.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
const D=dirname(fileURLToPath(import.meta.url)),MAN=join(D,'manifest.json'),CAP=15,EST=5,API='https://api.pixellab.ai/v2',H={Authorization:'Bearer '+process.env.PIXELLAB_API_KEY,'Content-Type':'application/json'};
const palette=['#0a0808','#1c1412','#33231b','#54361f','#7a5232','#9a6c43','#c08e5a','#642a18','#9c4a26','#c56c3a','#a89080','#a86f52','#d9a27a','#efc09a','#33412a','#4d5f3c','#6b8050','#5a1c14','#8a2a1e','#b2442e','#b9a77d','#d8c391','#efe0b4','#b59658','#e6c986','#3d434b','#8f98a4','#e2d9c5'];
const who='Waist-up portrait sprite of a village shopkeeper standing behind her counter, seen straight from the front. A sturdy woman of about fifty with a shrewd, warm half smile. Copper hair going grey, tied in a high round bun with a charcoal pencil stuck through it. Small round brass spectacles. A dark green wool dress with cream sleeves rolled to the elbow, a dark red neckerchief, and a brown leather apron with a row of three small blank parchment price tags pinned across the chest.';
const how='No counter, no background, cut off flat at the waist along the bottom edge. The figure is about 62 pixels wide and 64 pixels tall, centered at the bottom. Handcrafted 16-bit pixel art for a dark fantasy game, dark one pixel outline, few large clear shapes, readable face, muted earthy colors, warm lamp light from the upper left, crisp hard pixels, no anti-aliasing, no glow, no letters, no numbers.';
const pose=['Both forearms rest forward as if on a counter top, hands flat.','One hand rests forward as if on a counter top, the other holds a small closed leather ledger against her side.','Arms folded and leaning forward a little, one eyebrow raised.'];
const JOBS=pose.map((p,i)=>({key:'keeper:'+(i+1),take:i+1,seed:4101+i,prompt:`${who} ${p} ${how}`}));
const get=async p=>{const r=await fetch(API+p,{headers:H}),t=await r.text();if(!r.ok)throw Error(p+' '+r.status+' '+t.slice(0,300));return JSON.parse(t)};
const bal=async()=>{const b=await get('/balance');return{gens:b.subscription.generations,usd:b.credits.usd}};
const man=existsSync(MAN)?JSON.parse(readFileSync(MAN)):{takes:[]},spent=man.takes.reduce((a,t)=>a+(t.gens||0),0),jobs=JOBS.filter(j=>!man.takes.some(t=>t.key===j.key&&t.gens)),est=jobs.length*EST,before=await bal();
console.log('balance',before.gens,'usd',before.usd,'spent',spent,'planned',est);
if(before.usd!==25)throw Error('STOP bought credit '+before.usd);if(spent+est>CAP)throw Error('STOP cap');if(before.gens<est)throw Error('STOP plan short');if(process.env.DRY)process.exit();
man.balance_before??=before;mkdirSync(join(D,'takes'),{recursive:true});
const save=()=>{man.takes.sort((a,b)=>a.take-b.take);man.gens_total=man.takes.reduce((a,t)=>a+(t.gens||0),0);writeFileSync(MAN,JSON.stringify(man,null,1)+'\n')};
/* a take is written down as spent the moment it is ordered, so a stopped run can never order it twice */
const one=async j=>{const rec={...j,file:`takes/keeper-0${j.take}.png`,endpoint:'create-image-pro-flash',size:[96,96],palette};
 const r=await fetch(API+'/create-image-pro-flash',{method:'POST',headers:H,body:JSON.stringify({description:j.prompt,no_background:true,seed:j.seed,image_size:{width:96,height:96},target_palette:{colors:palette,name:'Hearthrise'}})}),t=await r.text();
 if(!r.ok){console.log(j.key,'refused',r.status,t.slice(0,300));return}
 const a=JSON.parse(t);rec.job_id=a.background_job_id||a.job_id||a.id;rec.status='pending';rec.gens=EST;man.takes=man.takes.filter(x=>x.key!==j.key).concat(rec);save();
 for(const t0=Date.now();Date.now()-t0<400000;){await new Promise(s=>setTimeout(s,3000));const q=await get('/background-jobs/'+rec.job_id);
  if(q.status==='completed'){const L=q.last_response,im=(L.images||[L.image])[0],b=im?.base64?Buffer.from(im.base64.replace(/^data:.*?,/,''),'base64'):Buffer.from(await(await fetch(L.image_url)).arrayBuffer());writeFileSync(join(D,rec.file),b);const u=q.usage||L.usage||L.billing;rec.status='completed';rec.gens=u?.generations??EST;save();return}
  if(q.status==='failed'){rec.status='failed';rec.gens=0;rec.error=JSON.stringify(q.last_response).slice(0,300);save();return}}};
await Promise.all(jobs.map(async(j,i)=>{await new Promise(s=>setTimeout(s,i*2100));try{await one(j)}catch(e){console.log(j.key,'error',String(e))}}));
const after=await bal();man.balance_after=after;save();for(const t of man.takes)console.log(t.key,t.status,t.gens,t.error||'');console.log('used',before.gens-after.gens,'left',after.gens,'usd',after.usd);if(after.usd!==25)console.log('!!! CREDIT MOVED');
