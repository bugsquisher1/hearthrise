// Signatures by name: times an hour (or share) each weapon type that can wear it sets it off. Reads B.jsonl and HS.jsonl
import {readFileSync,writeFileSync,existsSync} from 'fs';
const R=process.env.TREE||'/tmp/w/m40';const {SIGNATURES:S,SIGNATURE_DROPS:DR}=await import(R+'/src/data/signatures.js');const {ITEMS}=await import(R+'/src/data/items.js');const G=await import(R+'/src/data/hunt-grounds.js');
const read=(f)=>existsSync(f)?readFileSync(f,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(o=>!o.err&&o.F&&o.F.length===4):[];
const B=read('B.jsonl'),H=read('HS.jsonl');const W=['tank','sword','hammer','axes','bow','crossbow','mage','healer'];const LABEL={tank:'Sword and Shield',sword:'Sword',hammer:'Hammer',axes:'Axes',bow:'Bow',crossbow:'Crossbow',mage:'Wand',healer:'Staff'};
const fam={plate:['tank','sword','hammer','axes'],leather:['bow','crossbow'],cloth:['mage','healer']},WT={sword:['tank','sword'],hammer:['hammer'],axe:['axes'],ranged:['bow','crossbow'],magic:['mage','healer']};
const ONE={bargemans_pole:['healer'],hall_fire_wand:['mage'],provosts_longbow:['bow'],coal_runners_bow:['bow'],wyvern_barb_crossbow:['crossbow'],the_wood_book:['mage']};
const keysOf=(id)=>{const s=S[id];const k=s.reacts.map(r=>'R:'+id+':'+r.do+(r.move?'.'+r.move:'')+'=did');if(s.costs)k.push('S:'+id+':cost');if(s.raise)k.push('S:'+id+':raise');if(s.saves)k.push('S:'+id+(s.saves.ammo?':ammo':':rune'));if(s.aura)for(const f of ['regenPm','takenPm','healPm'])if(s.aura[f]!==undefined)k.push('S:'+id+':aura.'+f);if(s.save)k.push('S:'+id+':save');if(s.stackPlus)k.push('S:stackPlus');return [...new Set(k)];};
const f=(x)=>x===null?'':x===0?'0':x<0.05?'<0.1':x>=9.95?String(Math.round(x)):x.toFixed(1);
const out=[];for(const id of Object.keys(S)){const s=S[id],d=DR[id],it=d&&ITEMS[d.base];const wear=ONE[id]||(s.slot==='weapon'?WT[s.weapon]:s.slot==='shield'?['tank']:it&&fam[it.armourClass]?fam[it.armourClass]:W);
 const rate=(rows,w)=>{let h=0,n=0;for(const o of rows){const i=o.seats.indexOf(w);if(i<0)continue;h+=o.place&&o.playedMs?o.playedMs/3600000:o.h;for(const k of keysOf(id)){const v=o.F[i][k];if(v)n+=v[1];}}return h?n/h:null;};
 const mine=B.filter(o=>o.k.split('|')[1]===id),hs=H.filter(o=>o.k.split('|')[1]===id);const q=(bar,risk)=>mine.filter(o=>o.bar===bar&&o.risk===risk);
 const r={id,name:s.name||id,tip:s.tip,slot:s.slot,drops:!!d&&!!(d.chest||G.OPEN_GROUNDS[d.ground]||G.OPEN_HALL_GROUNDS[d.ground]),wear,by:{}};
 for(const w of wear)r.by[w]={ds:rate(q('def','steady'),w),db:rate(q('def','bold'),w),fs:rate(q('full','steady'),w),fb:rate(q('full','bold'),w),hall:rate(hs.filter(o=>o.place==='hall'),w),tower:rate(hs.filter(o=>o.place==='tower'),w),wing:rate(hs.filter(o=>o.place==='catacomb'),w)};
 const seen=wear.filter(w=>r.by[w].ds!==null||r.by[w].fs!==null);const de=(w)=>Math.max(r.by[w].ds||0,r.by[w].db||0),fu=(w)=>Math.max(r.by[w].fs||0,r.by[w].fb||0);
 const no=seen.filter(w=>de(w)<1&&fu(w)<1),bar=seen.filter(w=>de(w)<1&&fu(w)>=1);r.no=no;r.bar=bar;
 r.verdict=!seen.length?'not played':no.length===seen.length?'never':bar.length+no.length===seen.length?'only with its ability added to the bar':no.length?'never on '+no.map(w=>LABEL[w]).join(', '):bar.length?'needs its ability added on '+bar.map(w=>LABEL[w]).join(', '):'fires';out.push(r);}
writeFileSync('rep-sigs.json',JSON.stringify(out,null,1));const rk=(r)=>r.verdict==='never'?0:r.verdict.startsWith('only')?1:r.verdict.startsWith('never on')?2:r.verdict.startsWith('needs')?3:r.verdict==='not played'?4:9;out.sort((a,b)=>rk(a)-rk(b)||b.drops-a.drops);
const C=(r,a,b)=>r.wear.filter(w=>r.by[w][a]!==null||(b&&r.by[w][b]!==null)).map(w=>LABEL[w]+' '+f(r.by[w][a])+(b?' / '+f(r.by[w][b]):'')).join('<br>');
let md='| Signature | Rule | Drops today | An hour, Steady / Bold | With every ability on the bar | Krell\'s Hall | Tower | Catacombs | Verdict |\n|---|---|---|---|---|---|---|---|---|\n';
for(const r of out)md+=`| ${r.name} | ${String(r.tip).replace(/\|/g,'/')} | ${r.drops?'yes':'no'} | ${C(r,'ds','db')} | ${C(r,'fs','fb')} | ${C(r,'hall')} | ${C(r,'tower')} | ${C(r,'wing')} | ${r.verdict} |\n`;writeFileSync('signatures.md',md);
const n={};for(const r of out)n[r.verdict.replace(/ on .*/,' on some')]=(n[r.verdict.replace(/ on .*/,' on some')]||0)+1;console.log(B.length,H.length,n);console.log(md);
