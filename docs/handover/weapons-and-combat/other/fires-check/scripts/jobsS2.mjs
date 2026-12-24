// other lines for the health-line Signatures (rows <id>_v<line> in counter.patch)
import {writeFileSync} from 'fs';
const R=(process.env.TREE||'/tmp/w/m40')+'/';const {DANGER_GROUNDS:D}=await import(R+'src/data/danger.js');
const PT=[['tank','hammer','bow','healer'],['tank','axes','mage','healer'],['tank','sword','crossbow','healer']];
const V={cairn_belt:[[500,600,700],['muster_barrows','krells_hold'],'def'],ferry_pennies:[[600,700,800],['hasks_ford','muster_barrows'],'full'],bargemans_pole:[[600,650,700],['the_slake','muster_barrows'],'def'],lock_keepers_chain:[[600,650,700],['the_tanyards','muster_barrows'],'def'],the_cellar_key:[[500,600,700],['krells_hold'],'def']};
const J=[];let s=9001;for(const [id,[ls,gs,bar]] of Object.entries(V))for(const l of ls)for(const g of gs)for(const p of [0,1,2])for(const risk of ['steady','bold'])
 J.push({k:`S2|${id}_v${l}|${bar}|${risk}|${p}|${g}`,sid:id+'_v'+l,g,seats:PT[p],bar,risk,seed:s++,h:0.6,sig:id+'_v'+l,from:D[g].refStep+(risk==='bold'?80:0)});
writeFileSync('jobsS2.json',JSON.stringify(J));console.log(J.length);
