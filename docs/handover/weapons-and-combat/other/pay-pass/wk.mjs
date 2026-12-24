import {imp,DANGER_GROUNDS as D} from './lib.mjs';const {MONSTERS:M}=await imp('src/data/monsters.js'),{HUNT_INDEX}=await imp('src/data/hunts.js'),A=await imp('src/data/abilities.js');
const {HUNT_GROUNDS:G}=await imp('src/data/hunt-grounds.js');
for(const g of Object.keys(D)){const h=HUNT_INDEX[g]||{};const s=(h.spawns||[]).map(x=>x.monster);console.log(g,[...new Set(s)].map(k=>{const m=M[k]||{};return k+'{'+Object.entries(m).filter(([f])=>/weak|resist|element|affin|armou?r|bane/i.test(f)).map(([f,v])=>f+':'+JSON.stringify(v)).join(' ')+'}'}).join(' '));}
