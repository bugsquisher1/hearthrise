/* Flatten the page for upload: node pack.mjs <out dir>. Opens every window once and copies the files the page really asks for,
   so no asset list is kept by hand. The page keeps its own folder layout under the out dir. */
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const {chromium}=createRequire('/')('playwright');
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../../../..'),out=path.resolve(process.argv[2]);
const TYPE={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const used=new Set();
const srv=http.createServer((q,r)=>{const rel=decodeURIComponent(q.url.split('?')[0]).slice(1),p=path.join(root,rel);if(!p.startsWith(root)||!fs.existsSync(p)){r.writeHead(404);return r.end()}used.add(rel);r.writeHead(200,{'content-type':TYPE[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r)}).listen(0);
const b=await chromium.launch(),todo=(process.env.PAGES||'win=shop&scen=early,win=storage&scen=late').split(',');
await Promise.all([1,2,3,4].map(async()=>{const pg=await (await b.newContext()).newPage();for(let h;(h=todo.shift());){await pg.goto('about:blank');await pg.goto(`http://localhost:${srv.address().port}/${path.relative(root,here)}/index.html#${h}`);await pg.waitForFunction('window.READY');await pg.waitForLoadState('networkidle',{timeout:4000}).catch(()=>pg.waitForTimeout(800))}}));
await b.close();srv.close();
/* every font of the kit, also a weight that only an unopened window uses */
for(const m of fs.readFileSync(path.join(root,'art/ui-concepts/2026-12-21/kit/hearth-kit.css'),'utf8').matchAll(/assets\/fonts\/[\w.-]+/g))used.add(m[0]);
fs.mkdirSync(out,{recursive:true});const meta={};const dir=path.relative(root,here);
/* short paths: r/ is the repo, kit/ the kit, a/ the frame art; sprite tables go inline because an artifact cannot fetch them */
const map=f=>f.startsWith(dir+'/')?f.slice(dir.length+1):f.includes('/kit/')?'kit/'+path.basename(f):f.startsWith('art/ui-concepts/2026-12-21/')?'a/'+f.slice(27):'r/'+f;
/* pictures travel as text in three files, so an upload is about 25 files instead of 200 */
const pics=[{},{},{}];let n=0;
for(const f of [...used].sort()){if(f.endsWith('.png')){pics[n++%3][map(f)]='data:image/png;base64,'+fs.readFileSync(path.join(root,f)).toString('base64');continue}
 if(f.endsWith('.json')){meta[f.slice(0,-5)]=JSON.parse(fs.readFileSync(path.join(root,f)));continue}const to=path.join(out,map(f));fs.mkdirSync(path.dirname(to),{recursive:true});let d=fs.readFileSync(path.join(root,f));
 if(f.endsWith('hearth-kit.css'))d=String(d).replaceAll('../../../../assets/','../r/assets/');
 if(f.endsWith('boot.js'))d=String(d).replace("HK.boot({art:KITART})","HK.boot({root:'r/',art:'a/'})");
 if(f.endsWith('hearth-kit.js'))d=String(d).replace('i.src=src})','i.src=(window.PICS||{})[src]||src})');
 if(f.endsWith('/town.js'))d=String(d).replace('const IC=p=>','const IC=p=>(window.PICS||{})[icPath(p)]||icPath(p),icPath=p=>');
 if(f===dir+'/index.html')d=String(d).replaceAll('../../2026-12-21/kit/','kit/').replace('<script src="kit','<script src="meta.js"></script>\n<script src="pics0.js"></script>\n<script src="pics1.js"></script>\n<script src="pics2.js"></script>\n<script src="kit');
 fs.writeFileSync(to,d)}
fs.writeFileSync(path.join(out,'meta.js'),'window.HK_META='+JSON.stringify(meta));pics.forEach((o,i)=>fs.writeFileSync(path.join(out,`pics${i}.js`),'window.PICS=Object.assign(window.PICS||{},'+JSON.stringify(o)+')'));console.log(used.size,'files');
