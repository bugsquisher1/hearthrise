// Spell audit harness: parties of four on the real hunt engine (hr-accrue accrueHunt), per-ability tallies.
const R=process.env.TREE||'/home/user/s38m';
const {loadPlay}=await import(R+'/tests/hunt-core/fixtures/play-ground.mjs');const {sourceQuery}=await import(R+'/tools/lib/version-stamp.mjs');const V=sourceQuery(R);
export const imp=(p)=>import(R+'/'+p+V);
export const P=await loadPlay(R);
export const {DANGER_GROUNDS}=await imp('src/data/danger.js'),{ITEMS}=await imp('src/data/items.js'),T=await imp('src/core/talents.js'),XP=await imp('src/core/xp.js'),HR=await imp('src/data/hunt-roles.js'),{ABILITIES}=await imp('src/data/abilities.js'),{suggestedConditions}=await imp('src/core/hunt/conditions.js'),{ROLE_RULES}=await imp('src/data/rule-subjects.js'),{RUNE_TIERS}=await import(R+'/tools/balance-sim/played.mjs');
const {loadKits}=await import(R+'/tools/balance-program/grid-kit.mjs');export const K=await loadKits(R);const SL=await import(R+'/tools/balance-sim/skill-lines.mjs');const lines=SL.loadLines(R+'/tools/balance-sim/skill-lines.json');
export const J=x=>JSON.parse(JSON.stringify(x));
// seat: hammer|sword|axes|tank|healer|bow|mage
export const BASE={banner:'hammer',grimoire:'mage'};
export const ROLE={banner:'melee_dps',grimoire:'mage',javelin:'skirmisher',hammer:'melee_dps',sword:'melee_dps',axes:'melee_dps',tank:'tank',healer:'healer',bow:'ranger',crossbow:'ranger',mage:'mage'};
export const DISC={hammer:null};
const MAIN={banner:'melee',grimoire:'magic',javelin:'ranged',hammer:'melee',sword:'melee',axes:'melee',tank:'melee',healer:'magic',bow:'ranged',crossbow:'ranged',mage:'magic'};
// skills: measured on real heroes to L35 (balance pass), blending to skill = Level by L60 (nobody real is there yet)
const F={banner:[1.08,.52],grimoire:[.87,.35],javelin:[1.06,.9],hammer:[1.08,.52],sword:[1.08,.52],axes:[1.08,.52],tank:[.86,.9],healer:[1.38,.42],bow:[1.06,.42],crossbow:[1.06,.42],mage:[.87,.35]};
if(process.env.FX)F.crossbow[1]=.9;
const mix=(f,L)=>{const t=Math.min(1,Math.max(0,(L-35)/25));return Math.max(1,Math.round(L*(f*(1-t)+t)));};
export const skillLv=(st,L)=>({melee:1,ranged:1,magic:1,defense:mix(F[st][1],L),[MAIN[st]]:mix(F[st][0],L)});
const sk=(o)=>Object.fromEntries(['melee','ranged','magic','defense'].map(k=>[k,XP.skillXpForLevel(k,o[k]||1)]));
const tierAt=(lv)=>(RUNE_TIERS.find(([n])=>lv>=n)||RUNE_TIERS.at(-1))[1];
const MELEE_G=[[73,'graven'],[45,'carved'],[23,'etched'],[9,'scored'],[1,'chalked']],RANGE_G=[[66,'graven'],[39,'carved'],[19,'etched'],[9,'scored'],[1,'chalked']];
const tierFor=(st,L)=>{const m=MAIN[st],lv=skillLv(st,L)[m];return m==='magic'?tierAt(lv):(m==='melee'?MELEE_G:RANGE_G).find(([n])=>lv>=n)[1];};
export const store=(fam,t)=>t==='chalked'?`plain_${fam}_rune`:`plain_${t}_${fam}_rune`;
const famOf=(id)=>{const r=ABILITIES[id].rune;return r?ITEMS[r].family:null;};
export const slot=(st,L,id,cond,rune)=>{const f=famOf(id);const a={type:'ability',id};if(f)a.store=store(f,rune==='plain'?'chalked':(rune||tierFor(st,L)));return {id:'x_'+id,action:a,conditions:cond||suggestedConditions({type:'ability',id}),join:'and'};};
const RD=Object.fromEntries(Object.entries(ROLE_RULES).map(([r,l])=>[r,Object.fromEntries(l.map(s=>[s.action.id,J(s)]))]));
const ruled=(st,L,id,rune)=>{const r=RD[ROLE[st]][id]||(ABILITIES[id].as&&ABILITIES[id].target===ABILITIES[ABILITIES[id].as].target?RD[ROLE[st]][ABILITIES[id].as]:null);return slot(st,L,id,r?r.conditions:null,rune);};
// full bars: every move of the weapon, role order first
export const FULL={hammer:['stagger','power_strike','turning_cut','mend'],sword:['parry','flame_strike','power_strike','turning_cut','mend'],axes:['gash','rend','turning_cut','mend'],tank:['challenge','frost_slam','shelter','flame_strike','power_strike','mend'],healer:['greater_mend','spring_tide','circle_of_renewal','protective_ward','green_sickness','mend'],bow:['hunters_mark','flame_volley','raking_shot','precision_shot','mend'],mage:['fireball','hoarfrost','frost_lance','arcane_barrier','mend']};
FULL.crossbow=FULL.bow;
export const NEW={javelin:['pinning_throw','shield_brace','hunters_resolve','finishing_throw','spear_volley','impale'],banner_f:['nb_std','nb_roll','nb_pole','nb_sweep','nb_heart','nb_rally'],grimoire_f:['ng_last','ng_page','ng_unwrite','ng_rot','ng_ink'],javelin_f:['nj_pin','nj_finish','nj_impale','nj_volley','nj_resolve','nj_brace'],javelin_h:['nj_pin','nj_finish','nj_barbed','nj_volley','nj_resolve','nj_hold'],hammer:['stagger','anvil_blow','turning_cut','dig_in'],hammer2:['stagger','crack_plate','turning_cut','dig_in'],sword:['parry','kindled_edge','lunge','cross_cut','reprisal'],axes:['gash','rend','harrow','red_harvest'],tank:['challenge','frost_slam','shelter','flame_strike','power_strike','stand_fast'],healer:FULL.healer.filter(x=>x!=='mend'),bow:[...FULL.bow.filter(x=>x!=='mend'),'field_dressing'],mage:FULL.mage.filter(x=>x!=='mend'),sword_d:['parry','kindled_edge','lunge_d','cross_cut_d','reprisal'],sword_f:['parry','kindled_edge','lunge','cross_cut','reprisal'],hammer_f:['stagger','crack_plate','turning_cut','dig_in'],bow_f:[...FULL.bow.filter(x=>x!=='mend'),'bind_wounds'],xbow_f:['siege_bolt','skewer','firepot','take_cover'],healer_f:[...FULL.healer.filter(x=>x!=='mend'),'clear_spring'],sword_o:['parry','kindled_edge','lunge_o','cross_cut_f','reprisal'],sword_p:['parry','kindled_edge','lunge_o6','cross_cut_g','reprisal'],sword_s:['parry','kindled_edge_r','lunge_r','cross_cut_f','reprisal'],sword_k:['parry','kindled_edge','lunge','cross_cut_f','reprisal'],sword_l:['parry','kindled_edge','lunge_r','cross_cut','reprisal'],axes_c:['gash','rend','harrow_c','red_harvest'],xbow4:['siege_bolt','skewer','firepot','pavise'],xbow:['crack_shot','siege_bolt','skewer','firepot','pavise']};
export const DEF={hammer:['power_strike','turning_cut'],sword:['power_strike','turning_cut'],axes:['turning_cut','rend'],tank:['challenge','power_strike'],healer:['greater_mend','circle_of_renewal','green_sickness','spring_tide'],bow:['hunters_mark','precision_shot','raking_shot','flame_volley'],mage:['fireball','frost_lance','arcane_barrier','hoarfrost']};
DEF.crossbow=DEF.bow;
export const disc=(eq)=>HR.disciplineOf(HR.wornRoleKey(eq,ITEMS));
/* v: { g, L, seats[4], bar:'def'|'full', rune:'plain'|null, drop:{seat:[ids]}, add:{seat:[ids]}, order:{seat:[ids]}, cond:{seat:{id:cond}}, seed, h, tal, from } */
export function run(v){
  const {g,L,seats,seed=1,h=2,gear='mid'}=v;const roles=seats.map(s=>ROLE[s]);
  const plans=seats.map(s=>K.kitFor(L,gear,s==='javelin'?'crossbow':BASE[s]||s,{ground:g,mainSkill:skillLv(s,L)[MAIN[s]]}));
  const eq=(r,i)=>{const k={...(v.kit==='std'?P.kitFor(L,roles[i],true):plans[i].kit)};for(const s in k)if(!k[s])delete k[s];Object.assign(k,(v.wear&&v.wear[i])||{});if(BASE[seats[i]]&&k.weapon&&!k.weapon.includes('__'))k.weapon+='__'+seats[i];if(seats[i]==='javelin'){const tk=K.kitFor(L,gear,'tank',{ground:g,mainSkill:skillLv('tank',L).melee}).kit;k.shield=tk.shield;k.ammo=tk.ammo;const w=tk.weapon.replace(/_sword/,'_javelin');k.weapon=ITEMS[w]?w:'practice_javelin';if(v.jarmor==='heavy')for(const x of ['helmet','body','pants','boots','gloves','belt'])k[x]=tk[x];}return k;};
  const barOf=(r,i,Lv)=>{const s=seats[i];const fr=v.fresh===true||(Array.isArray(v.fresh)&&v.fresh.includes(i));let ids=((v.order&&v.order[i])||(fr?NEW[(v.fam&&v.fam[i])||s]:(v.bar==='full'?FULL:DEF)[s])).slice();ids=ids.map(x=>v.swap&&v.swap[i]&&v.swap[i][x]||x);ids=ids.filter(x=>!((v.drop&&v.drop[i])||[]).includes(x));ids=[...((v.add&&v.add[i])||[]),...ids,...((v.addLast&&v.addLast[i])||[])];
    const rune=v.rune==='best'?null:v.rune||(v.bar==='full'?null:'plain');const own=ids.map(id=>{const sl=ruled(s,L,id,(v.runes&&v.runes[i])||rune);if(v.cond&&v.cond[i]&&v.cond[i][id])sl.conditions=v.cond[i][id];return sl;});
    if(!own.length)own.push({...slot(s,L,(v.bar==='full'?FULL:DEF)[s][0]),enabled:false});
    return [...own,...P.refBar(g)];};
  const seatOf={};const tl=seats.map(()=>({}));const A=(i,id)=>tl[i][id]||(tl[i][id]={c:0,mana:0,gold:0,n:0,dmg:0,heal:0,over:0,sh:0,abs:0,st:0,k:0});
  const extra=seats.map(()=>({taken:0,low:100,basic:0,bn:0,drink:0,eat:0}));let held=0,hn=0,wait={},mobs={},kindOf={};
  const lastCast={},lastSh={};const pullLow=[100,100,100,100],lows=[];let wmax=0,over=0,wn=0,streak=0,maxStreak=0;
  const r=P.run(g,L,roles,{spanMs:h*3600000,fullSet:true,holdLevel:true,xpFrac:true,dropEnded:true,gold:5e6,secret:String(-4611686018427387904n+BigInt(seed)*7919n),
    plan:{risk:v.risk||'steady',danger:v.from??Math.max(DANGER_GROUNDS[g].floorStep||0,(DANGER_GROUNDS[g].refStep||0)-20)},
    equipment:eq,...(v.own==='std'?{}:{start:(role,i)=>({levelXp:XP.charXpForLevel(L),skills:sk(skillLv(seats[i],L))})}),
    roads:v.tal==='none'?()=>null:(role,i)=>T.spendSuggested(null,disc(eq(role,i)),'party',L),
    ...(v.barStd?{}:{bar:barOf}),...(v.options?{options:v.options}:{}),...(v.temper===false||v.kit==='std'?{}:{temperSteps:plans[0].temperSteps}),...(v.traits?{traits:v.traits}:{}),
    ...(v.windowMs?{windowMs:v.windowMs}:{}),onWindow(o,m){const wb=o.world?Buffer.byteLength(typeof o.world==='string'?o.world:JSON.stringify(o.world)):0;wmax=Math.max(wmax,wb);wn++;if(v.world)v.world(wb,o.world);if(wb>16384){over++;streak++;maxStreak=Math.max(maxStreak,streak);}else streak=0;(o.members||[]).forEach((p,i)=>{if(p.hunt&&Number.isInteger(p.hunt.unit_id))seatOf[p.hunt.unit_id]=+p.key.split(':')[0];});
      for(const e of o.events||[]){const i=seatOf[e.u];
        if(e.type==='danger'){if(Number.isFinite(e.step)){held+=e.step;hn++;const lo=pullLow.splice(0,4,100,100,100,100);lows.push(Math.min(...lo));}continue;}
        if(e.type==='cast'&&i!==undefined){lastCast[i]={id:e.ability,at:e.atMs};const a=A(i,e.ability);a.c++;a.mana+=e.mana||0;a.gold+=e.gold||0;}
        else if(e.type==='dmg'){if(i!==undefined){const id=e.ability||e.status||'basic';const a=A(i,id);a.n++;a.dmg+=e.amount;}else if(seatOf[e.t]!==undefined){const j=seatOf[e.t];extra[j].taken+=e.amount;if(e.max){const q=Math.round(100*e.hp/e.max);extra[j].low=Math.min(extra[j].low,q);pullLow[j]=Math.min(pullLow[j],q);}if(e.absorbed){extra[j].abs=(extra[j].abs||0)+e.absorbed;const b=seatOf[e.sby];if(b!==undefined)A(b,lastSh[e.t]||'shield').abs+=e.absorbed;}}}
        else if(e.type==='status_tick'){const i2=seatOf[e.u??e.by];const a=i2!==undefined?A(i2,'tick:'+e.status):null;if(a){a.n++;a.dmg+=e.amount;}}
        else if(e.type==='heal'&&i!==undefined){const a=A(i,e.ability||(e.item?'food':'?'));a.n++;a.heal+=e.amount;a.over+=e.over||0;}
        else if(e.type==='shield'&&i!==undefined){const id=lastCast[i]&&lastCast[i].at===e.atMs?lastCast[i].id:'shield';lastSh[e.t]=id;const a=A(i,id);a.sh+=e.amount;a.n++;}
        else if(e.type==='status_on'){const i2=seatOf[e.u??e.by];if(i2!==undefined)A(i2,e.ability||'st:'+e.status).st++;}
        else if(e.type==='eat'&&i!==undefined)extra[i].eat++;else if(e.type==='drink'&&i!==undefined)extra[i].drink++;
        else if((e.type==='rule_wait'||e.type==='rule_passed')&&i!==undefined){const k=i+'|'+e.rule+'|'+e.why;wait[k]=(wait[k]||0)+1;}
        if(v.dump)v.dump(e,i,o);
      }}});
  return {xp:r.levelXp,net:r.net,coin:r.coin,store:r.store,kills:r.kills,falls:r.falls,held:hn?+(held/hn).toFixed(1):null,ended:r.ended.length,wmax,over,wn,maxStreak,tl,extra,wait,seatOf,pulls:lows.length,under10:lows.filter(x=>x<10).length,under25:lows.filter(x=>x<25).length};
}
