import {writeFileSync} from 'fs';
const G=[['mosslight_glade',23],['muster_barrows',60],['pyre_field',80]];
const F={tank:'tank',hammer:'hammer_f',bow:'bow_f',mage:'mage',healer:'healer_f',banner:'banner_f',grimoire:'grimoire_f',javelin:'javelin_f',crossbow:'xbow_f'};
const mk=(tag,seats)=>G.map(([g,L])=>({id:`${g}|${tag}`,g,L,seats,bar:'full',rune:'best',tal:'none',h:5,fresh:true,risk:'bold',fam:Object.fromEntries(seats.map((s,i)=>[i,F[s]]))}));
writeFileSync('De.json',JSON.stringify(mk('Ember',['tank','banner','mage','healer']).concat(mk('noBanner',['tank','bow','mage','healer']))));
writeFileSync('Di.json',JSON.stringify(mk('Iron',['tank','banner','mage','healer'])));
