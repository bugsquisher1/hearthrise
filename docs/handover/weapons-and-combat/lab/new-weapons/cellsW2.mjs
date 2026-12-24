import {writeFileSync} from 'fs';
export const G=[['wickstead',13],['mosslight_glade',23],['coppercap_warrens',41],['hasks_ford',46],['muster_barrows',60],['pyre_field',80],['the_tanyards',100],['wyvern_roost',140]];
const V={base:{},wide:{fireball:'l_wide'},plain:{fireball:'l_plain'},dart:{frost_lance:'l_dart'},lone:{frost_lance:'l_lone'},finish:{frost_lance:'l_finish'},coals:{hoarfrost:'l_coals'},hush:{hoarfrost:'l_hush'},
 allfire:{frost_lance:'l_dart',hoarfrost:'l_coals'},allice:{fireball:'l_wide'}};delete V.allice;
const c=[];for(const [g,L] of G)for(const [k,s] of Object.entries(V))c.push({id:`${g}|${k}`,g,L,seats:['tank','bow','mage','healer'],bar:'full',rune:'best',h:1.5,swap:{2:s}});
writeFileSync('W2.json',JSON.stringify(c));console.log(c.length);
