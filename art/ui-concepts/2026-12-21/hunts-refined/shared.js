/* Taken from ../depth/index.html (the approved Hunting Depth prototype): the backdrop, the faces, the Hunting Depth section and the guide's frame. */
/* ── backdrop ── */
const WB={};
function world(){/* the hunt itself is drawn by momentView */const c=$('world'),st=$('stage');c.width=st.clientWidth;c.height=st.clientHeight;const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.fillStyle='#0b0a0c';x.fillRect(0,0,c.width,c.height);
 if(WB.img){const s=Math.max(1,Math.ceil(Math.max(c.width/WB.img.width,c.height/WB.img.height)));const w=WB.img.width*s,h=WB.img.height*s;x.drawImage(WB.img,Math.round((c.width-w)/2),Math.round((c.height-h)/2),w,h)}
 x.fillStyle='rgba(6,5,7,.72)';x.fillRect(0,0,c.width,c.height)}
function bust(sh){const r=sh.rows['idle:s'],t=el('canvas');t.width=t.height=sh.fw;const tx=t.getContext('2d');tx.drawImage(sh.img,0,r.row*sh.fh,sh.fw,sh.fh,0,0,sh.fw,sh.fh);const d=tx.getImageData(0,0,sh.fw,sh.fh).data;let top=0,a=sh.fw,b=0;
 search:for(let y=0;y<sh.fh;y++)for(let X=0;X<sh.fw;X++)if(d[(y*sh.fw+X)*4+3]>40){top=y;break search}
 for(let y=top;y<top+12;y++)for(let X=0;X<sh.fw;X++)if(d[(y*sh.fw+X)*4+3]>40){a=Math.min(a,X);b=Math.max(b,X)}
 const c=el('canvas');c.width=c.height=20;const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(t,Math.round((a+b)/2)-10,top-2,20,20,0,0,20,20);return c}
/* ── Hunting Depth ── */
const X=n=>n.toFixed(2)+'×';
const DROWS=[['Enemy Strength','pack','Health and damage of a full pack'],['XP per Kill','xp',''],['Gold per Kill','gold',''],['Loot Chance','loot',''],['Rare Loot Chance','rare','Chance of Rare and Very Rare equipment']];
/* what this party is paid at a Depth over Depth 1: XP and gold are summed over its heroes, each at its own Level */
const dval=(g,k,d)=>{const D=DEPTH_DATA[g.id],b=D.by[SC().heroes.length];if(k!=='xp'&&k!=='gold')return D.u[b[k]][d-1];const L=Object.keys(b[k]).map(Number);let p=0,q=0;for(const h of SC().heroes){const [i,w]=b[k][Math.max(L[0],Math.min(L[L.length-1],h.lv))];p+=w*D.u[i][d-1];q+=w}return p/q};
const PREVIEW='Preview the rewards and enemy strength at this Depth. Your party’s starting Depth is determined automatically.';
const depthTip=(g,d,pre)=>HK.tipHtml({name:'Depth '+d+'/20',sub:'Compared with Depth 1'+(d===20?' · Final Depth':'')},DROWS.map(([l,k])=>HK.tr(l,X(dval(g,k,d)))).join('')+(pre?HK.rule+`<div style="white-space:normal;max-width:250px">${PREVIEW}</div>`:''));
function dtable(g,W,left,rows){const t=el('div','dt num');t.style.gridTemplateColumns=`${left}px repeat(3,1fr)`;t.style.width=W+'px';t.append(el('span','l h',''),...[1,10,20].map(d=>el('span','h','Depth '+d)));
 for(const [l,k,tip] of rows){const a=el('span','l',l);if(tip)HK.hover(a,()=>HK.tipHtml({name:l},`<div style="white-space:normal;max-width:220px">${tip}, compared with Depth 1.</div>`));t.append(a,...[1,10,20].map((d,i)=>el('span',['b','','g'][i]+(k==='pack'?' es':''),X(dval(g,k,d)))))}return t}
const LEFT=()=>$('stage').classList.contains('nar')?104:118;
function featured(g){return SHEETS['f:'+g.id]?Promise.resolve(SHEETS['f:'+g.id]):FEAT[g.id]().then(s=>SHEETS['f:'+g.id]=cutSprite(s))}
let selD=0;
const howBtn=()=>{const q=HK.btn('Depth Guide',{on:()=>setGuide(!guide)});q.classList.add('sm');if(guide)q.classList.add('act');return q};
const RULE='Every hunting ground has 20 Depths. Your party automatically advances when fights go well and retreats when overwhelmed. Deeper hunts bring stronger enemies and greater rewards.';
const BASE='Depth 1 is the baseline, shown as 1.00×. A value of 1.50× is 50% more than at Depth 1.';
/* a ground hunted before says where this party stands; the rule itself is then in the hover and the Depth Guide */
function intro(g,r){const s=r&&DEPTH_DATA[g.id]?DEPTH_DATA[g.id].from[r.last-1]:1,p=el('p','dintro',r?`Your last hunt ended at Depth ${r.last}. Your party will return at Depth ${s} and advance automatically.`:RULE);if(r)HK.hover(p,()=>HK.tipHtml({name:'Hunting Depth'},wide(RULE,270)));return p}
/* the picture's size: whole art pixels, two or three screen pixels each, as tall as the window has room for */
const sceneBox=()=>{const c=$('stage').classList;return c.contains('big')?[3,112]:c.contains('mid')?[2,104]:c.contains('short')?[2,pick&&rec(pick)?56:62]:[2,70]};
const reached=g=>{const r=rec(g);return !!(r&&r.deep===20&&recMode==='full')};
function depthSection(b,g){const r=rec(g);const hd=el('div','secrow');hd.append(HK.sec('Hunting Depth'),howBtn());b.append(hd,intro(g,r));
 if(!DEPTH_DATA[g.id]){b.appendChild(el('div','note','This ground is not open yet.'));return}
 const W=Math.floor((b.clientWidth-4)/2)*2,short=$('stage').classList.contains('short'),slot=el('div');slot.style.height=sceneBox()[0]*sceneBox()[1]+'px';if(!short||!warning(g))b.appendChild(slot);/* on a small screen a warning takes the picture's place; the guide still shows it */
 const draw=sp=>{if(slot.isConnected){const [k,h]=sceneBox(),c=depthScene(Math.floor(W/k)*2,{ground:g.id,left:Math.round(W*.26)*2/k,h,sprite:sp,pay:[1,10,20].map(d=>dval(g,'loot',d))});c.style.width=c.width*k+'px';c.style.height=c.height*k+'px';slot.replaceChildren(c)}};draw(null);featured(g).then(draw).catch(()=>{});
 const start=r?DEPTH_DATA[g.id].from[r.last-1]:1,sel=selD||start,deep=r&&recMode==='full'?r.deep:0,t=el('div','trip num'),cell=(l,v,ic,c)=>t.appendChild(el('div',c||'',`<img src="${ic[0]}" style="--h:${ic[1]}px">${l}<b>${v}/20</b>`));
 if(r){cell('Last Depth',r.last,[PIN(),10]);if(deep)cell('Deepest Reached',deep,[PENNANT(),16])}cell('Starting Depth',start,[EMB(),16],'nx');if(!r)t.classList.add('one');t.style.gridTemplateColumns=`repeat(${t.children.length},1fr)`;b.appendChild(t);
 const read=el('div','read num'),say=el('div','psay'),show=d=>{read.innerHTML=`<span>Multipliers<b>Depth ${d}</b></span>`+DROWS.map(([l,k],i)=>`<span>${['Enemy Strength','XP per&nbsp;Kill','Gold per&nbsp;Kill','Loot Chance','Rare Loot Chance'][i]}<b>${X(dval(g,k,d))}</b></span>`).join('');
  say.className='psay'+(d===start?'':' on');say.innerHTML=d===start?'Select a Depth to preview its difficulty and rewards.':`<b>Preview Only</b> The hunt still starts at Depth ${start}.`};show(sel);
 HK.hover(read,()=>HK.tipHtml({name:'Depth Multipliers',sub:'Compared with Depth 1'},'<div style="white-space:normal;max-width:240px">'+BASE+' Enemy Strength is the Health and damage of a full pack.</div>'));
 const bar=depthBarLive(W,{start,deep:deep===20?0:deep,last:r?r.last:0,sel:selD,end:deep===20,tip:d=>depthTip(g,d,true),over:h=>show(h||sel),pick:d=>{selD=selD===d||d===start?0:d;page()}});b.appendChild(bar);
 const bw=bar.firstChild.width*2,en=el('div','dends');en.style.width=bw+'px';for(const d of [1,5,10,15,20]){const q=el('span',null,d);q.style.left=(d-.5)*bw/20+'px';en.appendChild(q)}b.append(en,say,read)}
/* ── the guide: an open book over the ground list and the map, in the Hunts window itself. The ground's own column stays ── */
let guide=false;
function setGuide(v){guide=v;if(v&&pick){const r=rec(pick),D=DEPTH_DATA[pick.id];if(!D){guide=false;return}cmpA=r?D.from[r.last-1]:1;cmpB=r?Math.max(cmpA+1,r.deep):20}page();guideView();revSync()}
function guideView(){const old=$('guide');if(old)old.remove();W.win.classList.toggle('reading',!!guide&&!!pick);if(!guide||!pick)return;
 const br=W.win.getBoundingClientRect(),pr=$('page').getBoundingClientRect(),lr=$('ledgerc').getBoundingClientRect(),o=el('div');o.id='guide';o.style.left=(lr.left-br.left-10)+'px';o.style.top=(lr.top-br.top-8)+'px';o.style.width=(pr.left-lr.left-2)+'px';o.style.height=(lr.height+16)+'px';if(lr.height>700)o.classList.add('lg');W.win.appendChild(o);HK.onPaper=true;
 const lt=el('div','ltabs');for(const [k,t] of GTABS){const s=el('span',k===gtab?'sel':'',t);s.onclick=()=>{gtab=k;guideView()};lt.appendChild(s)}const back=HK.btn('Return to Map',{on:()=>setGuide(false)});back.id='toMap';
 const sh=el('div','sheet'),cv=el('canvas');sh.appendChild(cv);o.append(sh,lt,back);const B=drawSpread(cv,sh.clientWidth&~1,sh.clientHeight&~1);
 const cw=Math.min(B.mid-B.px0-38,B.px1-B.mid-44)&~1;guideBlocks(pick,cw,sh.clientHeight-B.py0-42).forEach((c,i)=>{const q=el('div','pgx');q.style.cssText=`left:${i?B.mid+26:B.px0+16}px;top:${B.py0+14}px;width:${cw}px;bottom:24px`;q.appendChild(c);sh.appendChild(q)})}
let PINU=null,EMBU=null;const PIN=()=>PINU||(PINU=px(5,5,r=>{r(2,0,1,1,'#e8dfc6');r(1,1,3,1,'#e8dfc6');r(0,2,5,2,'#e8dfc6');r(0,4,5,1,'#9c9484')})),EMB=()=>EMBU||(EMBU=px(6,8,r=>{r(0,1,6,7,'#050607');r(1,2,4,5,'#ffd994');r(1,2,4,2,'#fff0c4')}));
let PEN=null;const PENNANT=()=>PEN||(PEN=px(6,8,r=>{r(0,0,1,8,'#d8b46c');r(1,1,5,4,'#b03a22');r(1,1,5,1,'#d5573a');r(5,2,1,2,'#17191c')}));
/* the hunt plate's Depth: hover reads the multipliers, a click opens the guide and ends the glow. glow: 'adv', 'ret' or '' (once an account each) */
function depthCell(g,d,glow,open){const c=el('div','c dcell',`<span class="lbl">Depth</span><span class="v num">${d} / 20</span>`);if(glow){c.classList.add(glow);setTimeout(()=>c.classList.remove('adv','ret'),12800)}HK.hover(c,()=>depthTip(g,d));c.onclick=()=>{c.classList.remove('adv','ret');$('tip').style.display='none';open()};return c}
