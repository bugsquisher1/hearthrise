import {writeFileSync} from 'fs';
const R='/tmp/w/m40/';const {DANGER_GROUNDS:D}=await import(R+'src/data/danger.js');const G=await import(R+'src/data/hunt-grounds.js');
const PT=[['tank','hammer','bow','healer'],['tank','axes','mage','healer'],['tank','sword','crossbow','healer']];
const IM=[['fire_edge','life_leech','fire_ward'],['brute_edge','mana_leech','brute_ward'],['swarm_edge','small_life_leech','fire_ward'],['small_brute_edge','small_mana_leech','brute_ward']];
const J=[];let s=1;
for(const b of [0,1,2,3])for(const bar of ['def','full'])for(const risk of ['steady','bold'])for(let p=0;p<3;p++)for(const g of Object.keys(G.OPEN_GROUNDS)){
 J.push({k:`A${b}|${bar}|${risk}|${p}|${g}`,g,seats:PT[p],bar,risk,seed:s++,h:0.75,build:b,imb:IM[(b+p)%4],from:D[g].refStep+(risk==='bold'?80:0)});}
writeFileSync('./jobsA.json',JSON.stringify(J));console.log(J.length);
