import {writeFileSync} from 'fs';
const G=[['wickstead',13],['mosslight_glade',23],['coppercap_warrens',41],['hasks_ford',46],['muster_barrows',60],['pyre_field',80],['the_tanyards',100],['wyvern_roost',140]];
const c=[];for(const [g,L] of G)for(const [k,s] of Object.entries({arr520:{raking_shot:'l_arr520'},arr430:{raking_shot:'l_arr430'}}))c.push({id:`${g}|${k}`,g,L,seats:['tank','bow','mage','healer'],bar:'full',rune:'best',h:1.5,swap:{1:s}});
writeFileSync('Bow2.json',JSON.stringify(c));
