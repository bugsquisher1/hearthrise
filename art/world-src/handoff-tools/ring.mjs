const R='/home/user/hearthrise/';const {ROOT,OUT_DIR,pageImage,readPages}=await import(R+'tools/world-art/build.mjs');
const {openManifest}=await import(R+'src/world/core/manifest.js').catch(()=>({}));
import {readFileSync,readdirSync} from 'node:fs';
const {spawnFloorLuminance,frameRing,contrast}=await import(R+'tools/world-art/ring-contrast.mjs');
const {WORLD_MAPS,STAGED_MAPS}=await import(R+'src/data/world/maps/index.js');const {OPEN_GROUNDS}=await import(R+'src/data/hunt-grounds.js');const {HUNT_ART_ALIAS}=await import(R+'src/data/monster-art.js');const {MONSTERS}=await import(R+'src/data/monsters.js');const {HUNT_INDEX}=await import(R+'src/data/hunts.js');
const src=readFileSync(R+'tests/world-assets.mjs','utf8').match(/import \{[^}]*openManifest[^}]*\} from '([^']+)'/)[1];const om=(await import(new URL(src,'file://'+R+'tests/x').href)).openManifest;
const at=readdirSync(R+OUT_DIR).filter(f=>/^atlas-.+\.json$/.test(f)).map(f=>{const m=om(JSON.parse(readFileSync(R+OUT_DIR+'/'+f,'utf8')));return{m,a:null,get atlas(){return this.a??=readPages(ROOT,m)}}});
const sp={},ter={};for(const x of at){for(const k in x.m.sprites)if(!/_(mask|weapon)$/.test(k))sp[k]={x,s:x.m.sprites[k]};for(const k in x.m.terrain||{})ter[k]??={x,t:x.m.terrain[k]}}
const rows=[];
for(const g of Object.values(OPEN_GROUNDS)){const map=[...WORLD_MAPS,...STAGED_MAPS].find(m=>m.id===(g.map||g.id));const T=map&&ter[map.ground];if(!T){console.log('no floor',g.id);continue}const lf=T.t.painted?spawnFloorLuminance(map,{t:T.t,img:pageImage(T.x.atlas,T.t),T:T.x.m.T||32}):null;if(lf==null){console.log('no lum',g.id);continue}
 const ids=new Set(g.pockets.flatMap(p=>[...p.spawns,...(p.pack||[]),...(p.adds||[])]).map(s=>s.monster));
 for(const id of ids){const k=HUNT_ART_ALIAS[id]||id,q=sp[k];if(!q){console.log('no sprite',id);continue}const im=pageImage(q.x.atlas,q.s);const rs=['s','e','n','w'].map(d=>{const f=(q.s.anims.idle.dirs[d]||[])[0];if(!f)return 9;const l=frameRing(im,f,q.s.frame);return l==null?0:contrast(l,lf)});rows.push([Math.min(...rs),g.id,id,k,q.x.m.set,(HUNT_INDEX[g.hunt]?.levels||[MONSTERS[id].level]).toString(),lf.toFixed(3),rs.map(r=>r.toFixed(1)).join(' ')])}}
rows.sort((a,b)=>a[0]-b[0]);for(const r of rows)console.log(r[0].toFixed(2),...r.slice(1));
