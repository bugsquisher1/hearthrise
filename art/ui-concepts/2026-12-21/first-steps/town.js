/* The town behind the windows, and what Training, the Burning Tower and Settings share. Nothing here talks to a server. */
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.hash.slice(1));
const ST={scr:Q.get('screen')||'training',size:Q.get('size')||'fit',still:Q.has('still'),t:Q.get('state')||'ready',tab:Q.get('tab')||'',at:+Q.get('at')||0};
const CALM_DEV=matchMedia('(prefers-reduced-motion: reduce)').matches;let CALM=CALM_DEV;
const T_=()=>ST.still?(ST.at||1500):performance.now();
const DYE={Aldric:['#4f7a80','#5e1a1f','#8a6440','#2f2723'],Brannoc:['#c23a2a','#4f7a80','#8a6440','#2f2723']};
const TOWN={pages:{},tick:[]};
let W,H,hud,item;
const btn=(t,fn,o)=>{const b=el('button','pbtn'+(o&&o.wide?' wide':'')+(o&&o.sel?' sel':'')+(o&&o.off?' off':''),t);b.type='button';if(o&&o.off)b.disabled=true;b.onclick=fn;return b};
const link=(t,fn,cls)=>{const b=el('button','link'+(cls?' '+cls:''),t);b.type='button';b.onclick=fn;return b};
const row=(l,v,cls,tip)=>{const r=HK.row(l,v);if(cls)r.lastChild.className=cls;if(tip)HK.hover(r,()=>TIP(l,tip));return r};
const TIP=(n,body,icon,sub)=>HK.tipHtml({name:n,icon,sub:sub||'',color:'#efe6cf',px:1},`<div style="color:#cbc3b2;max-width:262px;white-space:normal">${body}</div>`);
const put=(host,...k)=>{k.forEach(x=>x&&host.appendChild(x));return host};
const div=(cls,...k)=>put(el('div',cls),...k);
/* a select in the kit's own metal: a button and the list it opens */
function pick(value,opts,cb,o){o=o||{};const w=el('div','pick'+(o.up?' up':'')),b=btn(`<span>${(opts.find(x=>x[0]===value)||opts[0])[1]}</span><i></i>`,e=>{e.stopPropagation();const was=w.classList.contains('open');closePicks();if(!was)w.classList.add('open')});b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-label',o.label||'');
 const l=el('div','list hk-panel');l.setAttribute('role','listbox');for(const [v,t,note] of opts){const x=el('button',v===value?'on':'',`<span>${t}</span>${note?`<small>${note}</small>`:''}`);x.type='button';x.setAttribute('role','option');x.setAttribute('aria-selected',v===value);x.onclick=()=>{closePicks();cb(v)};l.appendChild(x)}
 if(o.off){b.disabled=true;b.classList.add('off')}w.append(b,l);return w}
const closePicks=()=>document.querySelectorAll('.pick.open').forEach(p=>p.classList.remove('open'));
document.addEventListener('click',closePicks);
/* the plan a hunt, a climb and a descent share (src/shell/hunt-after.js): wait, the last job, or a skill at the yard */
const PLAN={v:'wait'};
const PLANS=[['wait','Wait in Town'],['job','Return to Work','Turnip Juice \u00d714'],['melee','Train Melee','2,700 gp/h'],['ranged','Train Ranged','1,300 gp/h'],['magic','Train Magic','1,100 gp/h'],['defense','Train Defense','2,500 gp/h']];
/* one drawn frame of art/town.png */
const spr=(x,k,n,X,Y,o)=>{const m=TOWN.meta[k];if(!m)return;const s=o&&o.img||TOWN.img,a=m.anchor;x.drawImage(s,(n%m.n)*m.w,m.y,m.w,m.h,Math.round(X-a[0]),Math.round(Y-a[1]),m.w,m.h)};
const fr=(k,now,ph)=>Math.floor(now*TOWN.meta[k].fps/1000+(ph||0));
/* ── the yard by day: the four heroes, the one in training at the helmed dummy ── */
const YARD={W:1100,H:700,z:2,ox:0,oy:0,DUM:[423,366]};
YARD.view=function(free){const z=YARD.z=Math.max(1,Math.floor(Math.min(W/560,H/350))),c=$('world');c.width=Math.ceil(W/z);c.height=Math.ceil(H/z);c.style.width=c.width*z+'px';c.style.height=c.height*z+'px';
 YARD.ox=Math.max(0,Math.min(YARD.W-c.width,Math.round(YARD.DUM[0]-8-free/2/z)));YARD.oy=Math.max(0,Math.min(YARD.H-c.height,Math.round(YARD.DUM[1]-20-H*.5/z)))};
YARD.draw=function(now){const c=$('world'),x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(TOWN.yard,-YARD.ox,-YARD.oy);const X=v=>v-YARD.ox,Y=v=>v-YARD.oy,[dx,dy]=YARD.DUM;
 const F=YARD.fight,far=F&&(F.skill==='ranged'||F.skill==='magic'),hx=dx-(far?104:33),loop=1600,q=now%loop,run=F&&F.on;
 const sh=(a,b)=>{x.fillStyle='rgba(40,22,8,.35)';x.fillRect(X(a)-13,Y(b)-1,26,4);x.fillRect(X(a)-9,Y(b)-2,18,7)};
 if(F){sh(hx,dy);const swing=run&&q<600;spr(x,swing?'outfit_berserker:attack:e':'outfit_berserker:idle:e',swing?Math.floor(q/100):fr('outfit_berserker:idle:e',now),X(hx),Y(dy));
  if(run){if(F.skill==='ranged'&&q>400&&q<620)spr(x,'fx_arrow_bronze',0,X(hx+22+(q-400)/220*66),Y(dy-22));if(F.skill==='magic'&&q>400&&q<620)spr(x,'fx_wand_bolt',0,X(hx+22+(q-400)/220*66),Y(dy-22));
   const hit=far?q-620:q-380;if(hit>=0&&hit<330)spr(x,F.skill==='magic'?'fx_wand_bolt_impact':'fx_hit_physical',Math.floor(hit/110),X(dx),Y(dy-22))}}
 YARD.pos=[(X(hx))*YARD.z,(Y(dy)-44)*YARD.z]};
/* ── pages ── */
function win(title,w,h,x){const o=HK.window({title,w,h,controls:['pin','minimize','close'],padX:30,padY:34});o.body.style.bottom='44px';o.win.classList.add('dwin');o.win.style.left=Math.round(x)+'px';o.win.style.top=Math.round(Math.max(26,(H-h)/2+6))+'px';for(const k in o.ctl){o.ctl[k].setAttribute('role','button');o.ctl[k].setAttribute('aria-label',o.ctl[k].title)}hud.appendChild(o.win);return o}
/* the Hearth on the left of a window that stands to the right, the party at its fire */
function hearth(w){const z=Math.max(1,Math.floor(Math.min(W/640,H/360))),x=Math.round(W-w-(W<=1500?W*.022:W*.05));SC.flag=false;SC.view(W,H,z,800,590,x/2,H*.6);SC.want=1;const D=[['berserker',778,'Aldric'],['knight',822,'Brannoc'],['dawnward',742],['sweeps_coat',860]];SC.figs=D.map(([who,a,n],i)=>SC.fig({who,x:a,y:i<2?694:702,clip:'idle:n',ph:i*1.3,dyes:n?DYE[n]:null}));return x}
function draw(){const st=$('stage');if(ST.size==='fit'){document.body.classList.remove('fix');st.style.width=st.style.height='';W=innerWidth;H=innerHeight}else{document.body.classList.add('fix');[W,H]=ST.size.split('x').map(Number);st.style.width=W+'px';st.style.height=H+'px'}
 const keep=[...document.querySelectorAll('[data-keep]')].map(e=>[e.dataset.keep,e.scrollTop]);
 hud.innerHTML='';$('names').innerHTML='';$('tip').style.display='none';TOWN.tick=[];TOWN.pages[ST.scr].draw();
 for(const [k,v] of keep){const e=document.querySelector(`[data-keep="${k}"]`);if(e)e.scrollTop=v}review();
 const f=ST.focus&&document.querySelector(ST.focus);if(f)f.focus();ST.focus=''}
function review(){const b=$('bar');b.innerHTML='';const line=(l,opts,cur,fn)=>{b.appendChild(el('span',null,l));const d=el('div');for(const [v,t] of opts){const x=el('button',v===cur?'on':'',t);x.onclick=()=>fn(v);d.appendChild(x)}b.appendChild(d)};
 line('Window',[['training','Training'],['tower','Burning Tower'],['settings','Settings']],ST.scr,v=>{ST.scr=v;ST.t='ready';ST.tab='';draw()});const P=TOWN.pages[ST.scr];
 if(P.states)line('State',P.states(),ST.t,v=>{ST.t=v;if(P.reset)P.reset();draw()});
 line('Size',[['fit','Window'],['1366x768','1366\u00d7768'],['1920x1080','1920\u00d71080']],ST.size,v=>{ST.size=v;draw()});
 b.appendChild(el('span'));b.appendChild(div('',el('span',null,'Prototype. Nothing here is sent or saved. New marks a setting the live game does not have yet.')))}
TOWN.start=async function(){await HK.boot({art:'../'});hud=$('hud');item=id=>ROOT+'assets/icons-bundle/pixel/items/'+id+'.png';TOWN.ui=window.TOWN_UI||ROOT+'assets/ui/tower/';document.documentElement.style.setProperty('--tw',`url(${TOWN.ui})`);
 for(const n of ['chimney','landings','ticks','firebox','fire','chest','chest-smoke','embers','heads',...['bronze','silver','gold','platinum'].flatMap(m=>['chest-open-'+m,'chest-column-'+m])])document.documentElement.style.setProperty('--u-'+n,`url(${new URL(TOWN.ui+n+'.png',location.href)})`);
 await SC.boot('art/');TOWN.shaftArt=n=>window.SHAFT_ART?window.SHAFT_ART[n]:`art/shaft-${n}.png`;TOWN.keepArt=window.SHAFT_ART?window.SHAFT_ART.keep:'art/keepers.png';TOWN.shaft=window.SHAFT_META||await fetch('art/shaft.json').then(r=>r.json());[TOWN.img,TOWN.yard]=await Promise.all([load('art/town.png'),load('art/yard.png')]);TOWN.meta=window.TOWN_META||await fetch('art/town.json').then(r=>r.json());
 if(Q.get('rev')==='0')$('rev').style.display='none';$('revT').onclick=()=>$('rev').classList.toggle('shut');
 addEventListener('resize',()=>ST.size==='fit'&&draw());for(const k in TOWN.pages)if(TOWN.pages[k].boot)await TOWN.pages[k].boot();await document.fonts.ready;draw();
 const loop=()=>{const n=CALM?1500:T_();if(ST.scr==='training')YARD.draw(n);else SC.draw(n);TOWN.tick.forEach(f=>f(n,T_()));if((!CALM||ST.scr==='settings')&&!ST.still)requestAnimationFrame(loop);else setTimeout(loop,200)};loop();window.READY=true};
