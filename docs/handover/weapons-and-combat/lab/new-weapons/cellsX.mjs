import {writeFileSync} from 'fs';
const G=[['wickstead',13,'iron_arrows'],['mosslight_glade',23,'iron_arrows'],['coppercap_warrens',41,'mithril_arrows'],['hasks_ford',46,'mithril_arrows'],['muster_barrows',60,'mithril_arrows'],['the_tanyards',100,'emberhead_arrows'],['wyvern_roost',140,'emberhead_arrows']];
const c=[];
for(const [g,L,a] of G)for(const [n,w] of [['mage','mage'],['hammer','hammer']]){
 const S=(x)=>n==='mage'?['tank',x,'mage','healer']:['tank','hammer',x,'healer'];const i=n==='mage'?1:2;
 const b={g,L,bar:'full',rune:'best',h:1.5};const W={[i]:{ammo:a}};
 c.push({id:`${g}/${n}|base`,...b,seats:S('bow')},{id:`${g}/${n}|xbowtoday`,...b,seats:S('crossbow'),wear:W},{id:`${g}/${n}|xbowfree`,...b,seats:S('crossbow')},{id:`${g}/${n}|xbownew`,...b,seats:S('crossbow'),wear:W,fresh:[i],fam:{[i]:'xbow'}});}
writeFileSync('X.json',JSON.stringify(c));console.log(c.length);
