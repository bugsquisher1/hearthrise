import {writeFileSync} from 'fs';
const G=[['mosslight_glade',23],['muster_barrows',60],['pyre_field',80],['coppercap_warrens',41]];
const F={tank:'tank',hammer:'hammer_f',bow:'bow_f',mage:'mage',healer:'healer_f',banner:'banner_f',grimoire:'grimoire_f',javelin:'javelin_f',crossbow:'xbow_f'};
const mk=(tag,seats,over,risks)=>{const c=[];for(const [g,L] of G)for(const risk of risks)c.push({id:`${g}|${tag}${risk==='bold'?'b':''}`,g,L,seats,bar:'full',rune:'best',tal:'none',h:risk==='bold'?2:1,fresh:true,risk,fam:{...Object.fromEntries(seats.map((s,i)=>[i,F[s]])),...over}});return c;};
const B=['tank','banner','mage','healer'],J=['javelin','hammer','bow','healer'];
writeFileSync('N4e.json',JSON.stringify(mk('B2',B,{},['steady']).concat(mk('J2h',J,{0:'javelin_h'},['steady','bold']))));
writeFileSync('N4i.json',JSON.stringify(mk('B2i',B,{},['steady','bold'])));
writeFileSync('N4h.json',JSON.stringify(mk('B2h',B,{},['steady','bold'])));
