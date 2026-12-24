// Talents by name: for its weapon type, how often each fires. Reads talents.json (anaA.mjs A.jsonl,H.jsonl talents)
import {readFileSync,writeFileSync} from 'fs';const t=JSON.parse(readFileSync('talents.json','utf8'));
const DW={shield:['tank'],sword:['sword'],club:['hammer'],dual_axe:['axes'],ranged:['bow','crossbow'],destruction:['mage'],restoration:['healer']};const DN={shield:'Sword and Shield',sword:'Sword',club:'Hammer',dual_axe:'Axes',ranged:'Bow and Crossbow',destruction:'Wand',restoration:'Staff',hearth:'All'};
const ONBAR={frost_slam:1,shelter:1,flame_strike:1,parry:1,stagger:1,gash:1,protective_ward:1,mend:1};
const pc=(x)=>x===0?'0':x<0.0005?'<0.1%':(x*100).toFixed(x<0.0995?1:0)+'%',pr=(x)=>x===0?'0/h':x<0.05?'<0.1/h':(x>=9.95?Math.round(x):x.toFixed(1))+'/h';
const out=[];for(const r of t){const ws=DW[r.country]||['tank','sword','hammer','axes','bow','crossbow','mage','healer'];
 const cell=(bar,risk)=>{const parts={};let any=false,always=false;for(const w of ws){const v=r.w[w+'|'+bar+'|'+risk];if(!v||!v.h)continue;any=true;const c=Object.entries(v.c);if(!c.length){always=true;continue;}for(const [k,d] of c){const share=k==='solo'?null:/^(W:|O:|H:|U:)/.test(k)&&!k.includes('also.')&&!/\.overBaseMax|\.beyondBase/.test(k);const q=parts[k]||(parts[k]={share,n:0,h:0,w:0,hw:0,hrs:0});q.n+=d.n;q.h+=d.h;q.w+=d.w;q.hw+=d.hw;q.hrs+=v.h;}}
  if(!any)return null;if(always&&!Object.keys(parts).length)return{t:'always on',v:1};
  const vals=Object.entries(parts).map(([k,q])=>k==='solo'?{t:'only when alone',v:0}:q.share?(q.n?{t:pc(q.w?q.hw/q.w:q.h/q.n),v:q.w?q.hw/q.w:q.h/q.n,low:.05}:{t:'not cast',v:0,nc:1}):{t:pr(q.h/q.hrs),v:q.h/q.hrs/20,low:.05});
  const best=vals.sort((a,b)=>b.v-a.v)[0];return best;};
 const c={};for(const bar of ['def','full'])for(const risk of ['steady','bold','hall','tower','catacomb'])c[bar+'|'+risk]=cell(bar,risk);
 const lo=(x)=>!x||x.v<.05,zero=(x)=>!x||x.v<.002;const d=[c['def|steady'],c['def|bold']],fu=[c['full|steady'],c['full|bold']];
 const v=[...d,...fu].every(zero)?'never':[...d,...fu].every(lo)?'almost never':d.every(lo)?'only with its ability added to the bar':lo(c['def|steady'])&&lo(c['full|steady'])?'Bold only':'fires';
 out.push({id:r.id,n:r.n,tip:r.tip,type:DN[r.country]||r.country,vow:r.id.startsWith('vow.'),c,v});}
writeFileSync('rep-talents.json',JSON.stringify(out,null,1));const O=['never','almost never','Bold only','only with its ability added to the bar','fires'];out.sort((a,b)=>O.indexOf(a.v)-O.indexOf(b.v));
const x=(q)=>q?q.t:'';const pick=(o,k)=>{const a=o.c['def|'+k],b=o.c['full|'+k];return (!a||a.v<.05)&&b&&b.v>(a?a.v:0)?x(b)+' *':x(a);};
let md='| Talent | Rule | Weapon type | Steady | Bold | Krell\'s Hall | Tower | Catacombs | Verdict |\n|---|---|---|---|---|---|---|---|---|\n';for(const o of out)md+=`| ${o.n}${o.vow?' (Vow)':''} | ${o.tip.replace(/\|/g,'/')} | ${o.type} | ${['steady','bold','hall','tower','catacomb'].map(k=>pick(o,k)).join(' | ')} | ${o.v} |\n`;
writeFileSync('talents.md',md);const n={};for(const o of out)n[o.v]=(n[o.v]||0)+1;console.log(n);console.log(md.split('\n').slice(0,60).join('\n'));
