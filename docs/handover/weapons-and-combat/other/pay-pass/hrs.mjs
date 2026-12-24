const V=(await import('/home/user/wt-rel/tools/lib/version-stamp.mjs')).sourceQuery('/home/user/wt-rel');const I=p=>import('/home/user/wt-rel/'+p+V);
const X=await I('src/core/xp.js');const fs=await import('fs');const g=(await import('child_process')).execSync("grep -rn 'export function hoursForLevel' /home/user/wt-rel/src | head -2").toString();const f=g.split(':')[0].replace('/home/user/wt-rel/','');const H=(await I(f)).hoursForLevel;
let c=0;const o=[];for(let L=1;L<=200;L++){if([5,10,20,30,40,50,60,80,100,120,140,170,200].includes(L))o.push(L+':'+c.toFixed(0));c+=H(L)}console.log(f,'cumulative hero-hours to Level',o.join(' '));
const {HUNTS}=await I('src/data/hunts.js'),{DANGER_GROUNDS:D}=await I('src/data/danger.js'),{OPEN_HUNTS}=await I('src/data/hunts.js');
const A=await I('src/core/action-rules.js');for(const L of [12,22,30,41,60,87,140])console.log(L,'death takes',(A.levelDeathLoss(X.charXpForLevel(L))/A.levelHourXp(L)).toFixed(1),'h of its Level');
console.log(Object.keys(D).map(g=>g+':'+D[g].entryLevel+'-'+D[g].topLevel).join(' '));console.log('open',[...(OPEN_HUNTS.map?OPEN_HUNTS.map(h=>h.id||h):Object.keys(OPEN_HUNTS))].join(' '));
