import base64,json
P='/home/user/hearthrise/assets/icons-bundle/pixel/abilities/'
u=lambda f:'data:image/png;base64,'+base64.b64encode(open(f,'rb').read()).decode()
I={'frost_lance':u(P+'frost_lance.png'),'fireball':u(P+'fireball.png'),'hoarfrost':u(P+'hoarfrost.png'),'arcane_barrier':u(P+'arcane_barrier.png'),**{k:u('icons/%s.png'%k) for k in('ember_dart','hailfall','banked_coals','hush')}}
js='''const I=%s;
await page.evaluate((I)=>{
 const st=document.createElement('style');st.textContent=`
 .mk-row{display:grid;grid-template-columns:92px 1fr 1fr;align-items:center;gap:8px;padding:6px 10px 6px 8px;border-bottom:1px solid rgba(255,255,255,.06)}
 .mk-type{font:600 13px/1.2 var(--mk-f);letter-spacing:.05em;color:#b99a62;font-variant:small-caps;font-size:15px}
 .mk-c{display:flex;gap:10px;align-items:center;padding:5px 8px;height:44px;position:relative;color:#a9a294;border:0;background:none;text-align:left}
 .mk-c img{width:32px;height:32px;image-rendering:pixelated;opacity:.62}
 .mk-c b{font-weight:500;font-size:16px;line-height:1.1;display:block;color:#cfc8b8}.mk-c small{font-size:13px;color:#8f897c;display:block;margin-top:2px}
 .mk-c.on{background:linear-gradient(90deg,rgba(228,160,60,.20),rgba(228,160,60,.03));box-shadow:inset 0 -2px 0 #e9a13b}.mk-c.on img{opacity:1}.mk-c.on b{color:#f0cf7e}
 .mk-c.hov{box-shadow:inset 0 0 0 1px #8a6a3a}.mk-c.hov img{opacity:1}.mk-c.hov b{color:#fff}
 .mk-c.lock img{filter:grayscale(1) brightness(.55)}.mk-c.lock b{color:#7d776b}
 .mk-h{display:grid;grid-template-columns:92px 1fr 1fr;gap:8px;padding:4px 10px 2px 8px;color:#8f897c;font-size:14px}
 .mk-d h4{margin:0;font-size:19px;color:#f1ead8;font-weight:600}.mk-d .t{display:flex;gap:10px;align-items:center;margin-bottom:8px}.mk-d .t img{width:40px;height:40px;image-rendering:pixelated}.mk-d .t span{color:#b99a62;font-size:14px}
 .mk-d dl{margin:0;border-top:1px solid rgba(255,255,255,.1);padding-top:8px;display:grid;grid-template-columns:1fr auto;gap:7px 10px;font-size:15px;color:#b7b0a1}.mk-d dd{margin:0;color:#f1ead8;font-weight:600;text-align:right}.mk-d dd.dn{color:#e07a6a}.mk-d dd.up{color:#8fd07a}
 .mk-sw{margin-top:12px}`;document.head.append(st);
 const pick=document.querySelector('.ca-pick'),well=pick.querySelector('.ca-well'),det=[...pick.children].find(x=>x!==well);
 const c=(id,n,s,k)=>'<div class="mk-c '+(k||'')+'"><img src="'+I[id]+'"><span><b>'+n+'</b><small>'+s+'</small></span></div>';
 const row=(t,a,b)=>'<div class="mk-row"><span class="mk-type">'+t+'</span>'+a+b+'</div>';
 well.innerHTML='<div>'+row('Primary',c('frost_lance','Frost Lance','Ice Rune','on'),c('ember_dart','Ember Dart','Fire Rune','hov'))
  +row('Area',c('fireball','Fireball','Fire Rune','on'),c('hailfall','Hailfall','Ice Rune'))
  +row('Control',c('hoarfrost','Hoarfrost','Ice Rune'),c('banked_coals','Ember Bed','Fire Rune','on'))
  +row('Protection',c('arcane_barrier','Arcane Barrier','Earth Rune','on'),c('hush','Hush','Requires Magic 60','lock'))+'</div>';
 det.innerHTML='<div class="mk-d"><div class="t"><img src="'+I.ember_dart+'"><div><h4>Ember Dart</h4><span>Primary</span></div></div><dl><dt>Element</dt><dd>Fire</dd><dt>Mana Cost</dt><dd>20</dd><dt>Cooldown</dt><dd>6 s</dd><dt>Direct Damage</dt><dd class="dn">−46%%</dd><dt>Burn</dt><dd class="up">6 s</dd><dt>Counter on Bar</dt><dd class="dn">None</dd></dl></div>';
 const w=document.querySelector('.ca-warn');if(w)w.textContent='';
},I);
await page.waitForTimeout(300);await page.screenshot({path:'/home/user/barpic/mock1.png'});return 'ok';'''%json.dumps(I)
open('mock1.js','w').write(js)
