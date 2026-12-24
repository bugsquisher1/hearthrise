const j=JSON.parse(process.argv[2]);process.env.LAB=JSON.stringify(j.lab||{});const R=j.tree;
const T=await import(R+'/tools/balance-sim/tower-curve.mjs'),{loadCellRunner}=await import(R+'/tools/balance-sim/cell.mjs');const runner=await loadCellRunner(R);
const V=(await import(R+'/tools/lib/version-stamp.mjs')).sourceQuery(R);const I=await import(R+'/src/data/imbue-rules.js'+V).catch(()=>({}));
const band=(id)=>(I.imbueBandOf?I.imbueBandOf(id):40);const ids=j.L<40?['small_brute_edge','brute_ward','small_life_leech']:['brute_edge','fire_ward','life_leech'];
const extra={};if(j.im)extra.wornImbues=()=>ids.map(id=>({id,band:band(id),msLeft:1e10}));
if(j.cut)extra.kitMap=(sl,id,IT)=>IT[id+'_'+j.cut]?id+'_'+j.cut:id;
const c=await T.measure({runner,starts:[1],seeds:j.n,seedBase:j.b||0,minutes:90,party:j.p.split(','),level:j.L,extra});
(await import('fs')).appendFileSync('/tmp/lab4/tw.jsonl',JSON.stringify({...j,tops:c.map(x=>x.top),xp:c.map(x=>x.xpPerH||x.xp||0)})+'\n');
