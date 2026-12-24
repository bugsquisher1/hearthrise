import { loadPlay } from '/home/user/wt-m/tests/hunt-core/fixtures/play-ground.mjs';
import { sourceQuery } from '/home/user/wt-m/tools/lib/version-stamp.mjs';
const R='/home/user/wt-m/',V=sourceQuery(R.slice(0,-1)),imp=p=>import(R+p+V);
const P=await loadPlay(R.slice(0,-1)); const {DANGER_GROUNDS}=await imp('src/data/danger.js'),{HUNT_INDEX,OPEN_HUNTS}=await imp('src/data/hunts.js'),T=await imp('src/core/talents.js'),HR=await imp('src/data/hunt-roles.js'),U=await imp('src/core/upgrade-pick.js');
const C=await imp('src/data/item-cuts.js').catch(()=>null);
const {ITEMS,MONSTERS}=P;
if(process.argv[2]==='list'){console.log((OPEN_HUNTS||[]).map(h=>(h.id||h)+' '+JSON.stringify((HUNT_INDEX[h.id||h]||{}).levels||(HUNT_INDEX[h.id||h]||{}).range||'')).join('\n'),C&&Object.keys(C),Object.keys(HUNT_INDEX.bellstone_cut).join());process.exit(0);}
const [,,G,L_,FREE,ON,SEEDS='1',HOURS='12',WITHOWN='0']=process.argv,L=+L_,free=+FREE,on=ON==='1',H=+HOURS;
const roles=['tank','ranger','mage','healer'],d=DANGER_GROUNDS[G];
const share=await import('/tmp/share.mjs');
const h=HUNT_INDEX[G],rows={};
for(const s of h.spawns)for(const dr of MONSTERS[s.monster].drops||[])if(ITEMS[dr.id]&&ITEMS[dr.id].slot)for(const [id] of share.landShares(dr.id)){const u=P.vendorPriceOf(ITEMS,id);if(u>0)rows[id]={unit:u,found:0};}
const allDrops=new Set(h.spawns.flatMap(s=>(MONSTERS[s.monster].drops||[]).flatMap(x=>[x.id,...(ITEMS[x.id]?share.landShares(x.id).map(y=>y[0]):[])])));
const junk=Object.keys(ITEMS).filter(i=>!allDrops.has(i)&&!/arrow|bolt|cooked|salted|juice|bread|potion/.test(i)).slice(0,99-free);
const disc=eq=>HR.disciplineOf(HR.wornRoleKey(eq,ITEMS));
for(const seed of SEEDS.split(',').map(Number)){
 const st={},t0=performance.now(); let W=0;
 const eqOf=(r,s,lv)=>{const e={...P.kitFor(lv,r,true)};if(process.env.FINE)for(const k in e)if(ITEMS[e[k]+'_fine'])e[k]+='_fine';return e;};
 const lad={tank:'plate',ranger:'leather',mage:'cloth',healer:'cloth'};
 const party=roles.map((r,i)=>{const e={...eqOf(r,i,L)};for(const s of ['helmet','body','pants','boots','gloves','belt'])if(!e[s])e[s]=share.GEAR_LADDERS.find(x=>x.key===lad[r]+':'+s).ids.filter(id=>(ITEMS[id].reqLv||0)<=L).pop()+(process.env.FINE&&1?'_fine':'');return{equipment:e};});
 if(process.env.DBG){console.log(JSON.stringify(eqOf('mage',2,L)),JSON.stringify(party[2].equipment));const b=U.saleFor(rows,party);console.log('drops',allDrops.size,'gear',Object.keys(rows).length,'may sell',Object.keys(b).length,'side',Object.values(b).filter(x=>x.side).length,'keep',Object.keys(rows).filter(k=>!b[k]).join());process.exit();}
 const base=on?U.saleFor(rows,party):null;
 const res=P.run(G,L,roles,{spanMs:H*3600000,fullSet:true,holdLevel:true,xpFrac:true,dropEnded:true,personalLoot:true,windowMs:300000,gold:5000000,secret:String(-4611686018427387904n+BigInt(seed)*7919n),
  plan:{risk:'steady',danger:Math.max(0,(d.refStep||0)-20)},equipment:eqOf,roads:(r,i)=>T.spendSuggested(null,disc(eqOf(r,i,L)),'party',L),
  buffs:(m)=>{m.bagCap=100;m.inventory=Object.fromEntries(junk.map(i=>[i,1]));if(on)m.huntSession.sale=JSON.parse(JSON.stringify(base));st[m.key]={h:H,xp:0,sold:0,n:0,end:null};return null;},
  onWindow(o,members){W++;for(const p of o.members){const m=members.find(x=>x.key===p.key),s=st[p.key],hu=p.hunt;s.xp+=p.delta.level_xp||0;s.gold=(s.gold||0)+(p.delta.gold||0);
    const inv={...m.inventory};for(const [k,n] of Object.entries(p.delta.items||{}))inv[k]=(inv[k]||0)+n;
    for(const src of [hu.sold||{},hu.cover||{}])for(const [k,n] of Object.entries(src)){inv[k]=(inv[k]||0)-n;if(!(inv[k]>0))delete inv[k];if(src===hu.sold){s.sold+=n;s.n++;s.g=(s.g||0)+n*rows[k].unit;}}
    m.inventory=inv;if(on)for(const k in m.huntSession.sale){m.huntSession.sale[k].found+=(p.delta.items||{})[k]||0;m.huntSession.sale[k].found-=((hu.sold||{})[k]||0)+((hu.cover||{})[k]||0);}
    if(hu.ended&&!s.end){s.end=hu.ended.reason;s.h=Math.max(0,(Date.parse(hu.ended.at)-(globalThis.T0||(globalThis.T0=null)))/3600000);s.at=hu.ended.at;s.w=W;s.h=W*300/3600;}}}
 });
 for(const k in st)console.log(JSON.stringify({fine:!!process.env.FINE,G,L,free,on,seed,k,h:+st[k].h.toFixed(2),end:st[k].end,xp:st[k].xp,gold:st[k].gold,sold:st[k].sold,sg:st[k].g||0,saleKinds:base?Object.keys(base).length:0,rows:Object.keys(rows).length,ms:Math.round(performance.now()-t0)}));
}
process.exit(0);
