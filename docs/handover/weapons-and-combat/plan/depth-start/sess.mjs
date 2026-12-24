// one long session with the whole death rule. mode: away (a fallen hero stays home), back (rejoins within 10 min, party stays on Steady), restart (the party starts a new Bold hunt)
import {P,build,DANGER_GROUNDS,ITEMS,HR,imp,J} from './lib.mjs';
const {blessingPrice}=await imp('src/core/wage.js'),{dropPmAt,dangerDial}=await imp('src/core/hunt/danger.js');
const {hearthRows}={};
const discOf=(eq)=>HR.disciplineOf(HR.wornRoleKey(eq,ITEMS));
class Stop extends Error{}
export function session(g,L,roles,v={},seed=1,hours=12,mode='away'){
  const d=DANGER_GROUNDS[g],risk=v.risk||'steady';
  const eqOf=(role,seat,Lv)=>{const k={...(v.kit?v.kit(role,seat,Lv):P.kitFor(Lv,role,true))};if(v.eq)Object.assign(k,v.eq(role,seat,Lv,k)||{});for(const s in k)if(!k[s])delete k[s];return k;};
  const W=600000,n=hours*6,rows=[];let w=0,start=v.start??Math.max(0,(d.refStep||0)-20),seg=0,absent=new Set(),T=v.traitDrops?{luckPm:{},pity:{},found:[]}:null,items={};
  let curRisk=risk;
  while(w<n){
    const alive=roles.map((r,i)=>i).filter(i=>!absent.has(i));
    const segStart=w;let died=false,last=start;
    try{P.run(g,L,roles,{spanMs:(n-w)*W,fullSet:true,holdLevel:true,xpFrac:true,gold:5e8,dropEnded:mode==='away',secret:String(-4611686018427387904n+BigInt(seed*1000+seg)*7919n),
      plan:{risk,danger:start,...(v.lim?{depthLimit:v.lim}:{})},equipment:eqOf,roads:(role,seat)=>build(discOf(eqOf(role,seat,L)),L,(typeof v.tal==='function'?v.tal(role,seat):v.tal)||'rec'),
      ...(v.bar?{bar:(role,seat,Lv)=>v.bar(role,seat,g,Lv)}:{}),...(v.options?{options:v.options}:{}),...(v.traits?{traits:v.traits}:{}),...(T?{traitDrops:T}:{}),...(v.start_?{start:v.start_}:{}),...(v.extra||{}),
      onWindow(o){let xp=0,coin=0,sk=0,store=0,kills=0,lost=0,sl=0,step=0,sn=0,rk=null,falls=0,low=0,why=[];
        for(const e of o.events||[])if(e&&e.type==='danger'&&Number.isFinite(e.step)){step+=e.step;sn++;rk=e.risk;last=e.to;if(e.why==='fall')low++;}
        for(const p of o.members){xp+=p.delta.level_xp||0;coin+=p.delta.gold||0;for(const k in p.delta.xp||{})if(['melee','ranged','magic','defense'].includes(k))sk+=p.delta.xp[k];
          for(const [id,q] of Object.entries(p.hunt.buys||{}))store+=q*((P.basics[id]||{}).price||0);
          for(const [id,q] of Object.entries(p.delta.items||{}))items[id]=(items[id]||0)+q;
          for(const x of (p.summary.deathLog||[])){falls++;died=true;const {level=0,...s}=x.xpLost||{};lost+=level;sl+=Object.values(s).reduce((a,b)=>a+b,0);why.push([+p.key.slice(0,2),x.monster]);}}
        kills=o.members[0]?.delta.journal.meta.kills||0;
        rows.push([Math.round(xp),Math.round(coin),Math.round(store),kills,falls,Math.round(lost),Math.round(sl),sn?Math.round(step/sn):null,rk,sk,low,why.length?why:0]);w=segStart+rows.length-segStart;w=rows.length;
        if(mode==='restart'&&died)throw new Stop();}});if(!(mode==='restart'&&died)){break}}
    catch(e){if(!(e instanceof Stop))throw e;}
    seg++;start=Math.max(0,last-20);if(rows.length===segStart)break;
  }
  let sell=0;for(const id in items)sell+=items[id]*P.vendorPriceOf(ITEMS,id);
  return {rows,items,sell,bless:blessingPrice(L),traits:T?T.found.length:0};
}
export const sum=(r,h,cut=0)=>{const a=r.rows.slice(0,h*6),S=i=>a.reduce((x,y)=>x+y[i],0);const k=1/h/4;return{xp:S(0)*k,net:(S(0)-S(5)*(1-cut))*k,coin:S(1)*k,store:S(2)*k,kills:S(3)/h,falls:S(4),lost:S(5)*k,bold:a.filter(x=>x[8]==='bold').length/a.length,first:a.findIndex(x=>x[4])}};
