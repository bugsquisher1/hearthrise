// node shot.mjs out.png "query" w h [dpr]
import http from 'node:http';import {readFile} from 'node:fs/promises';import {extname} from 'node:path';import {createRequire} from 'node:module';
const req=createRequire('R:/the game/the game/package.json');const {chromium}=req('playwright');
const S='.',R='../../..';
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
const srv=http.createServer(async(q,r)=>{const p=decodeURIComponent(q.url.split('?')[0]);const f=p.startsWith('/concept/')?S+p:R+p;try{const b=await readFile(f);r.writeHead(200,{'content-type':T[extname(p)]||'application/octet-stream'});r.end(b)}catch{console.log('404',p);r.writeHead(404);r.end()}});
await new Promise(o=>srv.listen(0,'127.0.0.1',o));
const [out,q,w,h,dpr]=process.argv.slice(2);
const b=await chromium.launch();try{const pg=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:+dpr||1});
pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.goto(`http://127.0.0.1:${srv.address().port}/concept/kit.html?${q}`);
await pg.waitForFunction(()=>document.title==='done',null,{timeout:45000});await pg.waitForTimeout(700);
console.log(JSON.stringify(await pg.evaluate(()=>window.kit)));
await pg.addStyleTag({content:'#out{display:none}'});await pg.screenshot({path:S+'/'+out});}finally{await b.close();srv.close()}
