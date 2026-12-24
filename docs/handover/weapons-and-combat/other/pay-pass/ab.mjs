import {imp} from '/tmp/lab/lib.mjs';const m=await imp('src/data/abilities.js');const {ROLE_RULES}=await imp('src/data/rule-subjects.js');
console.log(Object.keys(m).join());for(const [i,a] of Object.entries(m.ABILITIES))console.log(i,'|',a.skill||a.discipline||a.weapon||'','| lv',a.reqLv??a.level??a.lv,'| cd',a.cooldownMs??a.cd,'| grp',a.group||a.cdGroup||'','| mana',a.mana,'|',a.rune||'','|',a.kind||a.effect?.kind||'','|',JSON.stringify(a).slice(0,130));
for(const [r,x] of Object.entries(ROLE_RULES))console.log(r,x.map(y=>y.action.id).join(' > '));
