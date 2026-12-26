import { loadPlay } from '/home/user/hearthrise/tests/hunt-core/fixtures/play-ground.mjs';
import { WEAPON_LESSONS } from '/home/user/hearthrise/src/data/cellar-lessons.js';
import { STARTER_SETS, START_BODY } from '/home/user/hearthrise/src/data/start-kit.js';
import { ITEMS } from '/home/user/hearthrise/src/data/items.js';
import { suggestedTrigger, ABILITIES } from '/home/user/hearthrise/src/data/abilities.js';
const R={tank:['tank','shield'],dual_axes:['melee_dps','dual_axe'],club:['melee_dps','club'],mage:['mage','destruction'],ranger:['ranger','ranged'],healer:['healer','restoration'],javelin:['skirmisher','javelin'],scythe:['melee_dps','scythe'],grimoire:['mage','grimoire']};
import { charLevelFromXp } from '/home/user/hearthrise/src/core/xp.js';
const play=await loadPlay('/home/user/hearthrise');
const ab=(id,c)=>({id:'s_'+id+(c?c[0].metric:''),action:{type:'ability',id},conditions:c||suggestedTrigger(ABILITIES[id]),join:'and'});
const only=process.argv[2]&&process.argv[2]!=='all'?[process.argv[2]]:Object.keys(R); const mode=process.argv[3]||'none';
for(const set of only){ const [role,d]=R[set],w=WEAPON_LESSONS[d];
 const eq={body:START_BODY[set]}; for(const i of STARTER_SETS[set]){const s=ITEMS[i].slot||ITEMS[i].equip; if(!eq[s])eq[s]=i;} 
 if(set==='ranger')eq.ammo='bronze_arrows';
 const bar=[ab(w.start)]; if(mode==='all')bar.push({id:'f',action:{type:'consume',id:'cooked_shrimp'},conditions:[{metric:'self_hp_pct',op:'lt',value:60}],join:'and'},ab(w.crowd,[{metric:'enemies_in_aoe',op:'gte',value:3}]),ab(w.stop,[{metric:'target_winding_up',op:'eq',value:true}]));
 let last='',minhp=[],log=[]; let room=-1,low=1;
 const r=play.run('mill_cellar',1,[role],{spanMs:15*60000,windowMs:3000,equipment:eq,bar:()=>bar.map(x=>structuredClone(x)),start:()=>({levelXp:0,skills:{melee:0,ranged:0,magic:0,defense:0}}),bag:()=>({cooked_shrimp:{loaded:150},bronze_arrows:{loaded:50}}),dropEnded:true,plan:{risk:'steady',danger:0},gold:3200,
  onWindow:(x,ms)=>{ const W=typeof x.world==="string"?JSON.parse(x.world):x.world; if(!W)return; if(process.env.D){console.log(JSON.stringify(W).slice(0,1500));process.exit()} const h=W.u.find(u=>u[1]==='hero'); const k=(W.w[8]+1)+W.w[7][0]; if(h)low=Math.min(low,h[5]/h[6]); if(k!==last){log.push(k+'@'+Math.round((x.settledTo-Date.UTC(2026,9,18,12,0,0))/1000)+' L'+charLevelFromXp(ms[0].levelXp)+' '+Math.round(low*100)+'%');last=k;low=1;} }});
 const m=r.members[0]; console.log(set,mode,'min',(r.playedMs/60000).toFixed(1),m.ended,'L'+charLevelFromXp(m.levelXp),'xp',m.levelXp,JSON.stringify(r.killsBy))+''.slice(0,0); console.log('  ',log.join(' | ')); }
