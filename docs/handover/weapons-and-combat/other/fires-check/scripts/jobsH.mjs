import {writeFileSync} from 'fs';
const P=[['tank','hammer','bow','healer'],['tank','axes','mage','healer'],['tank','sword','crossbow','healer']];
const out=[];
for(let b=0;b<4;b++)P.forEach((seats,p)=>{for(const bar of ['def','full']){
  for(const seed of [1,2,3])out.push({k:`H|hall|${bar}|b${b}|p${p}|s${seed}`,place:'hall',g:'krells_hold_hall',L:98,seats,bar,risk:'hall',seed:seed*10+b*4+p,h:0.3,build:b});
  for(const [L,floor,kg] of [[30,21,'bellstone_cut'],[60,51,'hasks_ford']])out.push({k:`H|tower|${bar}|b${b}|p${p}|L${L}`,place:'tower',g:'the_burning_tower',floor,L,kitGround:kg,seats,bar,risk:'tower',seed:b*4+p,h:0.5,build:b});
  for(const g of ['unmarked_flooded_wing','unmarked_bone_wing'])out.push({k:`H|wing|${bar}|b${b}|p${p}|${g}`,place:'catacomb',g,L:170,seats,bar,risk:'catacomb',seed:b*4+p,h:0.4,build:b});
}});
writeFileSync('jobsH.json',JSON.stringify(out));console.log(out.length);
