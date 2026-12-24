const TR=process.env.TREE||'/home/user/wt-lab4';const { loadPlay } = await import(TR+'/tests/hunt-core/fixtures/play-ground.mjs');
const { sourceQuery } = await import(TR+'/tools/lib/version-stamp.mjs');
export const R=(process.env.TREE||(process.env.TREE||'/home/user/wt-lab4'))+'/', V=sourceQuery((process.env.TREE||'/home/user/wt-lab4'));
export const imp=(p)=>import(R+p+V);
export const P=await loadPlay((process.env.TREE||'/home/user/wt-lab4'));
export const {DANGER_GROUNDS}=await imp('src/data/danger.js'), {ITEMS}=await imp('src/data/items.js'), T=await imp('src/core/talents.js'), TD=await imp('src/data/talents.js'), {ROLE_RULES}=await imp('src/data/rule-subjects.js'), {ROLE_KEYS}=await imp('src/data/hunt-roles.js'), RS=await imp('src/core/hunt/conditions.js');
export const HR=await imp('src/data/hunt-roles.js');
export const J=x=>JSON.parse(JSON.stringify(x));
const discOf=(eq)=>HR.disciplineOf(HR.wornRoleKey(eq,ITEMS));
export function build(disc,L,mode){
  if(mode==='none')return null;
  const plan='party';
  if(mode==='rec')return T.spendSuggested(null,disc,plan,L);
  let order=T.suggestedOrder(disc,plan);
  if(mode==='alt1'||mode==='alt2'){const k=mode==='alt1'?1:2; order=order.map(([id,p])=>{const n=TD.NODE_INDEX[id]; if(p===true)return[id,p]; const o=T.optionsOf(n).map(x=>x.id).filter(x=>x!==p); return [id,o[(k-1)%o.length]];}); return T.spendAlong(null,order,T.suggestedOpen(disc),L);}
  if(mode==='wide'){ // ranks only, never a crossroads-specific order: roads last-first
    const roads=T.roadsFor(disc).slice().reverse(); order=order.slice().sort((a,b)=>roads.indexOf(a[0].split('.')[0])-roads.indexOf(b[0].split('.')[0])); return T.spendAlong(null,order,T.suggestedOpen(disc),L);}
}
export const BASE=['tank','ranger','mage','healer'];
export function run(g,L,v={},seed=1,hours=2){
  const roles=v.roles||BASE, d=DANGER_GROUNDS[g];
  const eqOf=(role,seat,Lv)=>{const k={...P.kitFor(Lv,role,true)}; if(v.eq)Object.assign(k,v.eq(role,seat,Lv,k)||{}); for(const s in k)if(!k[s])delete k[s]; return k;};
  let held=0,hn=0;
  const r=P.run(g,L,roles,{spanMs:hours*3600000,fullSet:true,holdLevel:true,xpFrac:true,secret:String(-4611686018427387904n+BigInt(seed)*7919n),
    plan:{risk:v.risk||'steady',danger:Math.max(0,(d.refStep||0)-20)},equipment:eqOf,
    roads:(role,seat)=>build(discOf(eqOf(role,seat,L)),L,(typeof v.tal==='function'?v.tal(role,seat):v.tal)||'rec'),
    ...(v.bar?{bar:(role,seat,Lv)=>v.bar(role,seat,g,Lv)}:{}),...(v.options?{options:v.options}:{}),...(v.traits?{traits:v.traits}:{}),...(v.bag?{bag:v.bag}:{}),
    onWindow(o){for(const e of o.events||[])if(e&&e.type==='danger'&&Number.isFinite(e.step)){held+=e.step;hn++;}}, ...(v.extra||{})});
  if(v.raw)return r; return {xp:r.levelXp,net:r.net,coin:r.coin,store:r.store,kills:r.kills,falls:r.falls,held:hn?held/hn:null,ended:r.ended.length};
}
