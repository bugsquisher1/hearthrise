globalThis.__SIZES={red_vein:17,cracked_ore:19,pit_prop:7,narrow_crossing:19,pike_wall:19,thaw:17,clean_break:14,thin_ice:7};
import fs from 'fs';const {job}=await import('./fires.mjs');
const ALL='red_vein,bleed3,cracked_ore,pit_prop,narrow_crossing,att7,far_bank,dist4,near1,near2,pike_wall,thaw,clean_break,rising_heat';
const T=['challenge','frost_slam','shelter','flame_strike','power_strike','stand_fast'],H=['stagger','crack_plate','turning_cut','dig_in'],BW=['hunters_mark','flame_volley','raking_shot','precision_shot','bind_wounds'],XB=['siege_bolt','firepot','skewer','take_cover'],MG=['fireball','hoarfrost','frost_lance','arcane_barrier'],HL=['greater_mend','spring_tide','circle_of_renewal','protective_ward','green_sickness','clear_spring'],AX=['gash','rend','harrow','red_harvest'],SW=['parry','kindled_edge','lunge','cross_cut','reprisal'];
const no=(l,...x)=>l.filter(y=>!x.includes(y));
const o=(i,v)=>{const a=[{},{},{},{}];a[i]=v;return a;};
const P={k:[['tank','hammer','bow','healer'],[T,H,BW,HL]],h:[['tank','hammer','crossbow','healer'],[T,H,XB,HL]],s:[['tank','sword','bow','healer'],[T,SW,BW,HL]],a:[['tank','axes','bow','healer'],[T,AX,BW,HL]],m:[['tank','hammer','mage','healer'],[T,H,MG,HL]]};
const A={};const add=(n,p,opt,bars)=>{A[n]={p,opt,bars};};
const R=(...x)=>x;
const right=[['k0','k'],['k1','k',null,null,['narrow_crossing','','cracked_ore','pit_prop']],['c0','k',o(2,{target_mode:'strongest'})],['c1','k',o(2,{target_mode:'strongest'}),null,['','','clean_break','thin_ice']],['a0','a'],['a1','a',null,null,['','red_vein','','']],['s0','s'],['s1','s',null,null,['','thaw','','']],['m0','m'],['m1','m',null,null,['','','pike_wall','']],['h0','h'],['h1','h',null,null,['','','thaw','']]];
const wrong=[['w nochallenge','k',null,[no(T,'challenge'),H,BW,HL],['narrow_crossing','','','']],['w target','k',null,null,['','','clean_break','']],['w nogash','a',null,[T,no(AX,'gash'),BW,HL],['','red_vein','','']],['w noflame','s',null,[T,no(SW,'kindled_edge'),BW,HL],['','thaw','','']],['w nobarrier','m',null,[T,H,no(MG,'arcane_barrier'),HL],['','','pike_wall','']],['w nohammer','s',null,null,['','','cracked_ore','']],['w noshields','k',null,[no(T,'shelter'),H,BW,no(HL,'protective_ward')],['','','','pit_prop']]];
for(const [n,p,op,b,tr] of process.argv[8]==='wrong'?wrong:right){add(n,p,op,b);A[n].tr=tr||['','','',''];}
const seeds=Array.from({length:+process.argv[5]||6},(_,i)=>+(process.argv[6]||10)+i);const only=process.argv[7]&&process.argv[7].split(',');
const C=[];for(const seed of seeds)for(const g of ['coppercap_warrens','hasks_ford','the_icehouse'])for(const n of Object.keys(A))if(!only||only.includes(n))C.push({g,n,seed});
const me=+process.argv[3],of=+process.argv[4];
for(let i=0;i<C.length;i++){if(i%of!==me)continue;const c=C[i],a=A[c.n],[seats,bars]=P[a.p];const tot=[0,0,0,0],d=[{},{},{},{}],hl=[0,0,0,0];const uid=new Map();
 globalThis.__W=(o,m)=>{for(const x of o.members)if(x.hunt&&x.hunt.unit_id!==undefined)uid.set(x.hunt.unit_id,+x.key.split(':')[0]);
  for(const e of o.events||[]){const h=uid.get(e.u);if(h===undefined)continue;if(e.type==='heal'){hl[h]+=e.amount;continue;}if(e.type!=='dmg')continue;tot[h]+=e.amount;for(const t of (e.tr||'').split(','))if(t)d[h][t]=(d[h][t]||0)+e.amount;}};
 const r=await job({k:c.n,g:c.g,seats,bar:'full',bars:a.bars||bars,risk:'steady',seed:c.seed,h:1,build:null,traits:a.tr.map(x=>x?x.split(','):[]),rank:2,opt:a.opt||undefined});
 const R=globalThis.__R;
 fs.appendFileSync(process.argv[2],JSON.stringify({...c,seats,held:r.held,falls:r.falls,kills:r.kills,xp:R.xp??R.levelXp??null,keys:i<4?Object.keys(R):undefined,tot,hl,d:d.map((x,h)=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,v/tot[h]*100]))),sec:r.sec})+'\n');}
