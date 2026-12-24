import {V} from './v5.mjs';import {kit} from './kit.mjs';import {session} from './sess.mjs';import {imp,ROLE_RULES} from './lib.mjs';import {appendFileSync} from 'fs';
const {TRAITS}=await imp('src/data/traits.js'),GS=await imp('src/data/gear-steps.js');
const [g,L,full,s]=process.argv[2].split(',');const [name,...mods]=full.split('+');const H=+process.env.H||4,W0=+process.env.W0||6;
const COMP={mage:['tank','ranger','mage','healer'],melee:['tank','melee_dps','ranger','healer'],mages2:['tank','mage','mage','healer'],melee2:['tank','melee_dps','melee_dps','healer'],rangers2:['tank','ranger','ranger','healer'],noheal:['tank','ranger','mage','melee_dps'],nohealmages:['tank','mage','mage','ranger'],notank:['melee_dps','ranger','mage','healer'],tanks2:['tank','tank','mage','healer'],heal2:['tank','mage','healer','healer']};
const rk=+L>=85?3:+L>=40?2:1,early=+L<40;
const C={weapon:'soft_scale',shield:'last_file',body:'first_rank',pants:'slack_water',boots:'ledge_footing',helmet:'full_wick',gloves:'slaked_lime',belt:'numbed'};
const traits=(r,i)=>['weapon','body','helmet','boots','gloves','pants'].map(k=>({id:C[k],rank:rk}));
const best={...(V['runes: best store tier']),kit:kit(0),extra:{...V[early?'imbued early':'imbued late'].extra},traits,};
let v={kit:kit(0)},roles=COMP.mage;
if(COMP[name])roles=COMP[name];
else if(name==='gear1down')v.kit=kit(1);
else if(name==='notalents')v.tal='none';
else if(name==='weak'){v.kit=kit(1);v.tal='none';}
else if(name==='runes')v={...v,...V['runes: best store tier']};
else if(name==='imbued')v={...v,extra:best.extra};
else if(name==='traits')v.traits=traits;
else if(name==='best')v=best;
else if(name.startsWith('il'))v.extra={temperSteps:{lab:{all:+name.slice(2)}}};
else if(name.startsWith('bil'))v={...best,extra:{...best.extra,temperSteps:{lab:{all:+name.slice(3)}}}};
else if(name.startsWith('mil')){roles=COMP.melee;v.extra={temperSteps:{lab:{all:+name.slice(3)}}};}
for(const m of mods)if(m.startsWith('x')){const [a,b]=({xhammer:['melee_dps'],xsword:['melee_dps','sword'],xaxe:['melee_dps','hatchets'],xbow:['ranger'],xcrossbow:['ranger','crossbow'],xmage:['mage']})[m];roles=['tank',a,a,'healer'];if(b)v.kit=kit(0,{[a]:b});}
if(mods.includes('bold'))v.risk='bold';if(mods.includes('melee'))roles=COMP.melee;if(mods.includes('imb'))v.extra={...v.extra,...best.extra};if(mods.includes('eat80'))Object.assign(v,V['eat at 80%']);if(mods.includes('def'))Object.assign(v,V['all defensive']);
const r=session(g,+L,roles,v,+s,H,process.env.MODE||'away');
const a=r.rows.slice(W0);const S=i=>a.reduce((x,y)=>x+y[i],0),k=1/(a.length/6)/4;
appendFileSync(process.env.OUT||'out/spread.jsonl',JSON.stringify({g,L:+L,name:full,s:+s,xp:S(0)*k,net:(S(0)-S(5))*k,gold:(S(1)-S(2))*k,kills:S(3)*k*4,falls:S(4),step:S(7)/a.length,bold:a.filter(x=>x[8]==='bold').length/a.length,top:r.rows.reduce((m,x)=>Math.max(m,x[7]||0),0)})+'\n');
