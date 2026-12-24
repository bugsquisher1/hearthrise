process.env.TREE='/home/user/wt-rel';const {ITEMS,GS,by,wep,plain}=await import('./kitraw.mjs');
export {ITEMS,GS};
const CLS={melee_dps:'plate',tank:'plate',ranger:'leather',healer:'cloth',mage:'cloth'},FAM={melee_dps:'warhammer',tank:'sword',ranger:'bow',healer:'staff',mage:'wand'};
const TIERS=[...new Set(Object.values(ITEMS).filter(i=>i.slot==='body'&&!i.cut).map(i=>i.iL))].sort((a,b)=>a-b);
export {TIERS};
export const tierOf=(L,down=0)=>{const t=TIERS.filter(x=>x<=Math.max(L,0));return t[Math.max(0,t.length-1-down)]};
const near=(f,X)=>{for(let i=TIERS.indexOf(X);i>=0;i--){const a=f(TIERS[i]);if(a)return a}};
export const kit=(down=0,fam={})=>(role,seat,L)=>{const X=tierOf(L,down),c=CLS[role],k={};const pick=(slot)=>near(x=>by(slot,x,(id,i)=>i.armourClass===c&&plain(id,i))[0],X);
 k.weapon=near(x=>wep(fam[role]||FAM[role],x).find(id=>plain(id,ITEMS[id])),X);for(const s of ['helmet','body','pants','boots','gloves','belt']){const a=pick(s);if(a)k[s]=a}
 if(role==='tank'||role==='mage'){const book=role==='mage';k.shield=near(x=>by('shield',x,(id,i)=>plain(id,i)&&(/spellbook|codex|primer/.test(id)===book)&&!/steelgrate/.test(id))[0],X)}
 if(role==='ranger')k.ammo='bronze_arrows';if(L>=20)Object.assign(k,{ring1:'seam_jasper_band',ring2:'seam_jasper_band',earrings:'fang_studs',necklace:'wolfbone_torc'});return k;};
