import {writeFileSync} from 'fs';
const G=[['wickstead',12],['mosslight_glade',22],['coppercap_warrens',41],['muster_barrows',60],['pyre_field',80]];
const D={tank:['challenge','power_strike'],sword:['lunge','cross_cut'],mage:['fireball','frost_lance','arcane_barrier','hoarfrost'],bow:['hunters_mark','precision_shot','raking_shot','flame_volley'],healer:['greater_mend','circle_of_renewal','green_sickness','spring_tide']};
const C={tank:'stand_fast',sword:'parry',healer:'clear_spring'};
const V={base:[],SF:['tank'],PA:['sword'],CS:['healer'],ALL:['tank','sword','healer']};
const c=[];for(const [p,seats] of [['m',['tank','sword','mage','healer']],['b',['tank','sword','bow','healer']]])for(const [v,add] of Object.entries(V))for(const [g,L] of G)
 c.push({id:`${g}|${p}_${v}`,g,L,seats,bar:'def',rune:'plain',tal:'none',h:2,fresh:true,order:Object.fromEntries(seats.map((s,i)=>[i,add.includes(s)?[...D[s],C[s]]:D[s]]))});
writeFileSync('C1.json',JSON.stringify(c));console.log(c.length);
