const V=(await import('/home/user/wt-rel/tools/lib/version-stamp.mjs')).sourceQuery('/home/user/wt-rel');const I=p=>import('/home/user/wt-rel/'+p+V);
const {ITEMS}=await I('src/data/items.js'),C=await I('src/data/catalogue-coherence.js'),CP=await I('src/data/carry-parts.js'),D=await I('src/data/danger.js'),PV=await I('src/core/piece-value.js'),W=await I('src/core/wage.js'),GS=await I('src/data/gear-steps.js'),LS=await I('src/core/carry-over.js'),TR=await I('src/data/trades.js'),DH=await I('src/data/drop-hours.js');
const U=C.itemUses();
console.log('CARRY',JSON.stringify(D.CARRY));console.log('traitSlots',JSON.stringify(D.GEAR_STEPS||GS.GEAR_STEPS));
for(const g of ['meadowbrook_thicket','wickstead','coppercap_warrens','the_slake','muster_barrows']){console.log(g,CP.carryPartsOfGround(g).map(i=>i+':'+[...(U.get(i)||[])].join('|')).join('; '))}
for(const L of [12,22,41,60,87,140])console.log(L,'wage/h',W.wage(W.levelStep(L)),'rare bid',[1,2,3].map(r=>PV.pieceStoreBid({rarity:'rare',il:L,traits:[{rank:r}]})),'reroll');
console.log(Object.keys(LS),Object.keys(TR).join());
