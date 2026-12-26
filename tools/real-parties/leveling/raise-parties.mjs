// The real parties P5, P6 and P7 as they would stand at a higher Level: same weapons, Talents, bars and rarities; the gear, food, runes and skills of that Level.
import { readFileSync, writeFileSync } from 'node:fs';
const R='/tmp/a/jy/', {ITEMS}=await import(R+'src/data/items.js'), XP=await import(R+'src/core/xp.js'), H=await import(R+'src/data/hunts.js'), RD=await import(R+'src/core/roads.js'), DR=await import(R+'src/data/roads.js');
const P=JSON.parse(readFileSync(R+'tools/real-parties/parties.json','utf8')).filter((p)=>['P5','P6','P7'].includes(p.id));
const LADDER=['bronze','iron','steel','mithril','rune','ember','apprentice','adept','scholar','warlock','sorcerer','archmage','leather','studded','boarhide','snakeskin','wyvernhide','dragonhide','oak','willow','maple','yew','runewood'];
const ladder=(id)=>LADDER.some((l)=>id.startsWith(l+'_'));
const HELD=['crossbow','grimoire','wand','staff','warhammer','hatchets','sword','javelin','scythe','spellbook','codex','bow','shield'];
const kind=(id)=>{const k=HELD.find((h)=>id.includes(h));return k==='codex'?'spellbook':k};
const isShield=(id)=>ITEMS[id].slot==='shield'&&!/spellbook|codex|primer/.test(id);
const SHIELDS={60:'mithril_faced_shield',80:'runebound_shield',100:'ember_tower_shield'}, BOOKS={60:'maple_spellbook',80:'yew_spellbook',100:'runewood_codex'};
const JEWEL={ring:{60:'seam_jasper_band',80:'ruby_signet',100:'ember_ring'},earrings:{60:'wraithglass_drops',80:'rubyfire_studs',100:'ember_earrings'},necklace:{60:'warlords_torc',80:'warlords_torc',100:'ember_necklace'},cape:{60:'warband_bulwark',80:'shadowsilk_cape',100:'archmage_cloak'}};
const upTo=(slot,id,iL)=>{ const now=ITEMS[id]; if(!now||now.slot==='ammo'||(now.iL||0)>=iL) return id;
  if(['ring','earrings','necklace','cape'].includes(now.slot)) return JEWEL[now.slot][iL]||id;
  const suf=(id.match(/_(fine|fitted|reinforced|true|heavy)$/)||[''])[0];
  if(now.slot==='shield') { const b=isShield(id)?SHIELDS[iL]:BOOKS[iL]; return ITEMS[b+suf]?b+suf:b; }
  const c=Object.keys(ITEMS).filter((s)=>ladder(s)&&ITEMS[s].slot===now.slot&&!ITEMS[s].signature&&Math.floor((ITEMS[s].iL||0)/20)*20===iL&&(now.slot==='weapon'?kind(s)===kind(id):ITEMS[s].armourClass===now.armourClass));
  const plain=c.find((s)=>!/_(fine|fitted|reinforced|true|heavy|masterwork)/.test(s)), same=suf&&c.find((s)=>s===plain+suf);
  if(!plain) throw new Error('no '+iL+' piece for '+id); return same||plain; };
const RUNE=[[90,'graven'],[75,'carved'],[60,'carved']], out=[];
export const GROUNDS=Object.values(H.HUNT_INDEX).filter((h)=>!h.staged&&!/_called|_hall$|training|tower|mill_pond|great_drain|ridge|bramble|goblin/.test(h.id));
for(const L of [45,50,55,60,65,70,75,80,90,100]) for(const g of GROUNDS){ if(!(g.band[0]<=L&&L<=g.band[1])) continue;
  for(const p0 of P){ const p=structuredClone(p0); p.id=p0.id+'@'+L+'@'+g.id; p.hunt=g.id; p.levels=p.levels.map(()=>L); p.read.instance.hunt=g.id;
    p.read.members.forEach((m)=>{ const s=m.state, was=s.state.level_xp, xp=XP.charXpForLevel(L), k=xp/was; m.live_xp=[]; m.session.hunt=g.id; s.state.level_xp=Math.round(xp);
      for(const v of Object.values(s.skills)) v.xp=Math.round(v.xp*k);
      if(L>=50){ const iL=L>=95?100:L>=75?80:L>=55?60:40; for(const slot of Object.keys(s.equipment)) if(slot!=='ammo') s.equipment[slot]=upTo(slot,s.equipment[slot],iL);
        for(const b of m.session.bar) if(b&&b.action){ if(b.action.type==='consume') b.action.id=/juice|tea|cider|cordial/.test(b.action.id)?'thin_emberfruit_cordial':'salted_shark';
          const r=RUNE.find((x)=>L>=x[0]); if(b.action.store&&r) b.action.store='plain_'+r[1]+'_'+b.action.store.replace(/^plain_((chalked|scored|etched|carved|graven)_)?/,'');
          if(b.action.type==='attack_with_item'){ b.action.id=(L>=90?'dawnpoint':L>=70?'emberhead':'rune')+(/bolts/.test(b.action.id)?'_bolts':'_arrows'); } }
        const seen=new Set(); m.session.bar=m.session.bar.map((b)=>{ if(!b||b.action.type!=='consume') return b; const key=b.action.id; if(seen.has(key)&&b.enabled!==false) return null; if(b.enabled!==false) seen.add(key); return b; });
        for(const w of Object.values(s.talents.weapons)){ const f=Object.entries(w.steps).sort((a,b)=>b[1]-a[1])[0][0]; w.follow=f; w.auto=true; }
        s.talents.auto=true; }
      const pk=p.perks[m.user+':'+m.slot]; if(pk&&L>=80) pk.temperSteps=Object.fromEntries(Object.keys(s.equipment).map((x)=>[x,Math.max(1,(pk.temperSteps||{})[x]||0)])); });
    out.push(p); } }
writeFileSync('/tmp/lp/aged.json',JSON.stringify(out));
console.log(out.length, [...new Set(out.map((p)=>p.id.split('@').slice(1).join(' ')))].join(', '));
for(const p of out.filter((p)=>/^P[57]@(50|60|100)@(the_icehouse|muster_barrows|ash_gardens|the_tanyards)/.test(p.id))) for(const m of p.read.members) console.log(p.id,JSON.stringify(m.state.equipment));
const m=out.find((p)=>p.id.startsWith('P7@60')).read.members[0]; const b=RD.buildOn?RD.buildOn(m.state.talents,'club'):null; console.log(JSON.stringify(b),JSON.stringify(RD.standingBuild(b,60)), JSON.stringify(RD.pointsAt(60)));
