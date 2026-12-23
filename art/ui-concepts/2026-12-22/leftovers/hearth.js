/* The Great Hearth: burning monster Remains for Luck. The window is a close look into the firebox of the real Great Hearth (art/world/hearth,
   at 4 screen pixels to one drawn pixel), the fire stands as high as the server's fire is full, and an iron gauge on the jamb carries the
   Auto-burn mark. Everything src/shell/windows/hearth.js does today is here, by the same rules.
   REAL: the fire's arithmetic (src/core/inner-flame.js, copied below), the eight Remains the fire takes and their worth, Burn All taking every
   hero's bag and Storage, only what fits being taken, Auto-burn and Sell the Rest being refused while a hero hunts.
   STAND-INS: how much is held, the Hearth's Level, the height of the fire.
   NEW HERE: what a burn would add, shown before it is pressed. The page works it out with the same functions the server uses. */
const FL={dec:l=>80000-Math.floor(40000*(l-1)/98),room:l=>Math.floor(1500*1e6/FL.dec(l)),luck:h=>Math.floor(600*h/(h+25000)),
 worth:(n,b,top)=>Math.floor(n*1000/65/Math.pow(1.0035,Math.max(0,top-b))),
 burn(h,l,n,b,top){const sp=FL.room(l)-h;if(FL.worth(n,b,top)<=sp)return {u:n,m:FL.worth(n,b,top)};let lo=0,hi=n;while(hi-lo>1){const k=lo+hi>>1;FL.worth(k,b,top)<=sp?lo=k:hi=k}return {u:lo,m:FL.worth(lo,b,top)}}};
const ten=m=>{const d=Math.floor(m/100);return fmt(Math.floor(d/10))+'.'+d%10},pc=p=>'+'+(p/10).toFixed(1)+'%';
/* name, band, icon, who drops it (src/data/monsters.js through the item's own page) */
const REM={dragon_scale:['Dragon Scale',128,'Dragon Scales'],dragon_bones:['Dragon Bones',128],wraith_veil:['Wraith Veil',70,'Wraith Veils'],razor_claw:['Razor Claw',70,'Razor Claws'],bones:['Bones',24],big_bones:['Big Bones',24],bone_chips:['Bone Chips',24],grave_dust:['Grave Dust',24]};
/* per state: Hearth Level, fire, Auto-burn, Sell the Rest, [in bags by hero, in Storage] */
const FIRE={early:{l:1,h:0,keep:'off',sell:0,r:{bones:[[22,18,9,14],0],bone_chips:[[6,0,0,3],0]}},
 mid:{l:7,h:9000,keep:'two_thirds',sell:0,r:{bones:[[18,40,12,31],409],big_bones:[[6,0,0,0],0],bone_chips:[[0,64,22,0],128],grave_dust:[[31,0,0,65],0]}},
 late:{l:31,h:15600,keep:'full',sell:1,r:{razor_claw:[[14,0,22,9],0],bones:[[60,212,41,88],1739],big_bones:[[60,0,0,0],300],bone_chips:[[41,90,0,12],737],grave_dust:[[88,0,120,32],400]}}};
/* the name after a count, as the game writes it (itemNameFor) */
const many=(k,n)=>n===1?REM[k][0]:REM[k][2]||REM[k][0];
const HEARTH=WINDOWS.hearth={pick:null,view:'ready',said:'',
 reset(){const f=FIRE[scen];this.s=scen+this.view;this.l=f.l;this.h=this.view==='full'?FL.room(f.l):f.h;this.keep=f.keep;this.sell=f.sell;this.busy=0;this.r=this.view==='none'?{}:JSON.parse(JSON.stringify(f.r));this.pick=null;this.said='';this.show=this.h/FL.room(this.l)},
 held:o=>o[0].reduce((a,b)=>a+b,0)+o[1],
 list(){return Object.keys(REM).filter(k=>this.r[k]&&this.held(this.r[k])>0)},
 build(host){if(this.s!==scen+this.view)this.reset();clearInterval(this.t);const st=$('stage'),nar=st.classList.contains('nar'),sh=st.classList.contains('short'),W=nar?1180:1240,H=Math.min(st.clientHeight-56,sh?690:780);
  const w=HK.window({title:'The Great Hearth',w:W,h:H,cls:'shadow'}),o=el('div','cwin');o.id='gh';o.appendChild(w.win);host.appendChild(o);this.host=o;w.ctl.close.onclick=()=>{o.style.display='none'};
  w.body.style.left=w.body.style.right=w.body.style.top=(w.pad+2)+'px';w.body.style.bottom=(w.pad+8)+'px';const s=el('div','twocol');w.body.appendChild(s);
  const lw=(W-2*(w.pad+2)-372-16)>>2,lh=(H-2*w.pad-10)>>2;this.L=el('div','left');this.C=el('div','counter');s.append(this.L,this.C);
  const b=el('div','scene ghs');b.style.cssText=`width:${lw*4}px;height:${lh*4}px`;this.L.appendChild(b);this.B=b;this.scene(lw,lh);this.panel()},
 /* the firebox, the fire, the gauge */
 scene(w,h){const X0=178-(w>>1),Y0=372-h,c=el('canvas','pxc');c.width=w;c.height=h;c.style.cssText=`position:absolute;left:0;top:0;width:${w*4}px;height:${h*4}px`;this.B.appendChild(c);const x=c.getContext('2d'),r=(X,Y,W,H,k)=>{x.fillStyle=k;x.fillRect(X,Y,W,H)};
  const bg=el('canvas');bg.width=w;bg.height=h;const bx=bg.getContext('2d');{const g=bx.createLinearGradient(0,0,0,h*.4);g.addColorStop(0,'#141b28');g.addColorStop(1,'#2b3644');bx.fillStyle=g;bx.fillRect(0,0,w,h);const n=rn(63);for(let q=0;q<26;q++){bx.fillStyle=n()<.3?'#dfe4dc':'#77858e';bx.fillRect(n()*w|0,n()*h*.34|0,1,1)}}if(IMG.greath)bx.drawImage(IMG.greath,-X0,-Y0);const v=bx.createLinearGradient(0,0,0,h);v.addColorStop(0,'rgba(7,7,11,.62)');v.addColorStop(.45,'rgba(7,7,11,.24)');v.addColorStop(1,'rgba(7,7,11,.30)');bx.fillStyle=v;bx.fillRect(0,0,w,h);
  const F=IMG.hf_base,tmp=el('canvas');tmp.width=64;tmp.height=62;const tx=tmp.getContext('2d');let i=0;const gx=217-X0,gt=268-Y0,gb=342-Y0,gh=gb-gt;this.gy={gx,gt,gb,gh};
  const draw=()=>{const want=this.h/FL.room(this.l);this.show+=(want-this.show)*(Q.still?1:.16);if(Math.abs(want-this.show)<.004)this.show=want;const k=this.show;x.clearRect(0,0,w,h);x.drawImage(bg,0,0);
   /* the bed of coals is always there; the flames over it are as tall as the fire is full */
   const fx=146-X0,fy=282-Y0;if(k>.01&&F){/* the lit side walls glow with the fire, the burning wood keeps its size, only the flames over it grow */
    const sx=(i%8)*64,H=Math.round(38*(k>.995?1:.1+.8*k));tx.clearRect(0,0,64,62);tx.imageSmoothingEnabled=false;tx.globalAlpha=k;tx.drawImage(F,sx,0,5,62,0,0,5,62);tx.drawImage(F,sx+56,0,8,62,56,0,8,62);tx.globalAlpha=1;tx.drawImage(F,sx+5,38,51,24,5,38,51,24);tx.drawImage(F,sx+5,0,51,38,5,38-H,51,H);x.drawImage(tmp,fx,fy)}
   else{const n=rn(9);for(let q=0;q<46;q++){const X=fx+12+(n()*40|0),Y=fy+48+(n()*11|0);r(X,Y,3,2,'#17110f');r(X,Y,2,1,'#2b211d')}for(let q=0;q<9;q++){const X=fx+16+(n()*32|0),Y=fy+51+(n()*7|0),a=(i+q)%8<5;r(X,Y,1,1,a?'#a8441c':'#5a2412')}}
   const g=.10+.24*k,fl=1+.05*Math.sin(i*1.7);lit(x,178-X0,322-Y0,92*fl,g,'255,170,80');lit(x,178-X0,322-Y0,46*fl,g*.8,'255,190,100');
   /* the gauge: an iron strap with a tooth at every sixth, riveted to the jamb */
   r(gx-1,gt-3,9,gh+6,'#07080a');r(gx,gt-2,7,gh+4,'#2c3036');r(gx,gt-2,1,gh+4,'#4a505a');r(gx+6,gt-2,1,gh+4,'#1b1e22');r(gx+2,gt,3,gh,'#050607');const f=Math.round(gh*k);if(f){r(gx+2,gb-f,3,f,'#a8441c');r(gx+2,gb-f,1,f,'#f0a04a');r(gx+2,gb-f,3,1,'#ffe0a0')}
   for(let q=0;q<=6;q++){const Y=gb-Math.round(gh*q/6)-(q===6?0:1);r(gx+5,Y,q%2?1:3,1,q%2?'#8f7445':'#d8b46c')}r(gx+3,gt-2,1,1,'#b59658');r(gx+3,gb+1,1,1,'#b59658');
   const K={full:1,two_thirds:.667}[this.keep];if(K){const Y=gb-Math.round(gh*K);r(gx-6,Y-2,6,5,'#07080a');r(gx-5,Y-1,4,3,'#b59658');r(gx-5,Y-1,4,1,'#e6c986');r(gx-1,Y,2,1,'#e6c986')}
   i++};draw();if(!Q.still)this.t=setInterval(()=>{if(!c.isConnected)return clearInterval(this.t);draw()},125);
  /* the two marks the gauge is read by, and the Auto-burn mark's own name */
  for(const [n,k] of [['Full',1],['2/3',2/3],['1/3',1/3]]){const e=el('i','gm',n);e.style.left=(gx+10)*4+'px';e.style.top=(gb-Math.round(gh*k))*4-8+'px';this.B.appendChild(e)}
  const hit=el('div','ghit');hit.style.cssText=`left:${(gx-7)*4}px;top:${(gt-3)*4}px;width:64px;height:${(gh+6)*4}px`;HK.hover(hit,()=>HK.tipHtml({name:'Fire',sub:'The Great Hearth'},HK.tr('Fire',ten(this.h)+' / '+ten(FL.room(this.l)))+HK.tr('Rare Drop Chance',pc(FL.luck(this.h)))+HK.tr('Auto-burn',KEEPN[this.keep],'sub')));this.B.appendChild(hit);
  this.shelf()},
 /* what the party holds, laid out on the hearthstone */
 shelf(){const old=this.B.querySelector('.rems');if(old)old.remove();const s=el('div','rems');this.list().forEach(k=>{const n=this.held(this.r[k]),c=el('div','rem'+(k===this.pick?' on':''));c.append(HK.slot({icon:IC(hf+'items/'+k),size:60,q:n}),el('b',null,REM[k][0]));c.onclick=()=>{this.pick=k;this.said='';this.redo()};HK.hover(c,()=>this.tip(k));s.appendChild(c)});this.B.appendChild(s)},
 tip(k){const o=this.r[k];return HK.tipHtml({icon:IC(hf+'items/'+k),name:REM[k][0],sub:'Remains',gem:'#7d776c'},heroes().map(h=>o[0][h.i]?HK.tr(h.n,fmt(o[0][h.i])):'').join('')+(o[1]?HK.tr('Storage',fmt(o[1])):'')+HK.rule+HK.tr('Burned At','The Great Hearth','sub'))},
 redo(){this.shelf();this.C.innerHTML='';this.panel()},
 panel(){const C=this.C,room=FL.room(this.l),full=this.h>=room,li=this.list(),out=this.view==='hunting';if(!li.includes(this.pick))this.pick=li[0]||null;this.shelf();
  const p=el('div','pan scroll');p.style.paddingTop='2px';C.appendChild(p);
  const big=el('div','luck',`<b>${pc(FL.luck(this.h))}</b><span><i>Luck</i>Rare Drop Chance</span>`);HK.hover(big,()=>HK.tipHtml({name:'Luck',sub:'The Great Hearth'},HK.tr('Rare Drop Chance',pc(FL.luck(this.h)))+HK.tr('Applies To','Every hero')+HK.rule+'<p class="tl">Luck is set when a hunt begins. Burning Remains during a hunt counts toward the next one.</p>'));p.appendChild(big);
  const bar=HK.bar('job',this.h/room,full?`Fire Full \u00b7 ${ten(room)}`:`Fire ${ten(this.h)} / ${ten(room)}`);bar.classList.add('gbar');p.appendChild(bar);
  const rate=this.h*FL.dec(this.l)/1e6,br=HK.row('Burn Rate',`<span class="hint">${ten(rate)}/h per hero</span>`);HK.hover(br,()=>HK.tipHtml({name:'Burn Rate',sub:'The Great Hearth'},'<p class="tl">The fire burns down only while heroes hunt. It burns slower as the Hearth gains Levels.</p>'));
  const lv=HK.row('Hearth Level',`<span class="hint">${this.l}</span>`);HK.hover(lv,()=>HK.tipHtml({name:'Hearth Level '+this.l,sub:'The Great Hearth'},HK.tr('Fire Capacity',ten(room))+HK.tr('Highest Level','99','sub')+HK.rule+'<p class="tl">Rises as the fire burns down. Each Level holds more fire and burns it slower.</p>'));
  p.append(br,lv);
  const s=HK.sec('Remains');s.style.marginTop='10px';p.appendChild(s);const k=this.pick;let bn=null;
  if(k){const o=this.r[k],bags=o[0].reduce((a,b)=>a+b,0),n=bags+o[1],top=Math.max(...heroes().map(h=>h.lv));bn=FL.burn(this.h,this.l,n,REM[k][1],top);
   const hd=el('div','remh');hd.append(HK.slot({icon:IC(hf+'items/'+k)}),el('span',null,`<b>${REM[k][0]}</b><small>${o[1]&&bags?`${fmt(bags)} in bags, ${fmt(o[1])} in Storage`:o[1]?fmt(o[1])+' in Storage':fmt(bags)+' in bags'}</small>`));p.appendChild(hd);
   if(!full){p.append(HK.row('Adds to Fire',`<span class="good">${bn.m<100?'Under 0.1':'+'+ten(bn.m)}</span>`),HK.row('Luck After Burning',`<span class="good">${pc(FL.luck(this.h+bn.m))}</span>`));if(bn.u<n)p.append(HK.row('Kept',fmt(n-bn.u)))}}
  else p.appendChild(el('div','none','<b>No Remains</b><span>Dropped by monsters. Remains in bags and Storage appear here.</span>'));
  const a=HK.sec('Auto-burn');a.style.marginTop='10px';if(out)a.appendChild(el('small','cnt warn','Unavailable While Hunting'));p.appendChild(a);const seg=el('div','keep3');for(const q in KEEPN){const on=this.keep===q,m={full:1000,two_thirds:667,off:0}[q]*room/1000,b=el('div','kp'+(on?' on':out?' off':''),`<b>${KEEPN[q]}</b><span>${q==='off'?'Fire burns out':'Luck '+pc(FL.luck(m))}</span>`);b.onclick=()=>{if(out||on)return;this.keep=q;this.said='Auto-burn: '+KEEPN[q];if(q==='off')this.sell=0;this.redo()};seg.appendChild(b)}HK.hover(seg,()=>HK.tipHtml({name:'Auto-burn',sub:'While Hunting'},'<p class="tl">Remains that drop are burned until the fire reaches this mark. Bones are kept for runes and are burned only here.</p>'+(out?HK.rule+HK.tr('Status','Unavailable While Hunting','sub'):'')));p.appendChild(seg);
  const can=!out&&this.keep!=='off',ck=el('span','hk-chk'+(this.sell?' on':'')+(can?'':' off'),'<i></i>Sell the Rest');ck.onclick=()=>{if(!can)return;this.sell=this.sell?0:1;this.said='Sell the Rest: '+(this.sell?'On':'Off');this.redo()};HK.hover(ck,()=>HK.tipHtml({name:'Sell the Rest',sub:'While Hunting'},'<p class="tl">Remains the fire does not take are sold as they drop.</p>'+(this.keep==='off'?HK.rule+HK.tr('Requires','Auto-burn','sub'):out?HK.rule+HK.tr('Status','Unavailable While Hunting','sub'):'')));
  const cr=el('div','ckr');cr.appendChild(ck);p.appendChild(cr);
  /* the same Remains are the Hearthrise's fuel, one each (1613-hearth-fire-remains.sql, staged): its numbers stand in the Havora window too */
  const m={early:1,mid:3,late:4}[scen],hr=HK.sec('Hearthrise'),fu=HK.row('Fuel Required','<span class="hint">1,240</span>');hr.style.marginTop='10px';HK.hover(fu,()=>HK.tipHtml({name:`Fuel Required for +${13+3*m}% XP`,sub:'Hearthrise'},HK.tr('Each of the Remains','1 Fuel')+HK.tr('Daily Limit','1,452 per account')+HK.tr('Shared By','All players','sub')));p.append(hr,HK.row('Next XP Bonus',`+${13+3*m}%`),fu,HK.row('Next Hearthrise','3d 4h'));
  const f=el('div','cfoot');f.appendChild(el('div','said',this.said));const off=!k||full,b=HK.btn(!k?'Burn Remains':full?'Fire Is Full':this.busy?'Burning\u2026':`Burn ${fmt(bn.u)} ${many(k,bn.u)}`,{sel:!off&&!this.busy,off:off||this.busy,on:()=>this.burn(k,bn)});b.classList.add('wide');const ac=el('div','acts');ac.appendChild(b);f.appendChild(ac);C.appendChild(f)},
 burn(k,bn){if(this.busy||!bn.u)return;const o=this.r[k],n=this.held(o);this.busy=1;this.fly(k);let left=bn.u;for(let i=0;i<4;i++){const t=Math.min(left,o[0][i]);o[0][i]-=t;left-=t}o[1]-=left;this.redo();
  setTimeout(()=>{this.busy=0;this.h+=bn.m;if(FL.room(this.l)-this.h<16)this.h=FL.room(this.l);this.said=`Burned ${fmt(bn.u)} ${many(k,bn.u)}.`+(n-bn.u?` ${fmt(n-bn.u)} kept, the fire is full.`:'');if(win==='hearth'&&this.host.isConnected)this.redo()},Q.still?0:620)},
 /* the pick goes from the hearthstone into the fire, and the fire throws sparks */
 fly(k){if(Q.still)return;const im=el('img');im.src=IC(hf+'items/'+k);const s=this.B.querySelector('.rem.on')||this.B,a=s.getBoundingClientRect(),b=this.B.getBoundingClientRect(),z=b.width/this.B.offsetWidth||1;im.className='flyer';im.style.left=(a.left-b.left)/z+6+'px';im.style.top=(a.top-b.top)/z+6+'px';this.B.appendChild(im);requestAnimationFrame(()=>requestAnimationFrame(()=>{im.style.left='50%';im.style.top=(this.gy.gb-26)*4+'px';im.style.opacity=.15;im.style.transform='translateX(-50%) scale(.6)'}));setTimeout(()=>{im.remove();this.sparks()},520)},
 sparks(){const S=IMG.ghspark;if(!S||!this.B.isConnected)return;const c=el('canvas','pxc');c.width=75;c.height=65;c.style.cssText=`position:absolute;left:${this.B.offsetWidth/2-160}px;top:${(this.gy.gb-34)*4-120}px;width:300px;height:260px;pointer-events:none`;this.B.appendChild(c);const x=c.getContext('2d');let i=0;const t=setInterval(()=>{x.clearRect(0,0,75,65);if(i>=8){clearInterval(t);return c.remove()}x.drawImage(S,i++*75,0,75,65,0,0,75,65)},84)}};
const KEEPN={full:'Keep Full',two_thirds:'Keep 2/3',off:'Off'};
