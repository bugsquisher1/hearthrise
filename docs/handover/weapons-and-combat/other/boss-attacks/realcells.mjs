import {writeFileSync} from 'node:fs';
const T={base:'/home/user/basewt',def:'/home/user/bossmerge',prep:'/home/user/bossmerge'};
const is=(m)=>[{metric:m,op:'eq',value:true}];
const prep={tank:[['stand_fast','challenge','power_strike'],{stand_fast:is('target_winding_up')}],
 healer:[['clear_spring','greater_mend','green_sickness'],{clear_spring:is('party_poisoned')}],
 bow:[['hunters_mark','precision_shot','raking_shot','flame_volley'],{hunters_mark:is('enemy_hiding')}],
 hammer:[['crack_plate','turning_cut'],{}], axes:[['rend','turning_cut'],{}],
 mage:[['fireball','frost_lance','arcane_barrier','hoarfrost'],{}]};
const out=[];
const P={ham:['tank','healer','bow','hammer'],mag:['tank','healer','bow','mage'],axe:['tank','healer','axes','mage']};
for(const [p,seats] of Object.entries(P)) for(const risk of ['careful','steady','bold']) for(const arm of ['none','def','prep']){
 const c={key:`sw-${p}-${risk}-${arm}`,tree:T[arm==='none'?'base':arm],g:'millrace_sewer',L:10,seats,bar:'untouched',risk,warm:0.5,h:1.5};
 if(arm==='prep'){c.bar='untouched';c.barOf={};c.cond={};seats.forEach((s,i)=>{c.barOf[i]=prep[s][0];c.cond[i]=prep[s][1];});}
 out.push(c);}
writeFileSync('real1.json',JSON.stringify(out));console.log(out.length);
