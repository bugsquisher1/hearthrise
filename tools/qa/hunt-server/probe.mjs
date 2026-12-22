import { SCENARIOS, party, accrueHunt, liveWindow } from './kit.mjs';
import { createHash } from 'node:crypto';
const h=(x)=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,12);
const names=process.argv.slice(2).length?process.argv.slice(2):Object.keys(SCENARIOS);
for (const n of names) { try {
  const go=(f,span=900000)=>{const st={world:null};const p=party(n,{spanMs:span});const hs=[];let ms=0,kills=0,mob=0,dmg=0,w=0,casts=0,sw=0;while(p.inp){const t=performance.now();const o=f(p.inp,st);ms+=performance.now()-t;w++;
    if(o.accrued){hs.push(h({w:o.world,s:o.settledTo,m:o.members.map(m=>({d:m.delta,h:m.hunt,a:m.analyzer}))}));kills+=o.events.filter(e=>e.type==='kill').length;dmg+=o.events.filter(e=>e.type==='dmg').length;casts+=o.events.filter(e=>e.type==='cast').length;sw+=o.worldSwingTo-o.worldSwingFrom;} p.give(o);}return{hs,ms,kills,dmg,casts,w,sw,r:p.result}};
  const a=go(accrueHunt);
  const b=go((i,s)=>liveWindow(i,s,2000));
  const same=a.hs.filter((x,i)=>x===b.hs[i]).length;
  console.log(n.padEnd(22),'batch90',(a.ms/a.w).toFixed(1)+'ms','live2s',(b.ms/b.w).toFixed(1)+'ms','kills/90s',(a.kills/a.w).toFixed(1),'hits',(a.dmg/a.w).toFixed(0),'casts',(a.casts/a.w).toFixed(0),'swings',a.sw,'same',same+'/'+a.hs.length,'deaths',a.r.falls,'ended',(a.r.ended||[]).slice(0,2).join('; '));
 } catch(e){console.log(n,'ERR',e.stack.split('\n').slice(0,4).join(' | '))} }
