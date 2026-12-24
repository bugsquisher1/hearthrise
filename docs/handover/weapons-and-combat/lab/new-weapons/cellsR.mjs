import {writeFileSync} from 'fs';
const G=[['meadowbrook_thicket',8],['wickstead',13],['mosslight_glade',23],['coppercap_warrens',41],['muster_barrows',60],['pyre_field',80],['the_tanyards',100]];
const c=[];const P=(x)=>['tank',x,'bow','healer'];
for(const [g,L] of G){
 for(const x of ['hammer','sword','axes']){const b={g,L,seats:P(x),bar:'full',rune:'best',h:1.5};
  c.push({id:`${g}/${x}|base`,...b},{id:`${g}/${x}|new`,...b,fresh:[1]});
  if(x==='hammer')c.push({id:`${g}/${x}|new2`,...b,fresh:[1],fam:{1:'hammer2'}});
  c.push({id:`${g}/${x}|all`,...b,fresh:true});}
 const b={g,L,seats:['tank','bow','mage','healer'],bar:'full',rune:'best',h:1.5};
 c.push({id:`${g}/mage|base`,...b},{id:`${g}/mage|all`,...b,fresh:true},{id:`${g}/mage|tank`,...b,fresh:[0]},{id:`${g}/mage|bow`,...b,fresh:[1]});}
writeFileSync('R.json',JSON.stringify(c));console.log(c.length);
