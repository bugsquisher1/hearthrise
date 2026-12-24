import {writeFileSync} from 'fs';
const G=[['mosslight_glade',23],['muster_barrows',60],['pyre_field',80],['coppercap_warrens',41]];
const F={tank:'tank',hammer:'hammer_f',bow:'bow_f',mage:'mage',healer:'healer_f',banner:'banner_f',grimoire:'grimoire_f',javelin:'javelin_f',crossbow:'xbow_f'};
const P={R0:['tank','hammer','bow','healer'],R1:['tank','bow','mage','healer'],J2:['javelin','hammer','bow','healer'],X2:['crossbow','hammer','bow','healer'],T0:['bow','hammer','bow','healer'],B2:['tank','banner','mage','healer'],G2:['tank','mage','grimoire','healer']};
const c=[];
for(const [v,seats] of Object.entries(P))for(const [g,L] of G)for(const risk of v==='T0'?['steady','bold']:['bold'])
 c.push({id:`${g}|${v}${risk==='bold'?'b':''}`,g,L,seats,bar:'full',rune:'best',tal:'none',h:2,fresh:true,risk,fam:Object.fromEntries(seats.map((s,i)=>[i,F[s]])),...(v==='X2'?{sh:[0]}:{})});
writeFileSync('N2.json',JSON.stringify(c));console.log(c.length);
