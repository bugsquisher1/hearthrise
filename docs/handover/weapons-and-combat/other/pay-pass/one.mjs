// node one.mjs '<job>' : {c:'ground:L',p,name,risk,mode,s,h,down?,lab?,tr?}
import {appendFileSync,existsSync,readFileSync} from 'fs';
const j=JSON.parse(process.argv[2]);if(j.lab)process.env.LAB=JSON.stringify(j.lab);
const {session}=await import('./sess.mjs');const {VAR}=await import('./vars.mjs');
const PT={mage:['tank','ranger','mage','healer'],melee:['tank','melee_dps','ranger','healer']};
const [g,L]=j.c.split(':');try{const v={...(VAR[j.name]||(()=>{throw Error('no variant '+j.name)}))({g,L:+L,j}),risk:j.risk,...(j.tr?{traitDrops:1}:{})};
const r=session(g,+L,j.roles||PT[j.p],v,j.s,j.h,j.mode||'away');appendFileSync(process.env.OUT,JSON.stringify({...j,...r})+'\n')}catch(e){appendFileSync(process.env.OUT+'.err',JSON.stringify(j)+' '+String(e.stack).slice(0,600)+'\n')}
