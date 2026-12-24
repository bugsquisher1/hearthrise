import re,json
s=open('mock1.js').read(); I=s[len('const I='):s.index(';\nawait page.evaluate')]
js='const I=%s;'%I+'''
const box=await page.evaluate(()=>{let n=document.querySelector('.ca-form');while(n&&!(n.offsetWidth>840))n=n.parentElement;const r=n.getBoundingClientRect();return [n.className,r.x,r.y,r.width,r.height]});
await page.screenshot({path:'/home/user/barpic/p-config.png',clip:{x:236,y:112,width:894,height:590}});
await page.evaluate(()=>{for(const b of document.querySelectorAll('.ca-form ~ *, button')){if(/^Cancel$/i.test((b.innerText||'').trim())&&b.offsetParent&&b.closest('[class*=win],[class*=hw]')){b.click();break;}}});
await page.waitForTimeout(700);
await page.keyboard.press('Escape');await page.waitForTimeout(500);
await page.click('[data-hs-act="slot"][data-slot="1"]');await page.waitForTimeout(600);
const m=await page.evaluate((I)=>{const e=document.querySelector('[data-hs-act="hi-menu"][data-x="edit"]');let menu=e.parentElement;while(menu&&menu.querySelectorAll('[data-hs-act="hi-menu"]').length<3)menu=menu.parentElement;
 const d=document.createElement('div');d.innerHTML='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0 10px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.12)">'+[['frost_lance','Frost Lance','on'],['ember_dart','Ember Dart','hov']].map(([id,n,k])=>'<div class="mk-c '+k+'" style="height:auto;flex-direction:column;gap:5px;padding:8px 4px;text-align:center"><img src="'+I[id]+'" style="width:40px;height:40px"><b style="font-size:14px">'+n+'</b></div>').join('')+'</div>';
 e.before(d); const t=[...menu.querySelectorAll('*')].find(x=>x.children.length===0&&/frost lance/i.test(x.textContent)&&!x.closest('.mk-c'));if(t)t.textContent='Primary';
 const r=menu.getBoundingClientRect();return [menu.className,r.x,r.y,r.width,r.height]},I);
await page.waitForTimeout(200);await page.screenshot({path:'/home/user/barpic/mock2.png'});return [box,m];'''
open('mock2.js','w').write(js)
