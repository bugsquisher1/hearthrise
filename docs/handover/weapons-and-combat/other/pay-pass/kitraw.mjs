const R=process.env.TREE;const {sourceQuery}=await import(R+'/tools/lib/version-stamp.mjs');const V=sourceQuery(R);export const imp=(p)=>import(R+'/'+p+V);
export const {ITEMS}=await imp('src/data/items.js');export const GS=await imp('src/data/gear-steps.js');const CH=await imp('src/data/chests.js');
const plain=(id,i)=>!i.cut&&!i.statsAs&&!i.bane&&!i.set&&!Object.keys(i).some(k=>/Plus$|resistPm|steadyPm|unique|signature/.test(k))&&!GS.fixedTraitsOf(id).length;
export const WT={melee_dps:'heavy',tank:'heavy',ranger:'medium',healer:'light',mage:'light'};
export const by=(slot,iL,f)=>Object.entries(ITEMS).filter(([id,i])=>i.slot===slot&&i.iL===iL&&f(id,i)).map(([id])=>id);
export const arm=(slot,iL,w)=>by(slot,iL,(id,i)=>(i.weight||i.armorWeight||i.armourWeight)===w);
export const wep=(fam,iL)=>by('weapon',iL,(id,i)=>CH.weaponFamilyOf(i)===fam);
export {plain};
if(process.argv[2]==='show'){console.log(JSON.stringify(ITEMS.iron_helm),JSON.stringify(ITEMS.studded_helmet),JSON.stringify(ITEMS.ember_helm));
for(const iL of [20,30,40,60,80,100,120,140])for(const s of ['helmet','body','pants','boots','gloves','cape','belt','shield','ammo'])console.log(iL,s,Object.entries(ITEMS).filter(([id,i])=>i.slot===s&&i.iL===iL&&!i.statsAs&&!i.cut).map(([id,i])=>id+(plain(id,i)?'':'*')).join(' '));}
