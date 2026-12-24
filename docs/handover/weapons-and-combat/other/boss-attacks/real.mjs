// node real.mjs '<cell>' : one hunt on a tree whose engine has the attacks itself; clocks every wind-up, attack and Counter
const a=JSON.parse(process.argv[2]); process.env.TREE=a.tree||process.env.TREE;
if(a.abl)process.env.ABL=a.abl;
if(a.patch)process.env.PATCH=JSON.stringify(a.patch);
if(a.atkpm)process.env.ATKPM=String(a.atkpm);
if(a.ex)process.env.EX=a.ex;
const {run}=await import('./lib.mjs');
const t0=Date.now(); const c={...a}; delete c.tree; const warm=c.warm||0; c.warm=0;
let from=c.from; if(warm){const w=run({...c,h:warm}); from=w.lastStep??from;}
const open=new Map(); let iv=[],atk=0,all={},met={},beat={},no={},fights=0; const kills={}; let deaths=0;
const RealAtk=new Set(['drain_ambush','sewer_fever','crushing_lash','roost','feed','thick_skin','hook_swing','venom','cc_shell','cc_charge','cc_blow','hk_blow','hk_charge','hk_shell','hk_hide','hk_curse']);
const cut=(k,at)=>{const o=open.get(k);if(!o)return;open.delete(k);iv.push([o.at,at,RealAtk.has(o.id),/ambush|roost|hide/.test(o.id)]);};
const dump=(e,i,o)=>{const k=(o&&o.n||0)+':'+e.u;
 if(e.type==='spell'){cut(e.u,e.atMs);open.set(e.u,{at:e.atMs,id:e.spell});}
 else if(e.type==='spell_end'){cut(e.u,e.atMs);if(RealAtk.has(e.spell)){(all[e.spell]=all[e.spell]||{})[e.why]=((all[e.spell]||{})[e.why]||0)+1;}}
 else if(e.type==='counter'){const m=e.ok?beat:no;m[e.spell]=(m[e.spell]||0)+1;}
 else if(e.type==='kill'){cut(e.t,e.atMs);}
};
let r,err=null;try{r=run({...c,from,dump});}catch(e){err=String(e&&e.stack||e).slice(0,400);}
if(err){console.log(JSON.stringify({key:a.key,seed:a.seed,err}));process.exit(0);}
const uni=(l)=>{l=l.slice().sort((x,y)=>x[0]-y[0]);let s=0,to=-1;for(const [f,t] of l){if(t<=to)continue;s+=t-Math.max(f,to);to=t;}return s;};
const ms=r.playedH*3600000;
console.log(JSON.stringify({key:a.key,g:a.g,L:a.L,seats:a.seats,risk:a.risk,seed:a.seed,xp:r.xp,net:r.net,store:r.store,kills:r.kills,fb:r.fallbacks,med:r.depthMed,max:r.depthMax,ended:r.ended,died:(r.ended||[]).filter(x=>/died/.test(x)).length,playedH:r.playedH,low10:r.lowP10,world:r.world,
 windSeen:+(100*uni(iv.filter(x=>!x[3]))/ms).toFixed(1),windAll:+(100*uni(iv)/ms).toFixed(1),windAtk:+(100*uni(iv.filter(x=>x[2]))/ms).toFixed(1),ends:all,beat,no,casts:r.tl.map(o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>v.c).map(([k,v])=>[k,v.c]))),killsBy:r.killsBy,sec:(Date.now()-t0)/1000}));
