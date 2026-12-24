import {writeFileSync} from 'fs';
const R='/tmp/w/m40/';const {DANGER_GROUNDS:D}=await import(R+'src/data/danger.js');const G=await import(R+'src/data/hunt-grounds.js');const {SIGNATURES:S,SIGNATURE_DROPS:DR}=await import(R+'src/data/signatures.js');const {ITEMS}=await import(R+'src/data/items.js');
const PT=[['tank','hammer','bow','healer'],['tank','axes','mage','healer'],['tank','sword','crossbow','healer']];
const LAD=['mosslight_glade','bellstone_cut','hasks_ford','the_slake','muster_barrows','pyre_field','krells_hold','lime_kilns','cobalt_delvings'];
const lv=(g)=>D[g].refLevel;const J=[];let s=5001;
const chest={bronze:'mosslight_glade',gold:'the_tanyards',platinum:'cobalt_delvings'};
const WT={sword:[[2],['sword','tank']],hammer:[[0]],axe:[[1]]};
for(const [id,x] of Object.entries(S)){const d=DR[id];let home=d?(d.ground||chest[d.chest]):(D[x.best.ground]&&G.OPEN_GROUNDS[x.best.ground]?x.best.ground:'krells_hold');
 if(home==='krells_hold_hall')home='krells_hold';
 const L=lv(home);const more=LAD.filter(g=>g!==home&&lv(g)>=L).slice(0,2);while(more.length<2){const o=LAD.filter(g=>g!==home&&!more.includes(g)).sort((a,b)=>Math.abs(lv(a)-L)-Math.abs(lv(b)-L))[0];more.push(o);}
 let ps=[0,1,2];if(x.slot==='weapon')ps=x.weapon==='sword'?[2]:x.weapon==='hammer'?[0]:x.weapon==='axe'?[1]:x.weapon==='ranged'?[0,2]:x.weapon==='magic'?[1]:[0,1,2];
 for(const bar of ['def','full'])for(const p of ps)for(const g of [home,...more])for(const risk of ['steady','bold']){if(risk==='bold'&&g!==home)continue;
  const sig=id==='convoy_bell'||id==='lead_rein'?PT[p].map(t=>t==='healer'?'convoy_bell':'lead_rein'):id;
  J.push({k:`B|${id}|${bar}|${risk}|${p}|${g}`,sid:id,home:g===home,g,seats:PT[p],bar,risk,seed:s++,h:0.6,sig,from:D[g].refStep+(risk==='bold'?80:0)});}}
writeFileSync('./jobsB.json',JSON.stringify(J));console.log(J.length);
