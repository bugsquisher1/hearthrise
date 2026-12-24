import {writeFileSync} from 'fs';
const G=[['wickstead',13],['mosslight_glade',23],['coppercap_warrens',41],['hasks_ford',46],['muster_barrows',60],['pyre_field',80],['the_tanyards',100],['wyvern_roost',140]];
const V={base:{},barb:{precision_shot:'l_barb'},final:{precision_shot:'l_final'},arrows:{raking_shot:'l_arrows'},pin:{raking_shot:'l_pin'},rime:{flame_volley:'l_frostv'}};
const c=[];for(const [g,L] of G)for(const [k,s] of Object.entries(V))c.push({id:`${g}|${k}`,g,L,seats:['tank','bow','mage','healer'],bar:'full',rune:'best',h:1.5,swap:{1:s}});
writeFileSync('Bow.json',JSON.stringify(c));
const S=c.filter(x=>x.id==='muster_barrows|allfire');
