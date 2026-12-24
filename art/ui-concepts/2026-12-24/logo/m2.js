const {chromium}=require('playwright'),fs=require('fs');const R=(f)=>r=>r.fulfill({body:fs.readFileSync(f),contentType:'image/png'});
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:810}});
await p.route('**/door/square.png*',R('/tmp/w/square3.png'));await p.route('**/hearthrise-crest.png*',R('/tmp/w/out/1-mark-4x.png'));
await p.goto('http://127.0.0.1:8099/play.html');await p.waitForTimeout(6000);await p.screenshot({path:'/tmp/w/n-signin.png'});
await p.goto('http://127.0.0.1:8099/index.html');await p.evaluate(()=>{document.querySelector('.notice-crest').style.cssText='width:180px;height:180px;image-rendering:pixelated;filter:none;margin-left:-10px'});await p.waitForTimeout(800);await p.screenshot({path:'/tmp/w/n-front.png'});
const q=await b.newPage({viewport:{width:2000,height:900}});await q.goto('http://127.0.0.1:8098/w/s2.html');await q.waitForTimeout(1000);await q.screenshot({path:'/tmp/w/h-logo.png',fullPage:true});await b.close()})()
