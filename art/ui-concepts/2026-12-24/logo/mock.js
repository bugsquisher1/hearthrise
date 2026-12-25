const {chromium}=require('playwright'),fs=require('fs');const u=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:810}});
const empty=fs.readFileSync('/tmp/w/empty.png');
const hold=[];await p.route('**/door/banner.png*',r=>r.fulfill({body:empty,contentType:'image/png'}));
await p.route('**/door/square.png*',r=>r.fulfill({body:fs.readFileSync('/tmp/w/square2.png'),contentType:'image/png'}));
await p.route('**/hearthrise-crest.png*',r=>r.fulfill({body:fs.readFileSync('/tmp/w/out/1-mark-4x.png'),contentType:'image/png'}));
await p.goto('http://127.0.0.1:8099/play.html',{waitUntil:'domcontentloaded'});
await p.addStyleTag({content:'.boot-shell .auth-crest{width:360px!important;height:360px!important;image-rendering:pixelated}'});await p.waitForTimeout(300);await p.screenshot({path:'/tmp/w/m-load.png'});await p.waitForTimeout(6000);
await p.evaluate((s)=>{const m=document.querySelector('.id-name');const r=m.getBoundingClientRect();m.style.visibility='hidden';const i=new Image();i.src=s;i.style.cssText='position:absolute;image-rendering:pixelated;z-index:5';m.after(i);return i.decode().then(()=>{i.style.width=i.naturalWidth*2+'px';i.style.left=Math.round(484-window.__c*2)+'px';i.style.top='34px'})},u('/tmp/w/out/1-logo-m.png')).catch(e=>console.log(e.message));
await p.evaluate((c)=>{const i=[...document.querySelectorAll('img')].find(i=>i.src.startsWith('data:'));i.style.width=i.naturalWidth*2+'px';i.style.left=Math.round(484-c*2)+'px';i.style.top='34px'},+process.argv[2]);
await p.waitForTimeout(300);await p.screenshot({path:'/tmp/w/m-signin.png'});
await p.goto('http://127.0.0.1:8099/index.html');await p.evaluate(s=>{const i=document.querySelector('.notice-crest');i.src=s;i.style.cssText='width:auto;height:auto;image-rendering:pixelated;filter:none;max-width:none;margin-left:-4px;margin-bottom:22px';const h=i.parentElement.querySelector('h1');if(h)h.style.display='none'},u('/tmp/w/out/1-logo-m.png'));await p.waitForTimeout(800);await p.screenshot({path:'/tmp/w/m-front.png'});await b.close()})()
