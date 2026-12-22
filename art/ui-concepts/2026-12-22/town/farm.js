/* The Farm: the party's field seen from above. Each plot is a soil bed with its real crop art, and a board under it that says what
   grows and how long is left. The right side holds the picked plot, or the whole field in one press.
   Functions and rules follow src/shell/windows/farm.js, farm-tend.js, src/core/farm.js and src/data/gathering.js at v0.3.35. */
/* crop: hours, tries a harvest, items a try, Farming XP a try, soil grade, what it makes, harvests a vine gives in all */
const CROP={turnip:['Turnip',4,[2,4],146,336,1,'Turnip Juice','+96 mana'],carrot:['Carrot',6,[2,4],83,504,2,'Carrot Juice','+168 mana'],wheat:['Wheat',8,[3,5],1,756,2],potato:['Potato',10,[2,4],1,1050,2],
 tomato:['Tomato',8,[2,3],47,1470,3,'Tomato Juice','+300 mana',5],pumpkin:['Pumpkin',14,[1,2],36,2520,4,'Pumpkin Cider','+384 mana'],goldenroot:['Goldenroot',16,[1,3],27,3570,4,'Goldenroot Tea','+528 mana'],
 emberfruit:['Emberfruit',18,[1,2],22,5040,5,'Emberfruit Cordial','+648 mana',5],moonbloom:['Moonbloom',22,[1,2],1,7140,5]};
const SOIL=[null,null,[510,5,'Carrot, Wheat, Potato'],[5000,15,'Tomato'],[25000,25,'Pumpkin, Goldenroot'],[100000,45,'Emberfruit, Moonbloom']];
const HOMES=[['Cottage',2],['House',4],['Farmstead',6],['Manor',8],['Keep',10],['Castle',12]];
/* the pixel carrot reads as a seedling, so the painted one stands in here */
const cropIc=c=>c==='carrot'?hf+'food/carrot':pi+c;
const seedOf=c=>SEED.find(s=>s.id===c+'_seed');
const cropLeft=p=>{const r=CROP[p.crop][1]-p.g;return r<=0?0:2*p.w>=r?r/2:r-p.w};
const hm=h=>{const m=Math.max(1,Math.round(h*60));return m<60?m+'m':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'')};
const stageOf=p=>{const f=p.g/CROP[p.crop][1];return f>=1?3:f>.62?2:f>.3?1:0};
const range=(c,k)=>{const [a,b]=CROP[c][2];return fmt(a*CROP[c][k])+'\u2013'+fmt(b*CROP[c][k])};
const FARM=WINDOWS.farm={pick:null,seed:null,all:false,said:'',tendWith:null,
 plots(){return HOMES[ST.home][1]+ST.garden},
 build(host){const st=$('stage'),nar=st.classList.contains('nar'),sh=st.classList.contains('short');while(ST.plots.length<this.plots())ST.plots.push(null);
  const W=nar?1180:1240,H=Math.min(st.clientHeight-56,sh?690:780);const w=HK.window({title:'Farm',w:W,h:H,cls:'shadow'}),o=el('div','cwin');o.id='farm';o.appendChild(w.win);host.appendChild(o);this.host=o;w.ctl.close.onclick=()=>{o.style.display='none'};
  w.body.style.left=w.body.style.right=w.body.style.top=(w.pad+2)+'px';w.body.style.bottom=(w.pad+8)+'px';
  const s=el('div','twocol');w.body.appendChild(s);this.lw=W-2*(w.pad+2)-372-16;this.lh=H-2*w.pad-10;this.L=el('div','left');this.C=el('div','counter');s.append(this.L,this.C);this.field();
  const p=ST.plots[this.pick];this.pick!=null&&this.pick<ST.plots.length?(p?this.plot(p):this.sow()):this.tend();
  const sc=this.L.querySelector('.scroll');if(sc){sc.scrollTop=this.top||0;sc.onscroll=()=>this.top=sc.scrollTop}},
 /* ── the field ── */
 field(){const BW=74,BH=48,cols=4,gx=Math.floor((this.lw/2-14-cols*BW)/(cols+1)),head=54,rowH=BH+21,n=ST.plots.length,next=ST.home<5,fit=Math.max(1,Math.floor((this.lh/2-head-4)/rowH))*cols;
  /* the ground later deeds dig, two plots a deed, as far as the window reaches */
  const later=[];for(let t=ST.home+1;t<HOMES.length;t++)for(let k=HOMES[t-1][1];k<HOMES[t][1];k++)later.push(t);const lots=later.slice(0,Math.max(next?1:0,fit-n)),total=n+lots.length,rows=Math.ceil(total/cols);
  const box=el('div','scroll scene');box.style.height=this.lh+'px';const h=Math.max(this.lh/2,head+rows*rowH+8)|0,wd=(this.lw/2-(h*2>this.lh?6:0))|0;const f=el('div');f.style.cssText=`position:relative;width:${wd*2}px;height:${h*2}px`;box.appendChild(f);this.L.appendChild(box);
  const at=i=>[gx+(i%cols)*(BW+gx)+4,head+Math.floor(i/cols)*rowH];
  f.appendChild(pxCanvas(wd,h,(r,x)=>{const t=IMG.till,rnd=rn(77);if(t)for(let Y=0;Y<h;Y+=32)for(let X=0;X<wd;X+=32)x.drawImage(t,64,32,32,32,X,Y,32,32);
   x.fillStyle='rgba(16,20,12,.42)';x.fillRect(0,0,wd,h);
   /* the back of the field: a fence with the tools of the trade against it */
   for(let X=-6;X<wd;X+=40)IMG.fence2&&x.drawImage(IMG.fence2,X,2);const put=(k,X,Y)=>IMG[k]&&x.drawImage(IMG[k],X|0,Y|0);
   put('well',10,6);put('cans',wd*.27,14);put('sacks',wd*.40,17);put('scare',wd*.52,8);put('rake',wd*.66,18);put('wagon',wd*.77,14);put('trough',wd-46,12);
   ST.plots.forEach((p,i)=>{const [X,Y]=at(i),wet=p&&p.w>0;r(X-2,Y-2,BW+4,BH+4,'#120c07');r(X-1,Y-1,BW+2,BH+2,'#5a3f26');r(X-1,Y-1,BW+2,1,'#7d5a37');r(X-1,Y+BH,BW+2,1,'#33210f');for(const c of [[X-2,Y-2],[X+BW-1,Y-2],[X-2,Y+BH-1],[X+BW-1,Y+BH-1]])r(c[0],c[1],3,3,'#8a6039');
    x.save();x.beginPath();x.rect(X,Y,BW,BH);x.clip();if(t)for(let yy=0;yy<BH;yy+=32)for(let xx=0;xx<BW;xx+=32)x.drawImage(t,0,96,32,32,X+xx,Y+yy,32,32);x.restore();
    if(wet){x.fillStyle='rgba(16,24,34,.42)';x.fillRect(X,Y,BW,BH);for(let k=0;k<9;k++){const a=X+3+(rnd()*(BW-8)|0),b=Y+3+(rnd()*(BH-6)|0);r(a,b,3,1,'#4f6d86');r(a+1,b,1,1,'#9fc0d2')}}
    x.fillStyle='rgba(0,0,0,.35)';x.fillRect(X,Y,BW,2);x.fillRect(X,Y,1,BH);
    if(p){const im=IMG['c_'+p.crop+'_'+stageOf(p)];if(im)for(let k=0;k<6;k++){const cx=X+13+(k%3)*24,cy=Y+20+Math.floor(k/3)*21;x.fillStyle='rgba(0,0,0,.35)';x.fillRect(cx-6,cy,12,2);x.drawImage(im,Math.round(cx-im.width/2),Math.round(cy+3-im.height))}
     if(!p.g||p.g<CROP[p.crop][1])return;const g=x.createRadialGradient(X+BW/2,Y+BH/2,4,X+BW/2,Y+BH/2,44);g.addColorStop(0,'rgba(255,196,96,.26)');g.addColorStop(1,'rgba(255,170,60,0)');x.fillStyle=g;x.fillRect(X,Y,BW,BH)}});
   lots.forEach((t,j)=>{const [X,Y]=at(n+j);x.globalAlpha=t===ST.home+1?1:.45;for(let k=0;k<BW;k+=6){r(X+k,Y,3,1,'#b9a77d');r(X+k,Y+BH-1,3,1,'#b9a77d')}for(let k=0;k<BH;k+=6){r(X,Y+k,1,3,'#b9a77d');r(X+BW-1,Y+k,1,3,'#b9a77d')}for(const c of [[X-1,Y-4],[X+BW-2,Y-4],[X-1,Y+BH-5],[X+BW-2,Y+BH-5]]){r(c[0],c[1],3,8,'#120c07');r(c[0],c[1],2,7,'#8a6039')}x.globalAlpha=1});
   /* the front of the field: gate, barrel and beds not yet dug */
   const low=head+rows*rowH+4;if(h-low>40){for(let X=-6;X<wd;X+=40)if(Math.abs(X+20-wd/2)>34)IMG.fence2&&x.drawImage(IMG.fence2,X,h-38);put('gate',wd/2-21,h-39);put('barrel',14,h-50);put('pile',wd-62,h-46)}
   const v=x.createLinearGradient(0,0,0,h);v.addColorStop(0,'rgba(5,6,8,.35)');v.addColorStop(.16,'rgba(5,6,8,0)');v.addColorStop(1,'rgba(5,6,8,.12)');x.fillStyle=v;x.fillRect(0,0,wd,h)}));
  ST.plots.forEach((p,i)=>{const [X,Y]=at(i),l=p?cropLeft(p):0,rd=p&&!l;const b=el('div','bed'+(this.pick===i?' pick':'')+(rd?' ready':''));b.style.cssText=`left:${X*2-4}px;top:${Y*2-4}px;width:${BW*2+8}px;height:${BH*2+34}px`;
   b.appendChild(el('span','bd',`<b>${p?CROP[p.crop][0]:'Empty'}</b><em>${!p?'Plant':rd?'Ready':hm(l)}</em>`+(p&&!rd?`<u style="width:${Math.round(p.g/CROP[p.crop][1]*100)}%"></u>`:'')));if(p&&p.w>0)b.appendChild(el('i','drop'));
   b.onclick=()=>{this.pick=this.pick===i?null:i;this.said='';build()};HK.hover(b,()=>p?HK.tipHtml({icon:IC(cropIc(p.crop)),px:true,name:CROP[p.crop][0],sub:'Plot '+(i+1)},(rd?HK.tr('Harvest','Ready'):HK.tr('Ready In',hm(l)))+(p.w>0?HK.tr('Water Remaining',hm(p.w)):'')+HK.tr('Planted By',heroes()[p.by].n,'sub')):HK.tipHtml({name:'Empty Plot',sub:'Plot '+(i+1)},HK.tr('Left-click','Choose a Seed','sub')));f.appendChild(b)});
  lots.forEach((t,j)=>{const [X,Y]=at(n+j),b=el('div','bed ghost'+(t>ST.home+1?' far':''));b.style.cssText=`left:${X*2-4}px;top:${Y*2-4}px;width:${BW*2+8}px;height:${BH*2+34}px`;b.innerHTML=`<span class="bd"><b>${HOMES[t][0]} Deed</b></span>`;b.onclick=()=>{win='house';WINDOWS.house.pick='deed';build()};HK.hover(b,()=>HK.tipHtml({name:HOMES[t][0]+' Deed',sub:'House Upgrade'},HK.tr('Farm Plots',HOMES[t-1][1]+' \u2192 '+HOMES[t][1])+HK.tr('Left-click','Open House','sub')));f.appendChild(b)})},
 head(){const p=el('div','pan scroll');this.C.appendChild(p);p.style.paddingTop='0';return p},
 foot(){const p=el('div','cfoot');this.C.appendChild(p);return p},
 /* ── the whole field in one press: the bill first, then the button ── */
 bill(){const same=this.tendWith==null,b={harvest:[],plant:{},water:[],empty:[],skip:0,xp:[0,0]};let gold=0,have={},buy={};
  ST.plots.forEach((p,i)=>{const rd=p&&!cropLeft(p);if(rd)b.harvest.push(i);const vine=rd&&p.left>1;if(p&&!rd){if(p.w<=0)b.water.push(i);return}if(vine)return;const c=this.tendWith||(p&&p.crop);if(!c){b.empty.push(i);return}
   if(CROP[c][5]>ST.soil||seedOf(c).farm>SC().farm){b.empty.push(i);return}b.plant[c]=(b.plant[c]||0)+1});
  for(const c in b.plant){const h=heldAll(c+'_seed'),n=b.plant[c];have[c]=Math.min(h,n);if(n>h){buy[c]=n-h;gold+=(n-h)*seedOf(c).price}}return Object.assign(b,{gold,have,buy,same,work:b.harvest.length+b.water.length+Object.keys(b.plant).length>0})},
 tend(){const p=this.head(),S=SC(),b=this.bill();p.appendChild(HK.sec('Tend the Field'));
  const pk=el('div','seedrow');const one=(k,node,tip)=>{const s=el('div','sd'+(this.tendWith===k?' on':''));s.appendChild(node);s.onclick=()=>{this.tendWith=k;this.said='';build()};HK.hover(s,tip);pk.appendChild(s)};
  one(null,el('span','same','Same Crop'),()=>HK.tipHtml({name:'Same Crop',sub:'Replants each plot with its last crop'},''));
  for(const c in CROP)if(CROP[c][5]<=ST.soil&&seedOf(c).farm<=S.farm)one(c,HK.slot({icon:IC(cropIc(c)),px:true,size:36}),()=>this.seedTip(c));
  const lab=HK.row('Replant With',this.tendWith?CROP[this.tendWith][0]:'Same Crop');p.append(lab,pk);
  const L=(a,v)=>p.appendChild(HK.row(a,v)),pl=n=>n+(n===1?' plot':' plots');
  if(b.harvest.length)L('Harvest',pl(b.harvest.length));if(b.water.length)L('Water',pl(b.water.length));
  for(const c in b.plant)L(`Plant ${CROP[c][0]} \u00d7${b.plant[c]}`,b.buy[c]?(b.have[c]?b.have[c]+' owned, ':'')+gp(b.buy[c]*seedOf(c).price):'Seeds owned');
  if(b.empty.length)L('Left Empty',pl(b.empty.length));if(!b.work)L('Harvest','None ready');
  const a=el('div','acts');const short=b.gold>ST.gold;const t=HK.btn('Tend the Field'+(b.gold?' \u2014 '+fmt(b.gold)+' gp':''),{sel:b.work&&!short,off:!b.work||short,on:()=>this.doTend(b)});t.classList.add('wide');a.appendChild(t);p.append(a,el('div','said',this.said));
  const s=HK.sec('Farming');s.style.marginTop='8px';p.append(s,HK.row('Farming Level',S.farm),HK.row('Farm Plots',ST.plots.length));
  const s2=HK.sec('Soil');s2.style.marginTop='8px';p.append(s2,HK.row('Soil Grade',ST.soil+'/5'));const nx=SOIL[ST.soil+1];
  if(nx){const lv=S.farm>=nx[1],g=ST.gold>=nx[0];p.append(HK.row('Next Grade Unlocks',nx[2]),HK.row('Requires',lv?'Farming '+nx[1]:`<span class="warn">Farming ${nx[1]}</span>`));const a2=el('div','acts');const b2=HK.btn('Improve Soil \u2014 '+fmt(nx[0])+' gp',{off:!lv||!g,on:()=>ask(this.host,'Improve Soil',[`Improve the soil for ${fmt(nx[0])} gp?`,['Soil Grade',`${ST.soil} \u2192 ${ST.soil+1}`],['Unlocks',nx[2]],['Remaining Gold',gp(ST.gold-nx[0])]],'Improve',()=>{ST.gold-=nx[0];ST.soil++;this.said='Soil improved to Grade '+ST.soil+'.';build()})});b2.classList.add('wide');a2.appendChild(b2);p.appendChild(a2)}
  else p.appendChild(HK.row('Unlocked','All crops'));
  const ft=this.foot();ft.append(this.purse());const a3=el('div','acts');a3.append(HK.btn('Buy Seeds',{on:()=>{win='shop';SHOP.tab='buy';SHOP.cat='seed';SHOP.pick=null;build()}}),HK.btn('Open House',{on:()=>{win='house';build()}}));ft.appendChild(a3)},
 purse(){return HK.row('Gold',gp(ST.gold))},
 seedTip(c){const s=seedOf(c),C=CROP[c];return HK.tipHtml({icon:IC(cropIc(c)),px:true,name:C[0],sub:'Crop'},HK.tr('Duration',C[1]+'h')+HK.tr('Harvest',range(c,3))+HK.tr('Farming XP',range(c,4))+(C[6]?HK.tr('Makes',C[6]+', '+C[7]):'')+(C[8]?HK.tr('Harvests per Seed',C[8]):'')+HK.rule+HK.tr('Seeds Owned',heldAll(s.id),'sub')+HK.tr('Seed Price',gp(s.price),'sub'))},
 give(c){const [a,b]=CROP[c][2],t=a+Math.floor((b-a+1)*.5),n=t*CROP[c][3];const e=ST.bag.find(x=>x.id===c);if(e)e.q+=n;else ST.bag.unshift({id:c,n:CROP[c][0],v:Math.max(1,Math.round(seedOf(c).price/3)),kind:'material',icon:pi+c,q:n});return [n,t*CROP[c][4]]},
 plant(i,c,by){const s=c+'_seed';if(heldAll(s)>0)takeAll(s,1);else{ST.gold-=seedOf(c).price}ST.plots[i]={crop:c,g:0,w:0,by:by||0,left:CROP[c][8]}},
 reap(i,re){const p=ST.plots[i],[n,x]=this.give(p.crop);if(p.left>1&&re!=='clear'){p.left--;p.g=0;p.w=0}else{ST.plots[i]=null;if(re===true)this.plant(i,p.crop)}return `${CROP[p.crop][0]} \u00d7${fmt(n)} harvested. +${fmt(x)} Farming XP`},
 doTend(b){for(const i of b.harvest)this.reap(i);let k=0;ST.plots.forEach((p,i)=>{if(!p&&!b.empty.includes(i)){}});const old=b;const crops=[];for(const c in old.plant)for(let j=0;j<old.plant[c];j++)crops.push(c);ST.plots.forEach((p,i)=>{if(!p&&!old.empty.includes(i)&&crops.length)this.plant(i,crops.shift())});for(const i of b.water)ST.plots[i].w=2;ST.plots.forEach(p=>{if(p&&p.w<=0)p.w=2});
  const pn=Object.values(b.plant).reduce((x,y)=>x+y,0);k=[b.harvest.length&&b.harvest.length+' harvested',pn&&pn+' planted',b.water.length&&b.water.length+' watered'].filter(Boolean);this.said='Plots: '+k.join(', ')+'.';build()},
 bedTop(c,stage,wet){const im=c&&IMG['c_'+c+'_'+stage],W=186,H=$('stage').classList.contains('short')?46:56;const t=el('div','top');t.style.height=H*2+'px';t.appendChild(pxCanvas(W,H,(r,x)=>{r(0,0,W,H,'#120c07');const g=IMG.till;if(g)for(let Y=1;Y<H-1;Y+=32)for(let X=1;X<W-1;X+=32)x.drawImage(g,0,96,32,32,X,Y,32,32);if(wet){x.fillStyle='rgba(16,24,34,.45)';x.fillRect(1,1,W-2,H-2)}
   if(im)for(let k=0;k<12;k++){const cx=20+(k%6)*29,cy=(H>50?24:20)+Math.floor(k/6)*22;x.fillStyle='rgba(0,0,0,.35)';x.fillRect(cx-6,cy,12,2);x.drawImage(im,Math.round(cx-im.width/2),Math.round(cy+3-im.height))}
   x.fillStyle='rgba(0,0,0,.4)';x.fillRect(1,1,W-2,2);r(0,0,W,1,'#5a3f26');r(0,H-1,W,1,'#33210f')}));this.C.appendChild(t)},
 back(){const b=HK.btn('Back to Field',{on:()=>{this.pick=null;this.said='';build()}});return b},
 plot(p){const c=p.crop,C=CROP[c],l=cropLeft(p),i=this.pick,vine=p.left!=null;this.bedTop(c,stageOf(p),p.w>0);const q=this.head();q.style.paddingTop='8px';
  q.appendChild(el('div',null,`<div class="nm">${C[0]}</div><div class="ty">Plot ${i+1} \u00b7 Planted by ${heroes()[p.by].n}</div>`));
  const bar=HK.bar('xp',p.g/C[1],l?hm(l)+' remaining':'Ready to Harvest');bar.style.margin='2px 0 6px';q.append(bar);
  if(l){q.appendChild(HK.row('Water Remaining',p.w>0?hm(p.w):'<span class="warn">Dry</span>'));q.appendChild(HK.row('Watering','Doubles growth for 2h'))}
  q.append(HK.row('Harvest',C[0]+' \u00d7'+range(c,3)),HK.row('Farming XP',range(c,4)),HK.row('Collected By',heroes()[0].n+'\u2019s Inventory'));if(C[6])q.appendChild(HK.row('Makes',C[6]+', '+C[7]));
  if(vine)q.appendChild(HK.row('Harvests Remaining',p.left));
  const h=heldAll(c+'_seed'),pr=seedOf(c).price;if(!vine||p.left<=1)q.append(HK.row('Seeds Owned',fmt(h)),HK.row('Seed Price',gp(pr)));
  const f=this.foot(),a=el('div','acts');const go=re=>()=>{this.said=this.reap(i,re);if(re!==true&&!ST.plots[i])this.pick=i;build()};
  if(l){const b=HK.btn(p.w>0?'Watered':'Water',{sel:p.w<=0,off:p.w>0,on:()=>{p.w=2;this.said='Watered for 2h.';build()}});b.classList.add('wide');a.appendChild(b)}
  else if(vine&&p.left>1){a.append(HK.btn('Harvest',{sel:true,on:go(false)}),HK.btn('Harvest and Clear',{on:()=>ask(this.host,'Clear the Plot',[`Harvest and clear the ${C[0]} plot?`,['Harvests Lost',p.left-1]],'Harvest and Clear',go('clear'))}))}
  else a.append(HK.btn('Harvest and Replant'+(h?'':' \u2014 '+pr+' gp'),{sel:true,off:!h&&ST.gold<pr,on:go(true)}),HK.btn('Harvest Only',{on:go('clear')}));
  const bk=this.back();bk.classList.add('wide');a.appendChild(bk);f.append(el('div','said',this.said),a)},
 sow(){const i=this.pick,S=SC(),empt=ST.plots.map((p,k)=>p?-1:k).filter(k=>k>=0);this.bedTop(null,0,false);const q=this.head();q.style.paddingTop='8px';q.appendChild(HK.sec('Choose a Seed'));
  if(empt.length>1){const r=el('div','qty');r.append(HK.btn('Plot '+(i+1),{sel:!this.all,on:()=>{this.all=false;build()}}),HK.btn('All '+empt.length+' Empty Plots',{sel:this.all,on:()=>{this.all=true;build()}}));q.appendChild(r)}
  const n=this.all?empt.length:1;
  for(const c in CROP){const C=CROP[c],s=seedOf(c),h=heldAll(s.id),why=S.farm<s.farm?'Requires Farming '+s.farm:C[5]>ST.soil?'Requires Soil Grade '+C[5]:'';if(why&&c!=='turnip'&&!CROPNEAR(c))continue;const r=el('div','br');const sl=HK.slot({icon:IC(s.icon),px:true,size:36,q:h>1?h:null});if(why)sl.style.opacity=.5;HK.hover(sl,()=>this.seedTip(c));
   r.append(sl,el('span',null,`<b>${C[0]}</b><small>${why?`<span class="warn">${why}</span>`:C[1]+'h \u00b7 '+C[0]+' \u00d7'+range(c,3)+(C[8]?' \u00b7 '+C[8]+' harvests':'')}</small>`));const need=Math.max(0,n-h)*s.price;
   r.appendChild(why?el('span'):HK.btn(need?`Plant \u2014 ${fmt(need)} gp`:'Plant',{off:need>ST.gold,on:()=>{for(const k of this.all?empt:[i])this.plant(k,c);this.said=C[0]+' planted'+(n>1?' in '+n+' plots.':'.');if(this.all)this.pick=null;build()}}));q.appendChild(r)}
  const f=this.foot(),a=el('div','acts');a.append(this.back(),HK.btn('Buy Seeds',{on:()=>{win='shop';SHOP.tab='buy';SHOP.cat='seed';SHOP.pick=null;build()}}));f.append(this.purse(),a)}};
/* locked seeds: only the next few, so the list stays short for a new farmer */
const CROPNEAR=c=>{const ks=Object.keys(CROP),ok=k=>SC().farm>=seedOf(k).farm&&CROP[k][5]<=ST.soil;return ks.filter(k=>!ok(k)).slice(0,3).includes(c)};
