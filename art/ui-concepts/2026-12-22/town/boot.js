/* Load the art, then open the window named in the address: #win=shop&tab=buy&scen=early&size=1366x768&rev=0&still=1 */
(async()=>{
 await HK.boot({art:KITART});wood();
 const tryL=p=>load(ROOT+'art/world/'+p+'.png').catch(()=>null);
 const W={setts:'common/havora_square_plaza',store:'common/square_general_store',depot:'common/square_depot',stall:'common/square_market_stall',crates:'common/tc_crate_stack_market',counterScale:'common/tc_grain_scale',altar:'cottage/altar',candle:'cottage/candelabra',bed:'cottage/bed',hearth:'cottage/hearth',forge:'cottage/forge',anvil:'common/anvil',wardrobe:'cottage/wardrobe',stand:'cottage/armour_stand',chestIron:'cottage/chest_iron',chest:'cottage/chest',till:'havora/havora_grass_tilled',fence2:'homes/hm_picket_fence',well:'homes/hm_stone_well',scare:'homes/hm_scarecrow_garden',wagon:'homes/hm_hay_wagon',trough:'homes/hm_water_pump',cans:'gardens/ag_watering_can',sacks:'gardens/ag_seed_sacks',rake:'gardens/ag_rake_and_hoe',desk:'cottage/desk',chair:'cottage/chair_side',shieldw:'cottage/shield_wall',sacktall:'cottage/sack_tall',basket:'cottage/basket',dummy:'cottage/dummy',rack:'cottage/weapon_rack',apples:'cottage/apple_crate',barrel:'homes/hm_rain_barrel',lamp:'common/lamppost',pile:'common/woodpile',coop:'homes/hm_chicken_coop',pole:'homes/hm_banner_pole',board:'common/noticeboard',butt:'yard/ty_archery_butt',brazier:'homes/hm_stone_brazier',oven:'havora/havora_bread_oven',gate:'homes/hm_yard_gate'};
 for(const c of ['turnip','carrot','wheat','potato','tomato','pumpkin','goldenroot','emberfruit','moonbloom'])for(let i=0;i<4;i++)W['c_'+c+'_'+i]='yard/crop_'+c+'_'+i;
 await Promise.all(Object.entries(W).map(async([k,p])=>{IMG[k]=await tryL(p)}));
 const want=HEROES.map(h=>h.sheet);LOOKS.forEach(l=>{want.push(l.sheet);if(l.wp==='Every')want.push(l.sheet+'_staff',l.sheet+'_bow')});
 await Promise.all(want.map(async s=>{try{SHEETS[s]=await sheet('art/world/'+s)}catch(e){console.warn('sheet',s,e)}}));
 for(const p of new Set(GEAR.concat(SEED).map(g=>g.icon).concat(Object.values(GOODS).map(g=>g[3]),Object.values(S_).map(g=>g.icon),Object.values(W1).map(g=>g.icon),Object.values(WORN).flatMap(s=>Object.values(s)).flatMap(w=>Object.values(w)).map(g=>g.icon),[R1().icon,R2().icon])))new Image().src=IC(p);
 if(document.fonts&&document.fonts.ready)await document.fonts.ready;
 if(SCEN[Q.scen])scen=Q.scen;if(WINDOWS[Q.win])win=Q.win;const w=WINDOWS[win];for(const k of ['tab','cat','pick','svc','crowns','look','tslot','kind'])if(Q[k]!=null)w[k]=/^\d+$/.test(Q[k])?+Q[k]:Q[k];if(Q.hero)w.hero=+Q.hero;
 fresh();
 document.querySelectorAll('#bar button').forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.s.split(':');if(k==='win')win=v;else if(k==='scen'){scen=v;fresh();WINDOWS[win].pick=null;WINDOWS[win].said=''}else if(k==='size')return sizeTo(v);else{WINDOWS[win][k]=v;WINDOWS[win].pick=null}build()});
 $('revT').onclick=()=>$('rev').classList.toggle('shut');if(Q.rev==='0')$('rev').classList.add('shut');
 sizeTo(Q.size||'fit');addEventListener('resize',()=>{if(size==='fit')sizeTo('fit')});window.READY=1})();
