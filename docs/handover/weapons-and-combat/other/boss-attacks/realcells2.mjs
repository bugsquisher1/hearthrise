import {writeFileSync} from 'node:fs';
const T={none:'/home/user/basewt',def:'/home/user/bosslab',prep:'/home/user/bosslab'};
const is=(m)=>[{metric:m,op:'eq',value:true}];
const prep={tank:[['challenge','power_strike'],{}],
 healer:[['clear_spring','greater_mend','green_sickness'],{clear_spring:is('party_poisoned')}],
 bow:[['hunters_mark','precision_shot','raking_shot','flame_volley'],{hunters_mark:is('enemy_hiding')}],
 xbow:[['siege_bolt','precision_shot','flame_volley','firepot','raking_shot','skewer'],{siege_bolt:[{metric:'enemy_casting',op:'gte',value:1,subject:'any'}]}],
 sword:[['parry','lunge','cross_cut','turning_cut'],{parry:is('target_winding_up')}],
 hammer:[['crack_plate','turning_cut'],{}], mage:[['fireball','frost_lance','arcane_barrier','hoarfrost'],{}]};
const out=[];
const add=(key,arm,g,L,seats,risk,o={})=>{const c={key:`${key}-${risk}-${arm}`,tree:T[arm],g,L,seats,bar:'untouched',risk,warm:0.5,h:1.5,...o};
 if(arm==='prep'){c.barOf={};c.cond={};seats.forEach((s,i)=>{c.barOf[i]=prep[s][0];c.cond[i]=prep[s][1];});}out.push(c);};
for(const arm of ['none','def','prep']) for(const risk of ['steady','bold']){
 add('cc-xham',arm,'coppercap_warrens',40,['tank','healer','xbow','hammer'],risk);
 add('hk-swo',arm,'muster_barrows',63,['tank','healer','bow','sword'],risk);}
for(const arm of ['none','def']) for(const risk of ['careful','steady']){
 add('cc-nocounter',arm,'coppercap_warrens',40,['tank','healer','bow','mage'],risk);
 add('cc-plain',arm,'coppercap_warrens',40,['tank','healer','bow','mage'],risk,{gear:'low'});}
writeFileSync('real2.json',JSON.stringify(out));console.log(out.length);
