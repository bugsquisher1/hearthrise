import {imp} from '/tmp/lab/lib.mjs';const m=await imp('src/data/abilities.js');
for(const d of m.DISCIPLINE_IDS)console.log(d,Object.values(m.ABILITIES).filter(a=>a.active&&a.disciplines.includes(d)).map(a=>a.n+'('+a.lane+' '+(a.cdMs/1000)+'s lv'+Object.entries(a).filter(([k])=>/lv|level/i.test(k)).map(x=>JSON.stringify(x[1]))+')').join(', '));
console.log(Object.values(m.ABILITIES).filter(a=>!a.active).map(a=>a.id).join());console.log(JSON.stringify(m.ABILITY_LANES));
