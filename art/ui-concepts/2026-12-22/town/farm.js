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
  const foot=head+rows*rowH+2;
  f.appendChild(pxCanvas(wd,h,(r,x)=>{const t=IMG.till,rnd=rn(77),L=(a,b)=>a+rnd()*(b-a);if(t)for(let Y=0;Y<h;Y+=32)for(let X=0;X<wd;X+=32)x.drawImage(t,64,32,32,32,X,Y,32,32);
   x.fillStyle='rgba(16,20,12,.4)';x.fillRect(0,0,wd,h);
   /* longer and shorter grass, in patches */
   for(let i=0;i<16;i++){const X=rnd()*wd,Y=rnd()*h,W=14+rnd()*30,H=6+rnd()*12,c=i%2?'rgba(94,122,58,.16)':'rgba(14,24,10,.2)';for(let y=-H;y<H;y+=2){const q=W*Math.sqrt(1-(y*y)/(H*H));r(X-q+rnd()*4|0,Y+y|0,2*q|0,2,c)}}
   /* paths worn by feet: down from the shed, along each row of beds, and out at the gate */
   const C=['#665036','#7a6143','#4b3926'],walk=(x0,y0,x1,y1,W)=>{const N=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0,hz=Math.abs(x1-x0)>Math.abs(y1-y0);for(let i=0;i<=N;i++){const k=i/N,wv=Math.sin(k*7+x0)*2,X=x0+(x1-x0)*k+(hz?0:wv),Y=y0+(y1-y0)*k+(hz?wv:0),q=W+(rnd()*2.4|0);hz?r(X|0,Y-q/2|0,1,q,C[0]):r(X-q/2|0,Y|0,q,1,C[0]);if(rnd()<.35)r(X-(hz?0:q/2)+rnd()*(hz?1:q)|0,Y-(hz?q/2:0)+rnd()*(hz?q:1)|0,3,1,rnd()<.5?C[1]:C[2]);if(rnd()<.06)r(X+(hz?0:rnd()*q-q/2)|0,Y+(hz?rnd()*q-q/2:0)|0,3,2,'#6f6b5f')}};
   for(let k=1;k<=rows;k++)walk(0,head+k*rowH-10,wd,head+k*rowH-10,7);walk(0,head-9,wd,head-9,8);const mid=gx/2+4+(BW+gx)*2-gx/2|0;walk(mid,head-9,mid,Math.min(h,foot+60),8);walk(48,40,62,head-9,9);
   /* flowers, tufts and stones wherever no one walks */
   const taken=(X,Y)=>{for(let i=0;i<total;i++){const [a,b]=at(i);if(X>a-7&&X<a+BW+5&&Y>b-7&&Y<b+BH+16)return true}return false};
   for(let i=0;i<150;i++){const X=rnd()*wd|0,Y=rnd()*h|0,k=rnd();if(taken(X,Y))continue;if(k<.46){r(X,Y,1,3,'#5d7d3f');r(X+2,Y+1,1,2,'#44632f');r(X-2,Y+1,1,2,'#44632f')}else if(k<.72){const c=['#d8c36a','#d5d0c2','#b86a5a','#8f86b0'][i%4];r(X,Y,2,2,c);r(X,Y,1,1,'#f0e6c6');r(X,Y+2,1,2,'#3b5729')}else if(k<.86){r(X,Y+1,5,3,'#17150f');r(X,Y,4,3,'#6f6b5f');r(X,Y,3,1,'#938e80')}}
   /* the back fence, broken by what stands against it */
   for(let X=88;X<wd;X+=37)std(x,'fence2',X,26);std(x,'fence2',-16,26);
   /* the shed, with the tools that belong to it around the door */
   const SX=20,SY=48;r(SX+2,SY-2,60,4,'rgba(0,0,0,.35)');r(SX+3,SY-28,52,28,'#120c07');for(let i=0;i<50;i+=6){r(SX+4+i,SY-27,Math.min(6,50-i),26,i%12?'#5a3f26':'#644729');r(SX+4+i,SY-27,1,26,'#33210f')}r(SX+4,SY-3,50,2,'#4a443c');for(let y=0;y<15;y++){const q=6+y*1.7|0;r(SX+29-q-1,SY-41+y,2*q+2,1,'#120c07');r(SX+29-q,SY-41+y,2*q,1,y%4===3?'#4a2f1c':'#7a5433');if(y%4===0)r(SX+29-q,SY-41+y,2*q,1,'#97693f')}r(SX-1,SY-26,60,3,'#120c07');r(SX,SY-26,58,1,'#8a6039');
   r(SX+12,SY-20,15,20,'#120c07');r(SX+13,SY-19,13,19,'#1c120b');r(SX+13,SY-19,3,19,'#74502f');r(SX+13,SY-19,1,19,'#a8784a');r(SX+36,SY-19,11,9,'#120c07');r(SX+37,SY-18,9,7,'#e0a04c');r(SX+41,SY-18,1,7,'#3a2416');lit(x,SX+41,SY-12,22,.3);
   const T=(k,X,Y,o)=>std(x,k,X,Y,Object.assign({shade:1},o||{}));/* one can by the door, sized to the hand that carries it, and a hoe leaning on the wall */
   const wc=(X,Y)=>{r(X+1,Y-8,8,8,'#0c0d0f');r(X+2,Y-7,6,6,'#7d868d');r(X+2,Y-7,2,6,'#aeb7bd');r(X+2,Y-4,6,1,'#5a636a');r(X+3,Y-10,4,2,'#0c0d0f');r(X+4,Y-10,2,1,'#aeb7bd');for(let k=0;k<4;k++)r(X+8+k,Y-4-k,2,2,'#7d868d');r(X+11,Y-9,3,2,'#aeb7bd');r(X-1,Y-6,2,4,'#7d868d')};r(SX+61,SY-1,11,2,'rgba(0,0,0,.35)');wc(SX+60,SY);for(let k=0;k<24;k++)r(SX+55+(k*.12|0),SY-26+k,1,1,'#a8784a');r(SX+52,SY-27,5,2,'#8b949b');
   T('bushA',wd*.44|0,27);T('scare',wd*.56|0,41);T('bushA',wd*.83|0,24);T('well',wd-38,46);
   if(h-foot>44){const y=h-2;T('pumpk',10,y-9);T('coldf',44,y-24);T('wagon',wd-52,y-18);T('ducks',wd-112,y-10);T('hives',mid+20,y-22);T('bushA',86,y-4);for(let X=-4;X<wd;X+=37)if(Math.abs(X+18-mid)>30)std(x,'fence2',X,h+4);std(x,'gate',mid-15,h+3)}
   ST.plots.forEach((p,i)=>{const [X,Y]=at(i),wet=p&&p.w>0;r(X-2,Y-2,BW+4,BH+4,'#120c07');r(X-1,Y-1,BW+2,BH+2,'#5a3f26');r(X-1,Y-1,BW+2,1,'#7d5a37');r(X-1,Y+BH,BW+2,1,'#33210f');for(const c of [[X-2,Y-2],[X+BW-1,Y-2],[X-2,Y+BH-1],[X+BW-1,Y+BH-1]])r(c[0],c[1],3,3,'#8a6039');
    x.save();x.beginPath();x.rect(X,Y,BW,BH);x.clip();if(t)for(let yy=0;yy<BH;yy+=32)for(let xx=0;xx<BW;xx+=32)x.drawImage(t,0,96,32,32,X+xx,Y+yy,32,32);x.restore();
    if(wet){x.fillStyle='rgba(16,24,34,.42)';x.fillRect(X,Y,BW,BH);for(let k=0;k<9;k++){const a=X+3+(rnd()*(BW-8)|0),b=Y+3+(rnd()*(BH-6)|0);r(a,b,3,1,'#4f6d86');r(a+1,b,1,1,'#9fc0d2')}}
    x.fillStyle='rgba(0,0,0,.35)';x.fillRect(X,Y,BW,2);x.fillRect(X,Y,1,BH);
    if(p){const im=IMG['c_'+p.crop+'_'+stageOf(p)];if(im)for(let k=0;k<6;k++){const cx=X+13+(k%3)*24,cy=Y+20+Math.floor(k/3)*21;x.fillStyle='rgba(0,0,0,.35)';x.fillRect(cx-6,cy,12,2);x.drawImage(im,Math.round(cx-im.width/2),Math.round(cy+3-im.height))}
     if(!p.g||p.g<CROP[p.crop][1])return;const g=x.createRadialGradient(X+BW/2,Y+BH/2,4,X+BW/2,Y+BH/2,44);g.addColorStop(0,'rgba(255,196,96,.26)');g.addColorStop(1,'rgba(255,170,60,0)');x.fillStyle=g;x.fillRect(X,Y,BW,BH)}});
   /* ground a later deed will dig: pegged and strung for the next one, only rough grass for the rest */
   lots.forEach((t,j)=>{const [X,Y]=at(n+j),near=t===ST.home+1;for(let i=0;i<(near?46:34);i++){const a=X+3+(rnd()*(BW-8)|0),b=Y+3+(rnd()*(BH-8)|0);r(a,b,1,4,rnd()<.5?'#4f7036':'#3d5a2b');r(a+2,b+1,1,3,'#33491f')}for(let i=0;i<3;i++){const a=X+8+(rnd()*(BW-20)|0),b=Y+8+(rnd()*(BH-16)|0);r(a,b,5,3,'#6f6b5f');r(a,b,4,1,'#938e80')}
    if(!near){let q=(j*5+t)%4;if((q===0||q===3)&&!(j>=cols&&lots[j-cols]>ST.home+1))q=q?2:1;if(q===0)std(x,'alder',X+4,Y+BH+4);else if(q===1){std(x,'bushA',X+6,Y+26);std(x,'bushA',X+30,Y+42)}else if(q===2){std(x,'rocks',X+34,Y+36);std(x,'bushA',X+2,Y+46)}else std(x,'pine',X+16,Y+BH)}
    if(near){for(let k=0;k<BW;k++){const d=Math.abs(k/BW-.5)*-3+1.5|0;r(X+k,Y+1+d,1,1,'#9c8a62');r(X+k,Y+BH-3+d,1,1,'#9c8a62')}for(const c of [[X-1,Y-3],[X+BW-2,Y-3],[X-1,Y+BH-7],[X+BW-2,Y+BH-7]]){r(c[0],c[1],4,10,'#120c07');r(c[0]+1,c[1]+1,2,8,'#8a6039');r(c[0]+1,c[1]+1,1,8,'#b98a57')}}});
   const v=x.createLinearGradient(0,0,0,h);v.addColorStop(0,'rgba(5,6,8,.35)');v.addColorStop(.16,'rgba(5,6,8,0)');v.addColorStop(1,'rgba(5,6,8,.12)');x.fillStyle=v;x.fillRect(0,0,wd,h)}));
  ST.plots.forEach((p,i)=>{const [X,Y]=at(i),l=p?cropLeft(p):0,rd=p&&!l;const b=el('div','bed'+(this.pick===i?' pick':'')+(rd?' ready':''));b.style.cssText=`left:${X*2-4}px;top:${Y*2-4}px;width:${BW*2+8}px;height:${BH*2+34}px`;
   b.appendChild(el('span','bd',`<b>${p?CROP[p.crop][0]:'Empty'}</b><em>${!p?'Plant':rd?'Ready':hm(l)}</em>`+(p&&!rd?`<u style="width:${Math.round(p.g/CROP[p.crop][1]*100)}%"></u>`:'')));if(p&&p.w>0)b.appendChild(el('i','drop'));if(rd)for(let k=0;k<3;k++){const g=el('i','glint');g.style.cssText=`left:${[22,82,126][k]}px;top:${[20,62,14][k]}px;animation-delay:${-(k*1.1+i*.7)}s`;b.appendChild(g)}
   b.onclick=()=>{this.pick=this.pick===i?null:i;this.said='';build()};HK.hover(b,()=>p?HK.tipHtml({icon:IC(cropIc(p.crop)),px:true,name:CROP[p.crop][0],sub:'Plot '+(i+1)},(rd?HK.tr('Harvest','Ready'):HK.tr('Ready In',hm(l)))+HK.tr('Expected Harvest',range(p.crop,3))+HK.tr('Farming XP',range(p.crop,4))+(p.w>0?HK.tr('Water Remaining',hm(p.w)):'')+HK.tr('Planted By',heroes()[p.by].n,'sub')):HK.tipHtml({name:'Empty Plot',sub:'Plot '+(i+1)},HK.tr('Left-click','Choose a Seed','sub')));f.appendChild(b)});
  lots.forEach((t,j)=>{const [X,Y]=at(n+j),b=el('div','bed ghost'+(t>ST.home+1?' far':''));b.style.cssText=`left:${X*2-4}px;top:${Y*2-4}px;width:${BW*2+8}px;height:${BH*2+34}px`;b.innerHTML=`<span class="bd"><b>Requires ${HOMES[t][0]} Deed</b></span>`;b.onclick=()=>{win='house';WINDOWS.house.pick='deed';build()};HK.hover(b,()=>HK.tipHtml({name:HOMES[t][0]+' Deed',sub:'House Upgrade'},HK.tr('Farm Plots',HOMES[t-1][1]+' \u2192 '+HOMES[t][1])+HK.tr('Left-click','View House','sub')));f.appendChild(b)})},
 head(){const p=el('div','pan scroll');this.C.appendChild(p);p.style.paddingTop='0';return p},
 foot(){const p=el('div','cfoot');this.C.appendChild(p);return p},
 /* ── the whole field in one press: the bill first, then the button ── */
 bill(){const b={harvest:[],get:{},xp:[0,0],plant:{},water:[],empty:[],why:{},own:{},buy:{},vine:{}};let gold=0;const left={};const no=(i,w)=>{b.empty.push(i);(b.why[w]=b.why[w]||[]).push(i+1)};
  ST.plots.forEach((p,i)=>{const rd=p&&!cropLeft(p);if(rd){b.harvest.push(i);b.get[p.crop]=(b.get[p.crop]||0)+1;const C=CROP[p.crop];b.xp[0]+=C[2][0]*C[4];b.xp[1]+=C[2][1]*C[4]}const vine=rd&&p.left>1;if(p&&!rd){if(p.w<=0)b.water.push(i);return}if(vine){b.water.push(i);(b.vine[p.crop]=b.vine[p.crop]||[]).push(p.left-1);return}
   const c=this.tendWith||(p&&p.crop);if(!c)return no(i,'No previous crop to replant');const S=seedOf(c);if(S.farm>SC().farm)return no(i,`${CROP[c][0]} requires Farming ${S.farm}`);if(CROP[c][5]>ST.soil)return no(i,`${CROP[c][0]} requires Soil Grade ${CROP[c][5]}`);
   if(left[c]==null)left[c]=heldAll(c+'_seed');if(left[c]>0){left[c]--;b.own[c]=(b.own[c]||0)+1}else if(gold+S.price<=ST.gold){gold+=S.price;b.buy[c]=(b.buy[c]||0)+1}else return no(i,`Not enough gold for ${S.n}`);b.plant[c]=(b.plant[c]||0)+1});
  return Object.assign(b,{gold,work:b.harvest.length+b.water.length+Object.keys(b.plant).length>0})},
 tend(){const p=this.head(),S=SC(),b=this.bill();p.appendChild(HK.sec('Tend the Field'));
  const pk=el('div','seedrow');const one=(k,node,tip)=>{const s=el('div','sd'+(this.tendWith===k?' on':''));s.appendChild(node);s.onclick=()=>{this.tendWith=k;this.said='';build()};HK.hover(s,tip);pk.appendChild(s)};
  one(null,el('span','same','Previous Crop'),()=>HK.tipHtml({name:'Previous Crop',sub:'Replant'},HK.tr('Each Plot','Its last crop','sub')));
  for(const c in CROP)if(CROP[c][5]<=ST.soil&&seedOf(c).farm<=S.farm)one(c,(n=>{const z=HK.slot({icon:IC(cropIc(c)),px:true,size:36});z.appendChild(el('span','sq'+(n?'':' no'),fmt(n)));return z})(heldAll(c+'_seed')),()=>this.seedTip(c));
  p.append(pk);if(this.tendWith){const c=this.tendWith,C=CROP[c];p.append(HK.row('Growth Time',C[1]+'h'),HK.row('Yield per Plot',C[0]+' \u00d7'+range(c,3)));if(C[8])p.append(HK.row('Harvests per Seed',C[8]))}
  const L=(a,v,c)=>{const r=HK.row(a,v,c);p.appendChild(r);return r},pl=n=>n+(n===1?' plot':' plots'),sec=t=>{const s=HK.sec(t);s.style.marginTop='7px';p.appendChild(s)};
  const next=ST.plots.map(q=>q&&cropLeft(q)>0?[cropLeft(q),q.crop]:null).filter(Boolean).sort((u,v)=>u[0]-v[0])[0],nx1=()=>next&&L('Next Harvest',`${CROP[next[1]][0]} in ${hm(next[0])}`);if(!b.harvest.length&&next){sec('Expected Harvest');nx1()}
  if(b.harvest.length){sec('Expected Harvest');for(const c in b.get){const [u,v]=CROP[c][2],n=b.get[c];L(CROP[c][0]+(n>1?`, ${pl(n)}`:''),`${fmt(u*CROP[c][3]*n)}\u2013${fmt(v*CROP[c][3]*n)}`)}L('Farming XP',`${fmt(b.xp[0])}\u2013${fmt(b.xp[1])}`);nx1()}
  const ks=Object.keys(b.plant),vs=Object.keys(b.vine);if(ks.length||vs.length||b.water.length)sec(ks.length||vs.length?b.water.length?'Seeds & Water':'Seeds':'Water');
  /* every seed this press uses, where it comes from, how long it grows and what it gives; a vine is named so nobody counts a missing seed */
  const line=(n,v,sub,cl)=>{const d=el('div','seedl'+(cl?' '+cl:''),`<b>${n}</b><small>${sub}</small><em>${v}</em>`);p.appendChild(d)},grow=c=>`Grows in ${CROP[c][1]}h, yields ${range(c,3)}`;
  if(ks.length||vs.length){L('Seeds Required',ks.reduce((n,c)=>n+b.plant[c],0)||'None');for(const c of ks){const o=b.own[c]||0,q=b.buy[c]||0;if(o)line(`${seedOf(c).n} \u00d7${o}`,'From Storage',grow(c));if(q)line(`${seedOf(c).n} \u00d7${q}`,gp(q*seedOf(c).price),grow(c),'buy')}
   for(const c of vs)line(CROP[c][0]+(b.vine[c].length>1?` \u00d7${b.vine[c].length}`:''),'No Seed Needed',`Regrows in ${CROP[c][1]}h, ${b.vine[c][0]} ${b.vine[c][0]===1?'harvest':'harvests'} left`,'vine')}
  if(b.water.length)L('Plots to Water',pl(b.water.length));
  if(b.empty.length){sec('Plots Left Empty');for(const w in b.why)L((b.why[w].length>1?'Plots ':'Plot ')+b.why[w].join(', '),w,'why')}
  const s=HK.sec('Farming');s.style.marginTop='8px';p.append(s,HK.row('Farming Level',S.farm),HK.row('Farm Plots',ST.plots.length));
  const s2=HK.sec('Soil');s2.style.marginTop='8px';p.append(s2,HK.row('Soil Grade',ST.soil+'/5'));const nx=SOIL[ST.soil+1];
  if(nx){const lv=S.farm>=nx[1],g=ST.gold>=nx[0];p.append(HK.row('Next Crops Unlocked',nx[2]),HK.row('Requires',lv?'Farming '+nx[1]:`<span class="warn">Farming ${nx[1]}</span>`));const a2=el('div','acts');const b2=HK.btn('Improve Soil \u2014 '+fmt(nx[0])+' gp',{off:!lv||!g,on:()=>ask(this.host,'Improve Soil',[`Improve the soil for ${fmt(nx[0])} gp?`,['Soil Grade',`${ST.soil} \u2192 ${ST.soil+1}`],['Unlocks',nx[2]],['Gold After Purchase',gp(ST.gold-nx[0])]],'Improve',()=>{ST.gold-=nx[0];ST.soil++;this.said='Soil improved to Grade '+ST.soil+'.';build()})});b2.classList.add('wide');a2.appendChild(b2);p.appendChild(a2)}
  else p.appendChild(HK.row('Crops Unlocked','All'));
  const ft=this.foot();ft.append(el('div','said',this.said),this.purse());if(b.gold)ft.append(HK.row('Seed Cost',gp(b.gold)),HK.row('Gold After Purchase',gp(ST.gold-b.gold)));else if(b.work)ft.append(HK.row('Cost','None'));
  const a3=el('div','acts'),t=HK.btn(b.work?'Tend the Field'+(b.gold?' \u2014 '+fmt(b.gold)+' gp':''):'Nothing to Tend',{sel:b.work,off:!b.work,on:()=>this.doTend(b)});t.classList.add('wide');a3.append(t,HK.btn('Buy Seeds',{on:()=>{win='shop';SHOP.tab='buy';SHOP.cat='seed';SHOP.pick=null;build()}}),HK.btn('View House',{on:()=>{win='house';build()}}));ft.appendChild(a3)},
 purse(){return HK.row('Available Gold',gp(ST.gold))},
 seedTip(c){const s=seedOf(c),C=CROP[c];return HK.tipHtml({icon:IC(cropIc(c)),px:true,name:C[0],sub:'Crop'},HK.tr('Growth Time',C[1]+'h')+HK.tr('Expected Harvest',range(c,3))+HK.tr('Farming XP',range(c,4))+(C[6]?HK.tr('Makes',C[6]+', '+C[7]):'')+(C[8]?HK.tr('Harvests per Seed',C[8]):'')+HK.rule+HK.tr('Seeds Owned',heldAll(s.id),'sub')+HK.tr('Seed Price',gp(s.price),'sub'))},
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
  q.append(HK.row('Expected Harvest',C[0]+' \u00d7'+range(c,3)),HK.row('Farming XP',range(c,4)),HK.row('Collected By',heroes()[0].n+'\u2019s Inventory'));if(C[6])q.appendChild(HK.row('Makes',C[6]+', '+C[7]));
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
  for(const c in CROP){const C=CROP[c],s=seedOf(c),h=heldAll(s.id),why=S.farm<s.farm?'Requires Farming '+s.farm:C[5]>ST.soil?'Requires Soil Grade '+C[5]:'';if(why&&c!=='turnip'&&!CROPNEAR(c))continue;const r=el('div','br');const sl=HK.slot({icon:IC(s.icon),px:true,size:36});if(why)sl.style.opacity=.5;HK.hover(sl,()=>this.seedTip(c));
   r.append(sl,el('span',null,`<b>${C[0]}</b><small>${why?`<span class="warn">${why}</span>`:`Grows in ${C[1]}h, yields ${range(c,3)}${C[8]?', '+C[8]+' harvests':''}`}</small><small class="own">${why?'':'Seeds Owned: '+fmt(h)}</small>`));const need=Math.max(0,n-h)*s.price;
   r.appendChild(why?el('span'):HK.btn(need?`Plant \u2014 ${fmt(need)} gp`:'Plant',{off:need>ST.gold,on:()=>{for(const k of this.all?empt:[i])this.plant(k,c);this.said=C[0]+' planted'+(n>1?' in '+n+' plots.':'.');if(this.all)this.pick=null;build()}}));q.appendChild(r)}
  const f=this.foot(),a=el('div','acts');a.append(this.back(),HK.btn('Buy Seeds',{on:()=>{win='shop';SHOP.tab='buy';SHOP.cat='seed';SHOP.pick=null;build()}}));f.append(this.purse(),a)}};
/* locked seeds: only the next few, so the list stays short for a new farmer */
const CROPNEAR=c=>{const ks=Object.keys(CROP),ok=k=>SC().farm>=seedOf(k).farm&&CROP[k][5]<=ST.soil;return ks.filter(k=>!ok(k)).slice(0,3).includes(c)};
