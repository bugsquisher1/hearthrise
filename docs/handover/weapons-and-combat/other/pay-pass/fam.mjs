process.env.TREE='/home/user/wt-rel';const {ITEMS,wep,plain,imp}=await import('./kitraw.mjs');const {HR}=await import('./lib.mjs');const CH=await imp('src/data/chests.js');
const F={};for(const [id,i] of Object.entries(ITEMS))if(i.slot==='weapon'&&plain(id,i)&&i.iL===60){(F[CH.weaponFamilyOf(i)]??=[]).push(id+'/'+(i.weaponType||i.style||'')+'/'+(i.twoHanded?'2h':'1h')+'/'+HR.disciplineOf(HR.wornRoleKey({weapon:id},ITEMS)))}
console.log(F)
