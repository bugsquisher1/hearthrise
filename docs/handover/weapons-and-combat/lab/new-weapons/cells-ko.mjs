import {writeFileSync,readFileSync} from 'fs';
const G=[['wickstead',14],['mosslight_glade',23],['coppercap_warrens',41],['muster_barrows',60],['pyre_field',80],['the_tanyards',100]];
const held={};for(const l of readFileSync('base.jsonl','utf8').trim().split('\n')){const r=JSON.parse(l);(held[r.id]??=[]).push(r.held);}
const H=id=>{const a=held[id];return Math.max(0,Math.round(a.reduce((s,x)=>s+x,0)/a.length)-8);};
const SE={mage:['mage','tank','healer','bow'],hammer:['hammer','tank','healer','bow'],sword:['sword','tank','healer','bow'],axes:['axes','tank','healer','bow']};
const T=['challenge','frost_slam','shelter','flame_strike','power_strike'],HE=['greater_mend','spring_tide','circle_of_renewal','protective_ward','green_sickness'],B=['hunters_mark','flame_volley','raking_shot','precision_shot'];
const own={mage:['fireball','hoarfrost','frost_lance','arcane_barrier'],hammer:['stagger','power_strike','turning_cut'],sword:['parry','flame_strike','power_strike','turning_cut'],axes:['gash','rend','turning_cut']};
const ko=[],ad=[];
for(const [g,L] of G)for(const p in SE){const from=H(`${g}|${p}|full`),fd=H(`${g}|${p}|defbest`);
  const k=(tag,drop)=>ko.push({id:`${g}|${p}|${tag}`,g,L,seats:SE[p],bar:'full',h:2,from,...(drop?{drop}:{})});
  k('full');own[p].forEach(a=>k('-'+a+'@0',{0:[a]}));
  if(p==='mage'||p==='hammer'){T.forEach(a=>k('-'+a+'@1',{1:[a]}));HE.forEach(a=>k('-'+a+'@2',{2:[a]}));B.forEach(a=>k('-'+a+'@3',{3:[a]}));k('-mend@all',{0:['mend'],1:['mend'],2:['mend'],3:['mend']});}
  const a=(tag,add)=>ad.push({id:`${g}|${p}|${tag}`,g,L,seats:SE[p],bar:'def',rune:'best',h:2,from:fd,...(add?{add}:{})});
  a('def');({hammer:['stagger'],sword:['parry','flame_strike'],axes:['gash'],mage:[]})[p].forEach(x=>a('+'+x+'@0',{0:[x]}));
  if(p==='mage'||p==='hammer'){['frost_slam','shelter','flame_strike'].forEach(x=>a('+'+x+'@1',{1:[x]}));a('+protective_ward@2',{2:['protective_ward']});}
}
writeFileSync('ko.json',JSON.stringify(ko));writeFileSync('add.json',JSON.stringify(ad));console.log(ko.length,ad.length);
