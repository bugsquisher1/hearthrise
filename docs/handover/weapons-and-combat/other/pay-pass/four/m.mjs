const R=process.argv[2], tag=process.argv[3], only=process.argv[4]&&process.argv[4].split(',');
const fs=await import('fs');
const {versionQuery}=await import(R+'/tools/lib/version-stamp.mjs').catch(()=>({}));
const T=await import(R+'/tests/level-curve.mjs');
const {DANGER_GROUNDS,GEAR_STEPS}=await import(R+'/src/data/danger.js');
const {insideOneTier}=await import(R+'/src/core/bands.js');
const V=await import(R+'/tools/balance-program/redesign/held-four.mjs');
let cs=T.cellsOf(Object.keys(DANGER_GROUNDS));if(only)cs=cs.filter(c=>only.includes(c.ground+':'+c.L));
const cells=cs.map(({ground:g,L})=>({id:g+':'+L,ground:g,L,styles:['hammer','bow','mage','healer'],risk:'steady',hours:2,seeds:3,holdLevel:true,...(insideOneTier(g)?{maxIl:DANGER_GROUNDS[g].gearLevel+GEAR_STEPS.tierSteps-1}:{})}));
for(let i=0;i<cells.length;i+=8){const b=cells.slice(i,i+8);const r=await V.playCells(R,b,{workers:4});for(const c of b){const t=await V.tableRate(R,c.L);fs.appendFileSync('/tmp/lcv/'+tag+'.jsonl',JSON.stringify({id:c.id,ratio:+(r[c.id].xpHeadH/t).toFixed(3),s:r[c.id].xpHeadHSeeds.map(x=>+(x/t).toFixed(3)),d:r[c.id].deaths,held:r[c.id].heldSeeds})+'\n')}}
process.exit(0)
