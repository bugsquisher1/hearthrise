import {P,ROLE_RULES,J,imp} from '/tmp/lab/lib.mjs';
const {ABILITIES}=await imp('src/data/abilities.js'),{ITEMS}=await imp('src/data/items.js'),R=await imp('src/data/runes.js'),I=await imp('src/data/imbue-rules.js');
const T=['','scored_','etched_','carved_','graven_'];
const B=(f,ref)=>(role,seat,g,L)=>[...f(J(ROLE_RULES[role]),role,L),...(ref?ref(P.refBar(g)):P.refBar(g))];
const SK={fire:'magic'};
const top=(n)=>(r,role,L)=>r.map(x=>{const a=ABILITIES[x.action.id];if(!a||!a.rune)return x;const fam=ITEMS[a.rune].family;let t=1;for(let k=1;k<=n;k++)if(R.versionLevel(k,'magic')<=L&&P.basics['plain_'+T[k-1]+fam+'_rune'])t=k;return{...x,action:{...x.action,store:'plain_'+T[t-1]+fam+'_rune'}}});
const mg=[{metric:'self_mana_pct',op:'gte',value:70}];
const gate=(r)=>r.map(x=>['frost_lance','hoarfrost','flame_volley','green_sickness'].includes(x.action.id)?{...x,conditions:[...x.conditions.filter(c=>c.metric!=='self_mana_pct'),...mg]}:x);
const aoe=(r)=>r.map(x=>['hoarfrost','flame_volley','turning_cut','fireball'].includes(x.action.id)?{...x,conditions:[...x.conditions,{metric:'enemies_in_aoe',op:'gte',value:3}]}:x);
const norune=(r,role)=>r.filter(x=>role==='healer'||!ABILITIES[x.action.id].rune);
const food=(v)=>(ref)=>ref.map(x=>({...x,conditions:x.conditions.map(c=>c.metric==='self_hp_pct'?{...c,value:v}:c)}));
const im=(e,w,l)=>(role)=>[[e,'edge'],[w,'ward'],[l,'leech']].map(([id])=>({id,band:I.imbueBandOf(id),msLeft:1e10}));
export const V={base:{},
 'runes: best store tier':{bar:B(top(5))},'runes: tier 3':{bar:B(top(3))},'paid spells only at 3+ targets':{bar:B(aoe)},'spells wait for 70% mana':{bar:B(gate)},'no rune spells but heals':{bar:B(norune)},
 'eat at 40%':{bar:B(r=>r,food(40))},'eat at 80%':{bar:B(r=>r,food(80))},
 'careful':{risk:'careful'},'bold':{risk:'bold'},
 'all balanced':{options:()=>({stance:'balanced'})},'all defensive':{options:()=>({stance:'defensive'})},
 'imbued early':{extra:{wornImbues:im('small_brute_edge','brute_ward','small_life_leech')}},
 'imbued late':{extra:{wornImbues:im('brute_edge','fire_ward','life_leech')}},
 'imbued late mana':{extra:{wornImbues:im('fire_edge','fire_ward','mana_leech')}}};
const {ITEMS:IT}=await imp('src/data/items.js');
const cut=(n)=>(r,s,L,k)=>Object.fromEntries(Object.entries(k).filter(([sl,id])=>id&&sl!=='weapon'&&IT[id+'_'+n]).map(([sl,id])=>[sl,id+'_'+n]));
const wcut=(n)=>(r,s,L,k)=>IT[k.weapon+'_'+n]?{weapon:k.weapon+'_'+n}:{};
Object.assign(V,{'talents: second option':{tal:'alt1'},'talents: third option':{tal:'alt2'},'armor: Reinforced':{eq:cut('reinforced')},'armor: Fitted':{eq:cut('fitted')},'weapons: Heavy':{eq:wcut('heavy')},'weapons: True':{eq:wcut('true')}});
