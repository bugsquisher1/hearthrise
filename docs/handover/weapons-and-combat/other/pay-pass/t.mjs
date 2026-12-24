import {session,sum} from './sess.mjs';import {ITEMS,P} from './lib.mjs';
for(const L of [12,22,41,60,140])for(const r of ['tank','mage'])console.log(L,r,Object.entries(P.kitFor(L,r,true)).map(([s,i])=>s+':'+i+'/'+ITEMS[i].iL).join(' '));
for(const m of ['away','back','restart']){const t=Date.now();const r=session('coppercap_warrens',41,['tank','melee_dps','ranger','healer'],{risk:'bold'},3,4,m);console.log(m,Date.now()-t,'ms',r.rows.length,JSON.stringify(sum(r,4)),r.rows.filter(x=>x[4]).map(x=>JSON.stringify(x)).join(' '),r.rows.map(x=>x[7]+x[8][0]).join(' '))}
