/* Flatten the prototype for upload: node pack.mjs <new dir>. Opens every window once and copies the files the page really asks for, the way
   ../town/pack.mjs does; pictures travel as text in three files. The approved Catacombs page is packed beside it by its own pack.py. */
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';
const {chromium}=createRequire('/')('playwright');
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../../../..'),dir=path.relative(root,here),kit='art/ui-concepts/2026-12-21/',out=path.resolve(process.argv[2]);
if(fs.existsSync(out))throw new Error('the out dir must not exist yet: '+out);
const PAGES=[...['edit','rune','heal','three','new','locked','food','ammo','unsaved'].map(v=>'action&view='+v),'hearth&scen=early','hearth&scen=mid','hearth&scen=late','join','faction&view=changing','wardrobe&view=open&hero=0','wardrobe&view=open&hero=2','wardrobe&view=nopremium','account','account&view=pending','layout','report','share&view=loaded','credits','loadouts&view=equip','loadouts&view=full','loadouts&view=supplies','loadouts&view=none','loadouts&view=bow'];
const TYPE={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'},used=new Set();
const srv=http.createServer((q,r)=>{const rel=decodeURIComponent(q.url.split('?')[0]).slice(1),p=path.join(root,rel);if(!p.startsWith(root)||!fs.existsSync(p)){if(rel!=='favicon.ico')console.log('missing',rel);r.writeHead(404);return r.end()}used.add(rel);r.writeHead(200,{'content-type':TYPE[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r)}).listen(0);
const b=await chromium.launch(),todo=[...PAGES];
await Promise.all([1,2,3,4].map(async()=>{const pg=await (await b.newContext()).newPage();for(let h;(h=todo.shift());){await pg.goto('about:blank');await pg.goto(`http://localhost:${srv.address().port}/${dir}/index.html#rev=0&win=${h}`);await pg.waitForFunction('window.READY');await pg.waitForLoadState('networkidle',{timeout:4000}).catch(()=>pg.waitForTimeout(800))}}));
await b.close();srv.close();
/* every font of the kit, also a weight that only an unopened window uses */
for(const m of fs.readFileSync(path.join(root,kit+'kit/hearth-kit.css'),'utf8').matchAll(/assets\/fonts\/[\w.-]+/g))used.add(m[0]);
const town=path.posix.join(dir,'../town/'),map=f=>f.startsWith(dir+'/')?f.slice(dir.length+1):f.startsWith(town)?'town/'+f.slice(town.length):f.startsWith(kit)?(f.includes('/kit/')?'kit/'+path.basename(f):'a/'+f.slice(kit.length)):'r/'+f;
const pics=[{},{},{}],meta={};let n=0;const wr=(f,d)=>{const to=path.join(out,f);fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,d)};
for(const f of [...used].sort()){let d=fs.readFileSync(path.join(root,f));if(f.endsWith('.png')){pics[n++%3][map(f)]='data:image/png;base64,'+d.toString('base64');continue}if(f.endsWith('.json')){meta[f.slice(0,-5)]=JSON.parse(d);continue}
 const swap=(a,z)=>{const t=String(d);if(!t.includes(a))throw new Error(f+' no longer holds '+a);d=t.replaceAll(a,z)};
 if(f.endsWith('hearth-kit.css'))swap('../../../../assets/','../r/assets/');
 if(f.endsWith('hearth-kit.js'))swap('i.src=src})','i.src=(window.PICS||{})[src]||src})');
 if(f===dir+'/boot.js')swap('HK.boot({art:KITART})',"HK.boot({root:'r/',art:'a/'})");
 if(f===town+'town.js')swap('const IC=p=>','const IC=p=>(window.PICS||{})[icPath(p)]||icPath(p),icPath=p=>');
 if(f===dir+'/index.html'){swap('../../2026-12-21/kit/','kit/');swap('../town/','town/');swap('<script src="kit','<script>window.CATA_PAGE="cata/index.html"</script>\n<script src="meta.js"></script>\n<script src="pics0.js"></script>\n<script src="pics1.js"></script>\n<script src="pics2.js"></script>\n<script src="kit')}
 wr(map(f),d)}
wr('meta.js','window.HK_META='+JSON.stringify(meta));pics.forEach((o,i)=>wr(`pics${i}.js`,'window.PICS=Object.assign(window.PICS||{},'+JSON.stringify(o)+')'));
/* the Catacombs page: packed by its own script into a scratch folder, then its pictures go into one file too and it shares the fonts */
const C=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'cata-')),'page');execFileSync('python3',[path.join(root,kit,'first-steps/pack.py'),C,'town'],{stdio:'inherit'});
const cp={},fix={'kit/hearth-kit.css':[['../r/assets/','../../r/assets/']],'kit/hearth-kit.js':[['i.src=src})','i.src=(window.PICS||{})[src]||src})']],
 'town.js':[["item=id=>ROOT+'assets/icons-bundle/pixel/items/'+id+'.png'","item=id=>PICS[ROOT+'assets/icons-bundle/pixel/items/'+id+'.png']"],["new URL(TOWN.ui+n+'.png',location.href)","PICS[TOWN.ui+n+'.png']"]],
 'index.html':[['<script src="kit/','<script src="pics.js"></script>\n<script src="kit/']]};
for(const g of fs.readdirSync(C,{recursive:true})){const f=g.split(path.sep).join('/'),p=path.join(C,f);if(!fs.statSync(p).isFile()||f.endsWith('.woff2'))continue;if(f.endsWith('.png')){cp[f]='data:image/png;base64,'+fs.readFileSync(p).toString('base64');continue}
 let t=fs.readFileSync(p,'utf8');for(const [a,z] of fix[f]||[]){if(!t.includes(a))throw new Error('cata/'+f+' no longer holds '+a);t=t.replaceAll(a,z)}wr('cata/'+f,t)}
wr('cata/pics.js','window.PICS='+JSON.stringify(cp)+';\nwindow.SHAFT_ART={keep:PICS["art/keepers.png"],tower:PICS["art/shaft-tower.png"],flooded:PICS["art/shaft-flooded.png"],bone:PICS["art/shaft-bone.png"]};\n');
console.log(used.size,'files read,',fs.readdirSync(out,{recursive:true}).filter(f=>fs.statSync(path.join(out,f)).isFile()).length,'written');
