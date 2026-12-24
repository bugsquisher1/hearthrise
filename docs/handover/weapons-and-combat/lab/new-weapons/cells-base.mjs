import {writeFileSync} from 'fs';
const G=[['meadowbrook_thicket',10],['wickstead',14],['mosslight_glade',23],['coppercap_warrens',41],['muster_barrows',60],['pyre_field',80],['the_tanyards',100]];
const SE={mage:['mage','tank','healer','bow'],hammer:['hammer','tank','healer','bow'],sword:['sword','tank','healer','bow'],axes:['axes','tank','healer','bow']};
const out=[];for(const [g,L] of G)for(const p in SE)for(const [b,x] of [['defplain',{bar:'def'}],['defbest',{bar:'def',rune:'best'}],['full',{bar:'full'}]])out.push({id:`${g}|${p}|${b}`,g,L,seats:SE[p],h:3,...x});
writeFileSync('base.json',JSON.stringify(out));console.log(out.length);
