// Traits and imbuements by name: share of its hero's own hits, heals or hits taken while each holds. Reads A.jsonl (open grounds), H.jsonl (halls, Tower, wings), V.jsonl (other lines)
import {readFileSync,writeFileSync,existsSync} from 'fs';
const R=process.env.TREE||'/tmp/w/m40';const {TRAITS}=await import(R+'/src/data/gear-steps.js');const G=await import(R+'/src/data/hunt-grounds.js');
const read=(f)=>existsSync(f)?readFileSync(f,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(o=>!o.err&&o.F&&o.F.length===4):[];
const A=read('A.jsonl'),H=read('H.jsonl'),V=read('V.jsonl');
const W=['tank','sword','hammer','axes','bow','crossbow','mage','healer'],SEAT={tank:['tank'],melee_dps:['sword','hammer','axes'],ranger:['bow','crossbow'],mage:['mage'],healer:['healer']};
const LABEL={tank:'Sword and Shield',sword:'Sword',hammer:'Hammer',axes:'Axes',bow:'Bow',crossbow:'Crossbow',mage:'Wand',healer:'Staff'};
/* mean over grounds (or places) of held/weight, so a long ground counts once */
const share=(rows,key,w,by=(o)=>o.g)=>{const m={};for(const o of rows){const i=o.seats.indexOf(w);if(i<0)continue;const v=o.F[i][key];if(!v||!v[2])continue;const q=m[by(o)]||(m[by(o)]=[0,0]);q[0]+=v[2];q[1]+=v[3];}
  const s=Object.values(m).map(q=>q[1]/q[0]);return s.length?s.reduce((a,b)=>a+b,0)/s.length:null;};
const f=(x)=>x===null||x===undefined?'':x===0?'0':x<0.0005?'<0.1%':(x*100).toFixed(x<0.0995?1:0)+'%';
const sel=(risk,bar)=>A.filter(o=>o.risk===risk&&o.bar===bar);const SD=sel('steady','def'),BD=sel('bold','def'),SF=sel('steady','full'),BF=sel('bold','full');
const VS=V.filter(o=>o.risk==='steady'),VB=V.filter(o=>o.risk==='bold');const P=(p)=>H.filter(o=>o.place===p&&o.bar==='def');const hall=P('hall'),tower=P('tower'),wing=P('catacomb');
const out=[];for(const [id,t] of Object.entries(TRAITS)){const k='T:'+id,ws=SEAT[t.best.seat];const mean=(rows,l=ws)=>{const s=l.map(w=>share(rows,k,w)).filter(x=>x!==null);return s.length?s.reduce((a,b)=>a+b,0)/s.length:null;};
  const r={id,name:t.name,tip:t.tip,slot:t.slot,seat:t.best.seat,raises:t.raises,ground:t.source,drops:!!G.OPEN_GROUNDS[t.source],fixed:Object.keys(t.fixedOn||{}).length,
    steady:mean(VS),bold:mean(VB),anySteady:mean(A.filter(o=>o.risk==='steady')),anyBold:mean(A.filter(o=>o.risk==='bold')),fullSteady:mean(SF),fullBold:mean(BF),hall:mean(hall),tower:mean(tower),wing:mean(wing),byType:Object.fromEntries(W.map(w=>[w,[share(VS,k,w),share(VB,k,w)]])),
    dead:ws.filter(w=>(share(VS,k,w)||0)<0.005&&(share(VB,k,w)||0)<0.005)};
  const other=r.anySteady>=0.05||r.anyBold>=0.05;r.verdict=r.steady<0.005&&r.bold<0.005?(other?'only with other Talents or abilities':'never'):r.steady<0.05&&r.bold<0.05?'almost never':r.steady<0.05?'Bold only':r.dead.length?'never on '+r.dead.map(w=>LABEL[w]).join(', '):'fires';out.push(r);}
writeFileSync('rep-traits.json',JSON.stringify(out,null,1));
const order=['never','only with other Talents or abilities','almost never','Bold only'];const rank=(r)=>{const i=order.indexOf(r.verdict);return i>=0?i:r.verdict==='fires'?9:3;};
out.sort((a,b)=>rank(a)-rank(b)||(b.drops-a.drops)||a.steady-b.steady);
const SN={tank:'Sword and Shield',melee_dps:'Sword, Hammer or Axes',ranger:'Bow or Crossbow',mage:'Wand',healer:'Staff'};
let md='| Trait | Rule | Made for | Drops today | Steady | Bold | Other builds, Steady / Bold | Krell\'s Hall | Tower | Catacombs | Verdict |\n|---|---|---|---|---|---|---|---|---|---|---|\n';
for(const r of out)md+=`| ${r.name} | ${r.tip.replace('{pct}','N')} | ${SN[r.seat]} | ${r.drops?'yes':'no'} | ${f(r.steady)} | ${f(r.bold)} | ${f(r.anySteady)} / ${f(r.anyBold)} | ${f(r.hall)} | ${f(r.tower)} | ${f(r.wing)} | ${r.verdict} |\n`;
writeFileSync('traits.md',md);
let m2='| Trait | '+W.map(w=>LABEL[w]).join(' | ')+' |\n|---|'+W.map(()=>'---|').join('')+'\n';for(const r of out)m2+=`| ${r.name} | `+W.map(w=>r.byType[w][0]===null?'-':f(r.byType[w][0])+' / '+f(r.byType[w][1])).join(' | ')+' |\n';writeFileSync('traits-by-weapon.md',m2);
/* other lines */
const vk=[...new Set(V.flatMap(o=>o.F.flatMap(x=>Object.keys(x))).filter(k=>k.startsWith('V:')))];const vs=[];for(const k of vk){const id=k.slice(2).split('@')[0],ws=SEAT[TRAITS[id].best.seat];const g=(risk)=>{const s=ws.map(w=>share(V.filter(o=>o.risk===risk),k,w)).filter(x=>x!==null);return s.length?s.reduce((a,b)=>a+b,0)/s.length:null;};vs.push([id,k.split('@')[1],g('steady'),g('bold')]);}
writeFileSync('lines.json',JSON.stringify(vs));vs.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
let m3='| Trait | Line | Steady | Bold |\n|---|---|---|---|\n';for(const v of vs)m3+=`| ${TRAITS[v[0]].name} | ${v[1]} | ${f(v[2])} | ${f(v[3])} |\n`;writeFileSync('other-lines.md',m3);
console.log(A.length,H.length,V.length);console.log(md);
