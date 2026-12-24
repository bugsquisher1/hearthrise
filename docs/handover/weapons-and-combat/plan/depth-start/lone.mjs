import {appendFileSync} from 'fs';
const j=JSON.parse(process.argv[2]);
const {session}=await import('./sess.mjs');const {VAR}=await import('./vars.mjs');
const PT={mage:['tank','ranger','mage','healer'],melee:['tank','melee_dps','ranger','healer']};
const [g,L]=j.c.split(':');
try{const b=VAR[j.name]({g,L:+L,j});const v={...b,risk:j.risk,lim:j.lim};
const r=session(g,+L,PT[j.p],v,j.s,j.h,j.mode);const a=r.rows,S=i=>a.reduce((x,y)=>x+y[i],0);
appendFileSync(process.env.OUT,JSON.stringify({...j,xp:S(0),lost:S(5),falls:S(4),first:a.findIndex(x=>x[4]),max:Math.max(...a.map(x=>x[7]||0)),n:a.length,mons:a.flatMap(x=>x[11]?x[11].map(y=>y.concat(x[7])):[])})+'\n')}catch(e){appendFileSync(process.env.OUT+'.err',JSON.stringify(j)+' '+String(e.stack).slice(0,900)+'\n')}
