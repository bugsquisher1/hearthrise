import {writeFileSync,readFileSync} from 'fs';const B=JSON.parse(readFileSync('jobsB.json','utf8'));const seen=new Set(),out=[];let s=8001;
for(const j of B){if(j.bar!=='def'||j.risk!=='steady'||!j.home)continue;const p=j.k.split('|')[4],key=j.sid;if(seen.has(key))continue;seen.add(key);
 for(const [place,g,L,floor,h,kg] of [['hall','krells_hold_hall',98,0,0.3,'pyre_field'],['tower','the_burning_tower',60,51,0.4,'hasks_ford'],['catacomb','unmarked_bone_wing',170,0,0.3,'gallowgate']])
  out.push({k:`HS|${j.sid}|${place}|${p}`,sid:j.sid,place,g,L,...(floor?{floor}:{}),kitGround:kg,seats:j.seats,bar:'def',risk:place,seed:s++,h,sig:j.sig});}
writeFileSync('jobsHS.json',JSON.stringify(out));console.log(out.length);
