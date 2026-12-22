/* The six properties, each drawn as its own building in the same cutaway: thatched Cottage, timber-framed House, working Farmstead,
   slate Manor, walled Keep, and the Castle. house.js asks for a property and what has been built in it, and hangs the controls on top.
   Everything here is painted by script from the game's own world props. Nothing in it is a rule: the rooms, chests, Cellar, dummy, Hall Works
   and Garden beds shown are the ones the account owns. Scenery (goat, barn, fountain, curtain wall) belongs to the property's picture and
   never repeats a Hall Work that hasn't been built. */
const HOMEP={bookshelf:'cottage/bookshelf',counterK:'cottage/counter',table:'cottage/table',astand:'cottage/armour_stand',trophyw:'cottage/trophy_wolf',swordsw:'cottage/swords_wall',statue:'cottage/statue',flour:'cottage/flour_sack',turnips:'cottage/turnip_crate',planter:'cottage/barrel_planter',display:'cottage/display_case',workb:'cottage/workbench',
 rugw:'common/rug',ladder:'mill/ladder',herbs:'mill/herbs_hanging',jug:'mill/jug',bread:'mill/bread_loaf',hay:'mill/hay_bale',sackpile:'mill/sack_pile',jars:'mill/mc_poison_jars',flourbin:'mill/mc_flour_bin',
 hallt:'hold/kh_hall_table',hallr:'hold/kh_hall_table_runner',seat:'hold/kh_high_seat',banh:'hold/kh_banner_hung',bans:'hold/kh_banner_stand',wine:'hold/kh_wine_rack',armst:'hold/kh_armor_stand',shields:'hold/kh_shield_stack',bunk:'hold/kh_barracks_bunk',lectern:'hold/kh_lectern',cauldron:'hold/kh_kitchen_cauldron',gatehouse:'hold/kh_gatehouse',
 cask:'morrow/cr_cellar_cask',kegs:'morrow/mh_kegs',bottles:'morrow/cr_bottle_crate',roundt:'morrow/mh_round_table',bench:'morrow/mh_bench',barc:'morrow/mh_bar_counter',innsign:'morrow/mh_inn_sign',taptable:'morrow/mh_taproom_table',hops:'morrow/cr_hop_sacks',
 barn:'stead/wk_old_barn',hayrick:'stead/wk_hay_rick',churns:'stead/wk_milk_churns',pumpk:'stead/wk_pumpkin_pile',cabcart:'stead/wk_cabbage_cart',trough2:'stead/wk_feed_trough',wash:'stead/wk_wash_tub',hoerake:'stead/wk_hoe_rake',hives:'stead/wk_beehives',ducks:'stead/wk_duck_puddle',
 fencew:'common/fence',flowerb:'common/flower_box',fbed:'cottage/flower_bed',tubs:'common/tc_flower_tubs',pots:'common/tc_pottery_stack',herbrack:'common/tc_herb_drying_rack',broom:'common/tc_soot_broom',baskets:'common/tc_market_baskets',bushA:'common/bush',hedge:'common/hedge',oak:'common/oak',alder:'common/alder',pine:'common/pine',rocks:'common/rocks',tuftA:'common/square_decal_tuft_a',tuftB:'common/square_decal_tuft_b',leaves:'common/square_decal_leaves_a',
 rosearch:'homes/hm_rose_arch',topiary:'homes/hm_topiary',fountain:'homes/hm_stone_fountain',urn:'homes/hm_garden_urn',sundial:'homes/hm_sundial',sbench:'homes/hm_stone_bench',herbbeds:'homes/hm_herb_beds',stones:'gardens/ag_stepping_stones',coldf:'gardens/ag_cold_frame',trellis:'gardens/ag_trellis',
 henw:'townlife/p02_hen_white',henb:'townlife/p02_hen_brown',goat:'townlife/p02_goat',smoke:'townlife/chimney_smoke',
 scaff:'mill/support_post',crane:'havora/havora_hand_crane',blocks:'quarry/bc_block_stack',sledge:'quarry/bc_stone_sledge',qtools:'quarry/bc_quarry_tools',rope:'havora/havora_rope_coil',workt:'cottage/workbench',barrow:'common/tc_firewood_cart'};
/* a prop with its empty margin cut away, so it can be stood by its own feet */
const TRIM={};function trim(k,fw){if(TRIM[k])return TRIM[k];const im=IMG[k];if(!im)return null;const W=fw||im.width,c=el('canvas');c.width=W;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,W,im.height,0,0,W,im.height);const d=x.getImageData(0,0,W,im.height).data;let a=W,b=0,t=im.height,m=0;for(let y=0;y<im.height;y++)for(let X=0;X<W;X++)if(d[(y*W+X)*4+3]>30){a=Math.min(a,X);b=Math.max(b,X);t=Math.min(t,y);m=Math.max(m,y)}
 const o=el('canvas');o.width=Math.max(1,b-a+1);o.height=Math.max(1,m-t+1);o.getContext('2d').drawImage(im,a,t,o.width,o.height,0,0,o.width,o.height);return TRIM[k]=o}
/* stand prop k with its left edge at X and its feet at Y */
const std=(x,k,X,Y,o)=>{o=o||{};const im=trim(k,o.fw);if(!im)return 0;if(o.shade)x.fillStyle='rgba(0,0,0,.35)',x.fillRect(X+2|0,Y-2|0,im.width-4,3);x.save();if(o.flip){x.translate((X|0)*2+im.width,0);x.scale(-1,1)}x.drawImage(im,X|0,(Y-im.height)|0);x.restore();return im.width};
/* where each property's walls and rooms stand. w: outer width, s: wall between the hall and the store room, two: a second floor */
const HGEO=[{X:14,w:136,s:80,two:0},{X:14,w:172,s:104,two:1},{X:12,w:186,s:116,two:1},{X:12,w:190,s:118,two:1},{X:24,w:182,s:112,two:1},{X:24,w:182,s:112,two:1}];
const HPAL=[
 {wall:'#a1957a',lo:'#8a7e63',hi:'#b8ac8e',beam:['#4f351f','#79532f','#170e08'],floor:['#6a4a2c','#8f683e','#33210f']},
 {wall:'#a69c80',lo:'#8c8266',hi:'#beb496',beam:['#54341d','#84572f','#170e08'],floor:['#6e4629','#9a6a3d','#33210f']},
 {wall:'#6f5538',lo:'#564027',hi:'#87694a',beam:['#4a3220','#7a5633','#150d07'],floor:['#664526','#8d6439','#2d1c0d']},
 {wall:'#5a4433',lo:'#443225',hi:'#735741',beam:['#3f2a1b','#6c4a2e','#120b06'],floor:['#5a3420','#87512f','#25130a']},
 {wall:'#565a60',lo:'#44474d',hi:'#6b7077',beam:['#5c6066','#828790','#121315'],floor:['#4a4d52','#70757c','#1d1f22']},
 {wall:'#8b8069',lo:'#7a705b',hi:'#a79b7f',beam:['#7a746a','#a59d8d','#171512'],floor:['#5c574d','#8a8272','#211f1b']}];
function homeGeo(t,w,h,cel){const ex=t===5?Math.max(0,Math.min(26,w-346)):0,g=ex?{...HGEO[t],w:HGEO[t].w+ex,s:HGEO[t].s+ex}:HGEO[t],GY=Math.round(h*.63),G=66,U=62;return {t,w,h,HX:g.X,HW:g.w,split:g.X+g.s,GY,G,U,gt:GY-G,ut:GY-G-U,sw:[0,24,24,28,30,42][t],two:!!g.two,top:g.two?GY-G-U:GY-G,CY:GY+12,CH:h-GY-24,YX:(t>=4?g.X+g.w+22:g.X+g.w+12),cel}}
/* ── the sky and the land, which change with the property ── */
function homeSky(r,x,g){const n=rn(41+g.t),{w,GY,t}=g,sk=x.createLinearGradient(0,0,0,GY);sk.addColorStop(0,'#0f1722');sk.addColorStop(.55,'#24323f');sk.addColorStop(.85,'#4a4745');sk.addColorStop(1,'#6b5443');x.fillStyle=sk;x.fillRect(0,0,w,GY);
 for(let i=0;i<34;i++)r(n()*w|0,n()*GY*.5|0,1,1,n()<.3?'#cfd6d2':'#6d7c86');
 const mx=w-34,my=22;lit(x,mx+5,my+5,30,.14,'200,214,220');for(let y=0;y<11;y++){const k=Math.round(5.4*Math.sqrt(1-Math.pow((y-5)/5.6,2)));r(mx+5-k,my+y,2*k,1,'#cdd3c8');}r(mx+3,my+3,2,2,'#aab2aa');r(mx+7,my+6,2,1,'#aab2aa');r(mx+5,my+8,1,1,'#aab2aa');
 /* far hills, then the wood */
 for(let X=0;X<w;X++){const H=26+Math.sin(X*.021+t)*9+Math.sin(X*.05)*4;r(X,GY-56-H|0,1,H+4,'#222d35')}
 for(let i=-4;i<w;i+=7){const H=15+(n()*19|0),B=GY-52;for(let k=0;k<H;k++)r(i+7-(k*7/H|0),B-H+k,1+2*(k*7/H|0),1,k%4===3?'#131b1b':'#18221f')}}
function homeLand(r,x,g){const n=rn(77),{w,h,GY,YX,t}=g,yt=GY-54,im=IMG.till;if(im){x.save();x.beginPath();x.rect(0,yt,w,h);x.clip();for(let Y=yt;Y<h;Y+=32)for(let X=0;X<w;X+=32)x.drawImage(im,64,32,32,32,X,Y,32,32);x.restore()}
 const gv=x.createLinearGradient(0,yt,0,h);gv.addColorStop(0,'rgba(14,20,18,.6)');gv.addColorStop(1,'rgba(14,18,12,.3)');x.fillStyle=gv;x.fillRect(0,yt,w,h);
 for(let i=0;i<60;i++){const X=YX+n()*(w-YX)|0,Y=GY-46+n()*(h-GY+40)|0,k=n();if(k<.5)r(X,Y,1,3,'#54743a'),r(X+2,Y+1,1,2,'#3b5729');else if(k<.72)r(X,Y,2,1,'#6b7a45');else if(k<.86&&t<4){r(X,Y,1,1,['#d8c36a','#c9d0c4','#b86a5a'][i%3]);r(X,Y+1,1,2,'#3b5729')}else r(X,Y,3,2,'#5f5d52'),r(X,Y,3,1,'#7f7c6e')}
 /* the way to the door: trodden earth, then gravel, then flags, then a paved court */
 const py=GY-3,C=t<=2?['#6b5236','#7d6343','#523d27']:['#6d6a61','#86837a','#4a4842'];
 if(t>=4){for(let Y=GY-32;Y<GY+44;Y+=9)for(let X=YX-6-((Y/9|0)%2)*8;X<w;X+=16){const c=n()<.3?'#5c5f63':n()<.5?'#505357':'#565a5e';r(X,Y,15,8,c);r(X,Y,15,1,'#6e7277');r(X+15,Y,1,8,'#2c2e31');r(X,Y+8,16,1,'#2c2e31')}}
 else for(let X=YX-10;X<w+2;X++){const k=(X-YX)/(w-YX),cy=py+4+Math.sin(k*4)*5+k*6,H=5+k*3+(n()*2|0);r(X,cy-H/2|0,1,H,C[0]);r(X,(cy-H/2|0),1,1,C[2]);if(n()<.3)r(X,cy+n()*3-1|0,2,1,C[1]);if(t===3&&X%9===0)r(X,cy-H/2+1|0,1,H-1,C[2])}}
/* ── ground under the house ── */
function homeEarth(r,x,g){const n=rn(53),{w,h,GY,YX}=g,EW=YX-3;r(0,GY,EW,h-GY,'#2b2018');for(let Y=GY+3;Y<h;Y++){const k=(Y-GY)/(h-GY);if(k>.36&&k<.4||k>.7&&k<.73)r(0,Y,EW,1,'#241a13')}
 for(let i=0;i<340;i++)r(n()*EW|0,GY+(n()*(h-GY)|0),1+(n()*3|0),1,n()<.5?'#3a2b1f':'#1f1711');for(let i=0;i<26;i++){const X=n()*(EW-8)|0,Y=GY+8+(n()*(h-GY-14)|0),W=4+(n()*5|0);r(X,Y,W,4,'#4a443c');r(X+1,Y,W-2,1,'#6b655a');r(X+1,Y+4,W-1,1,'#17110c')}
 for(let i=0;i<9;i++){let X=6+n()*(EW-12),Y=GY+3;const L=10+n()*18;for(let k=0;k<L;k++){r(X|0,Y+k|0,1,1,k<L*.6?'#6b5034':'#4d3925');X+=n()<.5?0:(n()<.5?1:-1)}}
 r(0,GY,EW,2,'#4b6a33');r(0,GY+2,EW,1,'#2f4524');for(let y=GY;y<h;y++)r(EW-1+((y*7)%3?0:1),y,2,1,'#17110c')}
/* ── the building ── */
function homeHouse(r,x,g,o){const n=rn(97),{t,HX,HW,split,GY,gt,ut,top,two,CY,CH}=g,P=HPAL[t],B=P.beam,R=HX+HW,f=GY-4,uf=gt-4,stone=t>=4;
 const beam=(X,Y,W,H,c)=>{c=c||B;r(X,Y,W,H,c[2]);r(X+1,Y+1,W-2,H-2,c[0]);W>H?r(X+1,Y+1,W-2,1,c[1]):r(X+1,Y+1,1,H-2,c[1]);if(!stone&&W>H)for(let k=X+9;k<X+W-4;k+=19)r(k,Y+H-3,4,1,c[2])};
 const strut=(X,Y,L,d)=>{for(let k=0;k<L;k++){r(X+d*k,Y+k,4,1,B[0]);r(X+d*k+(d>0?0:3),Y+k,1,1,B[1]);r(X+d*k+(d>0?4:-1),Y+k,1,1,B[2])}};
 const planks=(X,Y,W,H,a,b,c)=>{for(let xx=0;xx<W;xx+=8){r(X+xx,Y,Math.min(8,W-xx),H,n()<.4?b:a);r(X+xx,Y,1,H,c);if(H>16)r(X+xx+3,Y+6+(n()*(H-12)|0),1,3,c)}};
 const ashlar=(X,Y,W,H,a,b,c,s)=>{s=s||9;r(X,Y,W,H,a);for(let yy=0;yy<H;yy+=s){for(let xx=-((yy/s|0)%2)*9;xx<W;xx+=18){const X0=Math.max(X,X+xx),W0=Math.min(17,X+W-X0,xx+17);if(W0<=0)continue;if(n()<.35)r(X0,Y+yy,W0,Math.min(s-1,H-yy),b);r(X0,Y+yy,W0,1,c);r(Math.min(X+W-1,X+Math.max(0,xx+17)),Y+yy,1,Math.min(s,H-yy),'#26282b')}r(X,Y+yy+s-1,W,1,'#2b2d30')}};
 /* a window on the back wall: night behind it, moonlight on the sill */
 const win=(X,Y,W,H,k)=>{r(X-2,Y-2,W+4,H+4,B[2]);r(X-1,Y-1,W+2,H+2,stone?'#7d8289':'#7a5633');r(X,Y,W,H,'#1a2735');for(let i=0;i<W;i++)r(X+i,Y+H-3-(i%3),1,3+(i%3),'#141d1b');r(X+2,Y+2,1,1,'#b9c6d0');r(X+W-4,Y+4,1,1,'#8b98a4');
  if(k==='arch'){r(X-2,Y-2,3,3,P.wall);r(X+W-1,Y-2,3,3,P.wall);r(X,Y-1,2,2,'#7d8289');r(X+W-2,Y-1,2,2,'#7d8289')}
  if(k==='glass'){const C=['#7d2f2a','#b58a3c','#2f5a6e','#4d6b45'];for(let yy=0;yy<H;yy+=3)for(let xx=0;xx<W;xx+=3){r(X+xx,Y+yy,2,2,C[(xx/3+yy/3*3|0)%4])}lit(x,X+W/2,Y+H/2,16,.2,'220,190,140')}
  else{r(X+(W>>1),Y,1,H,B[0]);r(X,Y+(H>>1),W,1,B[0])}
  r(X-3,Y+H+1,W+6,2,stone?'#7d8289':'#8a6039');if(k==='curt'){for(const [a,d] of [[X-5,1],[X+W,0]]){r(a,Y-4,5,H+8,'#5d1c18');r(a+d,Y-4,2,H+8,'#7f2a22')}r(X-6,Y-5,W+12,2,'#b59658')}lit(x,X+W/2,Y+H/2,H,.1,'150,180,210')};
 const shelf=(X,Y,W,fn)=>{r(X,Y,W,3,'#120c07');r(X,Y,W,2,'#6b4a2e');r(X,Y,W,1,'#95693f');r(X+2,Y+3,2,3,'#2a1b11');r(X+W-4,Y+3,2,3,'#2a1b11');fn&&fn()};
 const jar=(X,Y,c,l)=>{r(X,Y-7,6,7,'#0c0806');r(X+1,Y-6,4,5,c);r(X+1,Y-6,1,5,l);r(X+1,Y-8,4,2,'#a8784a')};
 const books=(X,Y,W)=>{let k=0;while(k<W-1){const H=5+(n()*4|0);r(X+k,Y-H,2,H,['#74211a','#3f5a4a','#8a6a34','#3b4f66'][n()*4|0]);r(X+k,Y-H+1,2,1,'#c9a65c');k+=n()<.85?2:4}};
 const plate=(X,Y,W)=>{for(let k=0;k<W;k+=7){r(X+k,Y-6,6,6,'#0c0806');r(X+k+1,Y-5,4,4,'#9aa1a5');r(X+k+2,Y-4,2,2,'#c9cfd0')}};
 const rug=(X,Y,W,a,b,c)=>{r(X,Y,W,3,a);r(X,Y,W,1,b);for(let k=2;k<W-2;k+=5)r(X+k,Y+1,2,1,c);for(let k=0;k<3;k++){r(X-1,Y+k,1,1,c);r(X+W,Y+k,1,1,c)}};
 const painting=(X,Y,W,H,k)=>{r(X,Y,W,H,'#120c07');r(X+1,Y+1,W-2,H-2,'#b59658');r(X+1,Y+1,W-2,1,'#e6c986');r(X+2,Y+2,W-4,H-4,k?'#2d3a3a':'#4a3a2c');if(k){r(X+2,Y+H-7,W-4,3,'#3d4f35');r(X+W-8,Y+4,3,3,'#d8c9a0');r(X+4,Y+H-9,5,4,'#59605f')}else{const c=X+(W>>1);r(c-2,Y+4,4,5,'#c99a72');r(c-4,Y+9,8,H-12,'#6b2a22');r(c-2,Y+3,4,2,'#3a2416')}};
 const chand=(X,Y,W,g2)=>{r(X,Y,1,7,'#5a616b');const c=g2?['#8f7445','#e6c986']:['#33363c','#6a6e75'];r(X-W/2|0,Y+8,W,2,c[0]);r(X-W/2|0,Y+8,W,1,c[1]);r(X,Y+7,1,3,c[1]);for(let k=0;k<4;k++){const a=(X-W/2+2+k*(W-5)/3)|0;r(a,Y+4,2,4,'#e8dfc6');r(a,Y+2,2,2,'#ffd27a')}lit(x,X,Y+6,W*1.5,.3)};
 const lamp=(X,Y)=>{r(X-1,Y,5,2,'#33363c');r(X,Y+2,3,5,'#f0b45a');r(X+1,Y+3,1,3,'#ffe6a6');r(X-1,Y+7,5,1,'#33363c');lit(x,X+1,Y+4,22,.32)};
 /* a stair seen from the side, rising to the left, with its rail */
 const stairs=(X,Y,W,H,k)=>{const N=11;for(let i=0;i<N;i++){const sx=X+W-((i+1)*W/N),sy=Y-((i+1)*H/N);const ww=Math.ceil(W/N)+3;r(sx,sy,ww,3,'#120c07');r(sx,sy,ww,2,k==='stone'?'#7d8289':k==='red'?'#8a2a1e':'#8f683e');r(sx,sy,ww,1,k==='stone'?'#a3a8ae':k==='red'?'#b2442e':'#b98a57');if(k==='stone')r(sx,sy+3,ww,Math.max(0,Math.min(7,Y-sy-3)),'#44474d');else{r(sx+1,sy+3,1,2,'#33210f')}
   if(k!=='ladder'&&i%2===0&&i<N-1){r(sx+2,sy-11,1,11,k==='stone'||k==='red'?'#8f7445':'#5a3f26')}}
  if(k!=='ladder')for(let i=0;i<W;i++){const yy=Y-H/N-11-(i*H/W);if(yy>Y-H-9)r(X+W-i,yy|0,1,2,k==='stone'||k==='red'?'#c9a65c':'#8a6039')}
  /* the string that carries the steps */
  if(k!=='stone')for(let i=0;i<W;i++)r(X+W-i,Y-(i*H/W)-1|0,1,3,'#3a2517')};
 const ladder=(X,Y,H)=>{r(X,Y-H,2,H,'#120c07');r(X+9,Y-H,2,H,'#120c07');r(X,Y-H,1,H,'#8a6039');r(X+9,Y-H,1,H,'#8a6039');for(let y=Y-H+4;y<Y-1;y+=6){r(X+1,y,9,2,'#120c07');r(X+1,y,9,1,'#a8784a')}};
 /* a room: its own wall, a darker top, and a floor */
 const room=(X,Y,W,H,style)=>{if(style==='plaster'){r(X,Y,W,H,P.wall);for(let i=0;i<W*H/42;i++)r(X+(n()*(W-3)|0),Y+(n()*H|0),2,1,n()<.5?P.lo:P.hi);if(n()<2)for(let i=0;i<3;i++){const a=X+8+(n()*(W-20)|0),b=Y+10+(n()*(H-24)|0);r(a,b,7,4,'#7c5a45');r(a,b+1,7,1,'#5a3f30')}}
  else if(style==='wood')planks(X,Y,W,H,P.wall,P.lo,'#33241a');else if(style==='panel'){r(X,Y,W,H,'#6b3a2c');for(let xx=0;xx<W;xx+=10){r(X+xx,Y,1,H,'#5a2f24');r(X+xx+5,Y+8,1,1,'#8f6a42');r(X+xx+4,Y+17,3,1,'#7d4a36')}const dy=Y+H-26;r(X,dy,W,22,P.wall);r(X,dy,W,2,'#87694a');for(let xx=2;xx<W-6;xx+=13){r(X+xx,dy+4,10,14,P.lo);r(X+xx,dy+4,10,1,'#2c1f16');r(X+xx+1,dy+17,9,1,P.hi)}}
  else ashlar(X,Y,W,H,P.wall,P.lo,P.hi);
  const s=x.createLinearGradient(0,Y,0,Y+H);s.addColorStop(0,'rgba(8,6,4,.5)');s.addColorStop(.45,'rgba(8,6,4,.18)');s.addColorStop(1,'rgba(8,6,4,.3)');x.fillStyle=s;x.fillRect(X,Y,W,H);
  r(X,Y+H-4,W,4,P.floor[0]);r(X,Y+H-4,W,1,P.floor[1]);for(let xx=7;xx<W;xx+=stone?18:15)r(X+xx,Y+H-3,1,3,P.floor[2])};
 /* ── roofs. Each is cut open like the rooms, so the space under it belongs to the house too ── */
 const cap=(X,Y,H,s)=>{for(let y=Y;y<Y+H;y+=5){r(X,y,15,5,s?'#565a60':'#6b4438');r(X,y+4,15,1,s?'#2b2d30':'#2e1c17');r(X+((y%2)*6)+3,y,1,4,s?'#2b2d30':'#2e1c17')}r(X,Y,2,H,s?'#6e737a':'#855648');r(X-2,Y-2,19,3,s?'#6e737a':'#855648');r(X-2,Y+1,19,1,'#17110e');g.chim=g.chim||[X+7,Y-2]};
 const gable=(bot,H,ov,C,kind,inside)=>{const W=HW+2*ov,cx=HX+HW/2,TH=kind==='thatch'?9:7;
  /* the space under the rafters */
  for(let y=0;y<H;y++){const k=(y+1)/H,hw=k*W/2;r(cx-hw,bot-H+y,2*hw,1,'#2c1e14')}x.save();x.beginPath();x.moveTo(cx,bot-H);x.lineTo(cx-W/2,bot);x.lineTo(cx+W/2,bot);x.closePath();x.clip();planks(HX-ov,bot-H,W,H,'#4a3424','#403022','#251810');const s=x.createLinearGradient(0,bot-H,0,bot);s.addColorStop(0,'rgba(8,6,4,.72)');s.addColorStop(1,'rgba(8,6,4,.25)');x.fillStyle=s;x.fillRect(HX-ov,bot-H,W,H);beam(cx-W/2,bot-H*.56|0,W,4);beam(cx-2,bot-H,5,H);inside&&inside(cx);x.restore();
  for(let y=-TH;y<H+2;y++){const k=y/H,o1=k*W/2;for(const d of [-1,1]){const X0=d<0?cx-o1-TH*.9:cx+o1-1,ww=y<0?Math.max(0,TH+y):TH+2;if(ww<=0)continue;const c=y%5===4?C[1]:(y+(d>0?2:0))%5===0?C[2]:C[0];r(X0,bot-H+y,ww,1,d>0&&y%5!==0?C[3]:c);r(d<0?X0-1:X0+ww,bot-H+y,1,1,'#120c07');if(kind==='thatch'&&n()<.5)r(d<0?X0-2:X0+ww,bot-H+y,2,1,C[2])}}
  if(kind==='thatch'){r(cx-10,bot-H-TH,20,5,C[1]);r(cx-9,bot-H-TH,18,2,C[2]);for(let k=-8;k<9;k+=4)r(cx+k,bot-H-TH+2,1,4,'#6b4a2e')}else r(cx-6,bot-H-TH,12,3,C[2])};
 const pitched=(bot,H,C,ins)=>{/* a slate roof seen square on, with dormers let into it */for(let y=0;y<H;y++){const k=y/H,i0=Math.round((1-k)*ins),X=HX-9+i0,W=HW+18-2*i0;r(X,bot-H+y,W,1,y%6===5?C[1]:C[0]);if(y%6!==5){for(let i=0;i<W;i+=9)r(X+((i+(y/6|0)*4)%W),bot-H+y,1,1,C[1])}if(y%6===0)for(let i=0;i<W;i+=13)if(n()<.7)r(X+i+1,bot-H+y,7,1,C[2]);r(X-1,bot-H+y,2,1,'#0c0d0f');r(X+W-1,bot-H+y,2,1,'#0c0d0f')}r(HX-9+ins,bot-H-2,HW+18-2*ins,3,C[2]);r(HX-9+ins,bot-H-3,HW+18-2*ins,1,'#0c0d0f');r(HX-11,bot,HW+22,4,'#0c0d0f');r(HX-10,bot,HW+20,2,'#a39a88')};
 const crenel=(X,Y,W,c)=>{for(let k=0;k<W;k+=11){const ww=Math.min(7,W-k);r(X+k-1,Y-8,ww+2,9,'#0c0d0f');r(X+k,Y-7,ww,8,c[0]);r(X+k,Y-7,ww,1,c[1])}r(X-1,Y,W+2,8,'#0c0d0f');r(X,Y,W,7,c[0]);r(X,Y,W,1,c[1]);for(let k=5;k<W;k+=16)r(X+k,Y+1,1,6,'#26282b')};
 const flag=(X,Y,H,c)=>{r(X,Y,1,H,'#b59658');r(X-1,Y-1,3,2,'#e6c986');for(let i=0;i<18;i++){const d=Math.sin(i*.6)*1.4|0;const hh=i>13?8-(i-13):9;r(X+1+i,Y+2+d,1,hh,c||'#8a2a1e');r(X+1+i,Y+2+d,1,1,'#b2442e')}};
 const banner=(X,Y,H,big)=>{const W=big?14:11;r(X-1,Y,W+2,2,'#c9a65c');for(let y=0;y<H;y++){const c=Math.max(0,y-(H-5));for(let i=0;i<W;i++)if(!(c&&Math.abs(i-W/2+.5)<c-.5))r(X+i,Y+2+y,1,1,i<2?'#5a1814':i%5===3?'#a93a28':'#8a2a1e')}const m=X+(W>>1);r(m-1,Y+H*.35|0,3,5,'#e6c986');r(m,Y+(H*.35|0)-2,1,3,'#e6c986');r(m,Y+(H*.35|0)+2,1,2,'#8a2a1e')};
 const tower=(X,W,Y,k)=>{ashlar(X,Y,W,GY-Y,k?'#746d60':'#5c6066',k?'#645e52':'#50545a',k?'#958c7a':'#757a82',8);r(X-1,Y,1,GY-Y,'#0c0d0f');r(X+W,Y,1,GY-Y,'#0c0d0f');const sh=x.createLinearGradient(X,0,X+W,0);sh.addColorStop(0,'rgba(255,240,210,.08)');sh.addColorStop(1,'rgba(6,7,10,.42)');x.fillStyle=sh;x.fillRect(X,Y,W,GY-Y);
   for(let y=Y+22;y<GY-26;y+=34){const c=X+(W>>1);r(c-2,y-1,5,13,'#0c0d0f');r(c-1,y,3,11,'#f0a04a');r(c,y+2,1,7,'#ffd994');lit(x,c,y+5,14,.26)}
   if(k){for(let y=0;y<30;y++){const q=(y+1)/30*(W/2+5);r(X+W/2-q-1,Y-30+y,2*q+2,1,'#0c0d0f');r(X+W/2-q,Y-30+y,2*q,1,y%6===5?'#3f1512':'#74281f');r(X+W/2-q,Y-30+y,q*.6,1,y%6===5?'#5a1e18':'#94392b')}r(X+W/2-1,Y-38,2,9,'#c9a65c');r(X+W/2-2,Y-34,4,2,'#e6c986');r(X-5,Y,W+10,3,'#0c0d0f');r(X-4,Y,W+8,2,'#a59d8d')}
   else{r(X-3,Y+2,W+6,5,'#0c0d0f');r(X-2,Y+2,W+4,4,'#6a6e75');crenel(X-2,Y-4,W+4,['#5c6066','#828790']);}
   r(X-2,GY-8,W+4,8,'#0c0d0f');r(X-1,GY-7,W+2,7,k?'#7d766a':'#676b72');r(X-1,GY-7,W+2,1,k?'#a59d8d':'#8a8f97')};
 if(t>=3)return estate(r,x,g,o,{beam,planks,ashlar,win,cap,crenel,room,stairs,ladder});
 /* ── what stands above the rooms ── */
 if(t===0){gable(top,g.gt>90?58:50,10,['#a5823f','#7d612c','#c9a65c','#8d6c34'],'thatch',cx=>{const y=top-1;/* a straw loft: a pallet, hung herbs, a small round light */r(cx-2,top-34,5,1,'#1a2735');std(x,'hay',cx-36,y);r(cx-34,y-8,40,8,'#0c0806');r(cx-33,y-7,38,7,'#b0935a');r(cx-33,y-7,38,1,'#d6bb7c');r(cx-32,y-10,11,5,'#cbbf9d');r(cx-20,y-8,24,4,'#6b2a22');std(x,'herbs',cx+22,top-6);std(x,'basket',cx+34,y);lit(x,cx+14,y-14,26,.24);r(cx+13,y-7,4,7,'#e8dfc6');r(cx+14,y-10,2,3,'#ffd27a')})}
 else if(t===1){gable(top,g.ut>70?48:40,10,['#74502f','#513520','#9a6c43','#61422a'],'shingle',cx=>{const y=top-1;std(x,'chest',cx-48,y);std(x,'sackpile',cx+20,y);std(x,'herbs',cx+4,top-12);std(x,'herbs',cx-14,top-12);r(cx-26,y-8,12,8,'#0c0806');r(cx-25,y-7,10,6,'#74502f');r(cx-25,y-7,10,1,'#a8784a')});cap(HX+26,top-52,30,0)}
 else if(t===2){const C=['#8a4a32','#62301f','#a96246','#733a28'],H=g.ut>70?52:44,cx=HX+HW/2;/* a gambrel roof over a hay loft */const pts=[];for(let y=0;y<H;y++){const k=y/H;pts.push(k<.42?20+k/.42*46:66+(k-.42)/.58*(HW/2+9-66))}
   pts.forEach((q,y)=>{r(cx-q,top-H+y,2*q,1,'#2c1e14')});x.save();x.beginPath();x.moveTo(cx-20,top-H);pts.forEach((q,y)=>x.lineTo(cx-q,top-H+y));for(let y=H-1;y>=0;y--)x.lineTo(cx+pts[y],top-H+y);x.closePath();x.clip();planks(HX-10,top-H,HW+20,H,'#5a3a28','#4d3122','#2a1910');x.fillStyle='rgba(8,6,4,.34)';x.fillRect(HX-10,top-H,HW+20,H);beam(HX-10,top-H*.58|0,HW+20,4);for(const d of [-46,42])beam(cx+d,top-H,5,H);
   for(const [a,b] of [[-84,0],[-62,0],[-73,16],[46,0],[66,0]])std(x,'hay',cx+a,top-1-b);for(let i=0;i<60;i++)r(cx-80+n()*160|0,top-2-(n()*3|0),4,1,n()<.5?'#c9a65c':'#8f7435');std(x,'rake',cx-24,top-1);lamp(cx+8,top-H*.58+4|0);r(cx-1,top-H,1,12,'#8d7a58');r(cx-4,top-H+12,7,5,'#6a7380');x.restore();
   pts.forEach((q,y)=>{const TH=6;for(const d of [-1,1]){const X0=d<0?cx-q-TH:cx+q;r(X0,top-H+y,TH,1,y%5===4?C[1]:d>0?C[3]:C[0]);if(y%5===0)r(X0,top-H+y,TH,1,C[2]);r(d<0?X0-1:X0+TH,top-H+y,1,1,'#120c07')}});r(cx-27,top-H-5,54,6,'#120c07');r(cx-26,top-H-4,52,4,C[0]);r(cx-26,top-H-4,52,1,C[2]);cap(HX+16,top-H-6,30,1);
   /* weathervane */r(cx,top-H-18,1,14,'#6a6e75');r(cx-6,top-H-14,13,1,'#8f98a4');r(cx-7,top-H-16,4,3,'#8f98a4');r(cx+4,top-H-15,3,1,'#c9a65c')}
 else if(t===3){const H=g.ut>70?52:42;cap(HX+22,top-H-9,26,1);cap(R-44,top-H-9,26,1);pitched(top,H,['#3f4d59','#2b3640','#5b6d7b'],40);for(const X of [HX+44,HX+HW/2-11,R-66]){const y=top-H+9;for(let k=0;k<11;k++)r(X+11-k-2,y-2+k,2*k+4,1,k>8?'#a39a88':'#55646f'),r(X+11-k-3,y-2+k,1,1,'#0c0d0f'),r(X+11+k+2,y-2+k,1,1,'#0c0d0f');r(X-1,y+9,24,19,'#0c0d0f');r(X,y+9,22,18,'#a39a88');r(X,y+9,22,1,'#c9c0ab');r(X+5,y+12,12,13,'#0c0d0f');r(X+6,y+13,10,11,'#e8a04c');r(X+7,y+14,8,6,'#ffd994');r(X+11,y+13,1,11,'#5a3f26');r(X+6,y+18,10,1,'#5a3f26');lit(x,X+11,y+18,20,.26)}}
 else if(t===4){r(HX-4,top-12,HW+8,14,'#0c0d0f');crenel(HX-3,top-7,HW+6,['#5c6066','#828790']);for(const X of [HX+54,HX+116])flag(X,top-34,28)}
 else{/* the great hall's gable stands behind the battlements */const cx=HX+HW/2,H=g.ut>70?52:42;for(let y=0;y<H;y++){const q=(y+1)/H*62;r(cx-q-1,top-8-H+y,2*q+2,1,'#0c0d0f');r(cx-q,top-8-H+y,2*q,1,y%6===5?'#3f1512':'#6b241c');r(cx-q,top-8-H+y,3,1,'#c9a65c');r(cx+q-3,top-8-H+y,3,1,'#8f7445')}
   const ry=top-24;for(let y=-10;y<=10;y++){const q=Math.round(10*Math.sqrt(1-y*y/110));r(cx-q-1,ry+y,2*q+2,1,'#e6c986');r(cx-q+1,ry+y,Math.max(0,2*q-2),1,['#b5533c','#e0a04a','#3f6a86','#e6c176'][Math.abs(y*2+(q|0))%4])}r(cx,ry-9,1,19,'#3a2a1a');r(cx-9,ry,19,1,'#3a2a1a');lit(x,cx,ry,30,.4,'255,200,130');r(cx-1,top-H-20,2,13,'#e6c986');r(cx-4,top-H-15,8,2,'#e6c986');
   crenel(HX-3,top-7,HW+6,['#7a746a','#a59d8d']);r(HX-3,top,HW+6,1,'#c9a65c')}
 /* ── the rooms ── */
 const st0=['plaster','plaster','wood','panel','ash','ash'][t],up0=['','plaster','wood','panel','ash','ash'][t];
 if(two)room(HX,ut,HW,g.U,up0);room(HX,gt,HW,g.G,t===2?'plaster':st0);
 if(t===2){/* fieldstone below, boards above */x.globalAlpha=1;ashlar(HX,gt,HW,g.G-4,'#7b7362','#6a6354','#978d78',8);const s=x.createLinearGradient(0,gt,0,GY);s.addColorStop(0,'rgba(8,6,4,.5)');s.addColorStop(1,'rgba(8,6,4,.2)');x.fillStyle=s;x.fillRect(HX,gt,HW,g.G-4)}
 if(t===5){for(const Y of two?[ut,gt]:[gt]){r(HX,Y+9,HW,2,'#8f7445');r(HX,Y+9,HW,1,'#c9a65c')}}
 const hx=HX+7;
 /* hall */
 if(t===1){strut(HX+44,gt+5,14,1);strut(split-6,gt+5,14,-1)}
 if(t<4){win(HX+(t?54:50),gt+13,t===3?14:12,t===3?18:13,t===3?'curt':'')}else win(HX+(t===5?59:50),gt+(t===5?14:15),11,22,t===5?'glass':'arch');
 const grand=t>=3;if(grand){/* a carved overmantel */r(hx-2,gt+6,40,16,'#0c0806');r(hx-1,gt+7,38,14,t>3?'#4a4d52':'#54361f');r(hx-1,gt+7,38,1,t>3?'#7d8289':'#8a6039');if(t===3)painting(hx+10,gt+7,17,13,1);else{std(x,'shieldw',hx+2,gt+36)}}
 std(x,'hearth',hx,f);lit(x,hx+18,f-14,t>3?64:54,.46);
 if(t===0){shelf(HX+46,gt+34,22,()=>{jar(HX+48,gt+34,'#7f3a26','#b8603c');jar(HX+55,gt+34,'#6d7a3f','#93a35a');});rug(HX+44,f+1,26,'#5e4a34','#7a6146','#8f7a5a');std(x,'table',HX+48,f);std(x,'bread',HX+48,f-12);ladder(HX+68,f,g.G-4);r(HX+66,gt-1,15,6,'#120c07');std(x,'broom',hx+34,f-1)}
 if(t===1){shelf(HX+68,gt+26,28,()=>{plate(HX+69,gt+26,14);jar(HX+85,gt+26,'#b08b3e','#dcb865')});rug(HX+40,f+1,42,'#74211a','#9c3a2a','#c9a65c');std(x,'desk',HX+44,f);}
 if(t===2){shelf(HX+70,gt+24,26,()=>{jar(HX+72,gt+24,'#7f3a26','#b8603c');jar(HX+79,gt+24,'#b08b3e','#dcb865');jar(HX+86,gt+24,'#6d7a3f','#93a35a')});std(x,'counterK',HX+44,f);std(x,'herbs',HX+45,gt+22);}
 if(t===3){rug(HX+40,f+1,48,'#74211a','#a93a28','#e6c986');std(x,'hallr',HX+44,f);std(x,'jug',HX+50,f-21);chand(HX+66,gt+4,26,1);}
 if(t===4){banner(HX+70,gt+8,26);rug(HX+40,f+1,46,'#5a1814','#8a2a1e','#c9a65c');std(x,'hallt',HX+44,f);plate(HX+48,f-22,14);chand(HX+58,gt+4,24)}
 if(t===5){rug(HX+38,f+1,56,'#74211a','#b2442e','#e6c986');std(x,'seat',HX+53,f);banner(HX+41,gt+12,26,1);banner(HX+73,gt+12,26,1);chand(HX+64,gt+3,18,1)}
 /* stairs, standing against the store-room wall */
 if(two){const sx=split-(t>=3?26:24);stairs(sx,f,t>=3?26:24,g.G,t===4?'stone':t===5?'red':'wood');}
 /* the store room */
 const sw=R-split,cols=[split+8,split+8+31];if(t<4)win(split+(sw>>1)-3,gt+11,10,9);else{lamp(split+(sw>>1)+2,gt+10)}
 const spots=[[1,0],[32,0],[1,25],[32,25]];const cn=o.chests;const shelfY=f-24;
 if(cn>2){beam(split+7,shelfY,Math.min(62,sw-9),3,['#5a3f26','#8a6039','#120c07'])}
 if(cn<2){std(x,'sacktall',split+(cn?40:10),f);if(!cn)std(x,'basket',split+31,f-1);}
 for(let i=0;i<cn;i++){const s=spots[i];IMG['chest'+(i+1)]=IMG['chest'+(i+1)]||chestFront(i+1,1);const im=IMG['chest'+(i+1)];x.drawImage(im,split+7+s[0]|0,f-s[1]-im.height|0)}
 beam(split,gt+4,5,g.G-4);
 /* upstairs: the training floor, then the bedroom */
 if(two){const well=split-(t>=3?26:24);/* the stairwell and its rail */r(well,uf,t>=3?26:24,4,'#0c0806');for(let k=0;k<(t>=3?26:24);k+=5)r(well+k,uf-10,1,10,stone||t===5?'#8f7445':'#5a3f26');r(well-1,uf-11,(t>=3?27:25),2,stone||t===5?'#c9a65c':'#8a6039');
  if(t===1){strut(HX+4,ut+5,12,1);strut(split-6,ut+5,12,-1)}
  if(t===5)win(HX+50,ut+14,10,20,'glass');else if(t===4)win(HX+51,ut+14,8,20,'arch');else win(HX+(t===1?56:62),ut+13,12,13,t===3?'curt':'');
  if(o.dummy)std(x,'dummy',HX+16,uf);else{/* bare boards and a chest until a skill is unlocked */std(x,'dummy',HX+16,uf)}
  if(t===1)std(x,'rack',HX+46,uf);else if(t===2){std(x,'rack',HX+46,uf)}else if(t===3){painting(HX+3,ut+12,13,16,0);std(x,'rack',HX+48,uf)}else{std(x,t===5?'armst':'astand',HX+61,uf)}
  if(t>=3)rug(HX+6,uf+1,50,t===5?'#2f4556':'#3f4a3a',t===5?'#4a687e':'#5c6b50','#c9a65c');lamp(HX+(t>=3?42:44),ut+8);
  const bx=split+8;if(t>=3){/* a canopied bed */const c=t===5?['#5a1814','#8a2a1e','#e6c986']:['#2f4a3c','#456653','#c9a65c'];r(bx-2,ut+8,32,6,'#0c0806');r(bx-1,ut+9,30,4,c[1]);r(bx-1,ut+12,30,1,c[2]);std(x,'bed',bx+1,uf);for(const X of [bx-1,bx+25]){r(X,ut+13,4,uf-ut-13,c[0]);r(X,ut+13,1,uf-ut-13,c[1])}}else if(t===2)farmBed(r,bx,uf);else std(x,'bed',bx,uf);
  if(t===2){std(x,'kitc',R-27,uf);std(x,'candle',R-24,uf-30)}else std(x,'wardrobe',R-31,uf);
  beam(split,ut+4,5,g.U-4)}
 /* ── posts, floors, footings ── */
 const T0=two?ut:gt;if(!stone&&t!==5){for(const X of [HX-5,R-1])beam(X,T0,6,GY-T0);beam(HX-5,T0-2,HW+10,5);}
 if(two){beam(HX-5,gt-2,HW+10,5);r(split-(t>=3?26:24),gt-2,t>=3?25:23,5,'#0c0806')}else{r(HX+67,gt-2,13,5,'#0c0806');ladder(HX+68,gt+8,14)}
 if(t>=4){tower(HX-20,18,t===5?ut-24:ut-20,t===5);tower(R+2,18,t===5?ut-24:ut-20,t===5);if(t===5){for(const X of [HX-17,R+5])banner(X,ut+34,34)}else for(const X of [HX-16,R+6])banner(X,ut+16,30)}
 if(t===3){/* a dressed stone foot */for(let X=HX-7;X<R+7;X+=16){r(X,GY-1,15,8,'#8d8576');r(X,GY-1,15,1,'#b3aa97');r(X+15,GY-1,1,8,'#3b372f')}r(HX-8,GY+7,HW+16,1,'#120c07')}
 else{const X0=t>=4?HX-22:HX-6,W0=t>=4?HW+44:HW+12;r(X0,GY,W0,5,'#120c07');r(X0+1,GY+1,W0-2,3,t===0?'#5b564b':'#5c6066');r(X0+1,GY+1,W0-2,1,t===0?'#7b7566':'#7d8289');if(t<3)for(let X=X0+7;X<X0+W0-4;X+=13)r(X,GY+1,1,3,'#26231e')}
 /* outside, against the wall */
 if(t===0){for(let k=0;k<3;k++)r(HX-3,GY-20+k*5,2,3,'#4b6a33');std(x,'planter',HX-14>0?HX-14:0,GY+2)}
 if(t===1)std(x,'flowerb',0,GY+1,{});
 if(t===3){for(let y=GY-4;y>ut+8;y-=4){const q=3+Math.sin(y*.3)*2|0;r(HX-7-(q>>1),y,q+3,3,'#3d5a34');r(HX-6-(q>>1),y,2,1,'#5d7f49')}}}
/* the Cellar, richer with every upgrade. lv 0 is the bare dug room that comes with the Farmstead */
function homeCellar(r,x,g,lv){if(g.t>=3)return estateCellar(r,x,g,lv);const n=rn(311),{HX,HW,CY,CH,GY,split}=g,R=HX+HW,b=CY+CH-4,st=lv>=2,mid=CY+Math.round(CH*.46);
 r(HX,CY,HW,CH,st?'#4b4640':'#3f3024');if(st)for(let yy=0;yy<CH;yy+=8){for(let xx=-((yy/8)%2)*7;xx<HW;xx+=14){if(xx>=0)r(HX+xx,CY+yy,1,Math.min(8,CH-yy),'#34302b');if(n()<.4&&xx>=0&&xx<HW-9)r(HX+xx+2,CY+yy+1,6,1,'#5d574f')}r(HX,CY+yy,HW,1,'#34302b')}
 else{for(let i=0;i<HW*CH/26;i++)r(HX+(n()*(HW-3)|0),CY+(n()*CH|0),3,1,n()<.5?'#4d3b2c':'#33261b');for(let i=0;i<12;i++){const X=HX+4+n()*(HW-14)|0,Y=CY+8+n()*(CH-20)|0;r(X,Y,7,4,'#57504a');r(X,Y,7,1,'#6e665c')}}
 const s=x.createLinearGradient(0,CY,0,CY+CH);s.addColorStop(0,'rgba(8,6,4,.6)');s.addColorStop(.5,'rgba(8,6,4,.26)');s.addColorStop(1,'rgba(8,6,4,.4)');x.fillStyle=s;x.fillRect(HX,CY,HW,CH);
 r(HX,b,HW,4,st?'#3b3833':'#33261b');r(HX,b,HW,1,st?'#6b665c':'#5a4632');for(let xx=8;xx<HW;xx+=17)r(HX+xx,b+1,1,3,'#17110c');
 r(HX,CY,HW,5,'#2a1b11');r(HX,CY+4,HW,1,'#120c07');for(let X=HX+6;X<R-4;X+=22){r(X,CY,6,5,'#5a3f26');r(X,CY,6,1,'#8a6039')}
 const post=X=>{r(X,CY+5,6,CH-9,'#120c07');r(X+1,CY+5,4,CH-9,lv>=3?'#6b665c':'#5a3f26');r(X+1,CY+5,1,CH-9,lv>=3?'#8d877b':'#8a6039');for(let k=0;k<9;k++){r(X-1-k,CY+5+(8-k),2,1,'#5a3f26');r(X+5+k,CY+5+(8-k),2,1,'#5a3f26')}};
 /* steps down from the hall */
 const sx=split-26,H=b-CY;r(sx+6,CY,13,5,'#0c0806');for(const X of [sx+7,sx+16]){r(X,CY,3,H,'#120c07');r(X,CY,2,H,st?'#74502f':'#5a3f26');r(X,CY,1,H,'#a8784a')}for(let y=CY+7;y<b-2;y+=7){r(sx+9,y,7,2,'#120c07');r(sx+9,y,7,1,'#a8784a')}
 const jar=(X,Y,c,l)=>{r(X,Y-8,6,8,'#0c0806');r(X+1,Y-7,4,6,c);r(X+1,Y-7,1,6,l);r(X+1,Y-9,4,2,'#c9b98e')};const J=[['#7f3a26','#b8603c'],['#6d7a3f','#93a35a'],['#b08b3e','#dcb865'],['#8a5a78','#b17f9d'],['#4d6a78','#7c9aa8']];
 const shelf=(X,Y,W,k)=>{r(X,Y,W,4,'#0c0806');r(X,Y,W,3,'#5a3f26');r(X,Y,W,1,'#8a6039');r(X+2,Y+3,2,5,'#33241a');r(X+W-4,Y+3,2,5,'#33241a');for(let i=0;i<k&&i*7+8<W;i++)jar(X+3+i*7,Y,...J[(i*3+Y)%5])};
 const ham=(X)=>{r(X+2,CY+5,1,7,'#8d7a58');r(X,CY+12,6,8,'#0c0806');r(X+1,CY+12,4,7,'#8a4632');r(X+1,CY+13,1,4,'#b8694a');r(X+2,CY+19,2,3,'#d8c9a0')},onion=X=>{r(X+1,CY+5,1,5,'#8d7a58');for(let i=0;i<4;i++){r(X+(i%2)*2-1,CY+9+i*3,4,3,'#0c0806');r(X+(i%2)*2,CY+9+i*3,2,2,'#c98a4a')}};
 const lx=HX+4,rx=split+4,A0=sx-lx-4,B0=R-rx-4;
 if(!lv){std(x,'sacktall',lx+4,b);std(x,'barrel',lx+30,b);std(x,'ladder',rx+30,b);lit(x,lx+20,b-16,34,.16)}
 else{shelf(lx,mid,A0,lv>1?20:5);std(x,'turnips',lx+2,b);std(x,'barrel',lx+22,b);std(x,'sacktall',lx+48,b);onion(lx+8);onion(lx+20);if(lv>=2){ham(lx+34);ham(lx+44);std(x,'apples',lx+66>sx-20?sx-22:lx+66,b);shelf(rx,mid,B0,12)}else{std(x,'sackpile',rx+4,b)}
  if(lv===2){std(x,'cask',rx,b);std(x,'sackpile',rx+36,b)}if(lv>=3){std(x,'wine',rx,b);std(x,lv>=4?'cask':'sackpile',rx+(B0>58?30:28),b);std(x,'pots',lx+66>sx-20?sx-26:lx+68,b)}if(lv>=5){std(x,'bottles',rx+2,mid);std(x,'cask',lx+18,b)}
  post(split-1);if(lv>=3)post(HX+(sx-HX)/2|0)}
 /* a lantern on the beam */
 for(const X of lv>=2?[lx+56,rx+32]:[sx-14]){r(X,CY+5,1,6,'#5a616b');r(X-3,CY+11,7,8,'#0c0806');r(X-2,CY+12,5,6,'#f0b45a');r(X-1,CY+13,3,3,'#ffe6a6');lit(x,X,CY+15,46,.42)}
 r(HX-1,CY-1,HW+2,1,'#120c07');r(HX-1,CY,1,CH,'#120c07');r(R,CY,1,CH,'#120c07');r(HX-1,CY+CH,HW+2,1,'#120c07')}
/* ── what stands around the property ── */
function homeGrounds(r,x,g){const {t,w,h,GY,YX}=g,YW=w-YX,back=GY-36;if(t>=3){estateLand(r,x,g);return estateGrounds(r,x,g)}
 if(t===0){std(x,'alder',w-58,back+6);std(x,'bushA',YX+24,back);std(x,'bushA',w-88,back+4)}
 if(t===1){std(x,'oak',w-62,back+4);std(x,'hedge',YX+6,back);std(x,'hedge',YX+42,back);std(x,'bushA',w-90,back+4)}
 if(t===2){const im=trim('barn');if(im){x.save();x.beginPath();x.rect(YX-8,0,w,back+4);x.clip();std(x,'barn',w-im.width-2,back+2);x.fillStyle='rgba(14,18,26,.34)';x.globalCompositeOperation='source-atop';x.fillRect(w-im.width-2,0,im.width,0);x.restore()}std(x,'hayrick',YX+2,back+5)}
 if(t===3){/* a garden wall with clipped trees */for(let X=YX-4;X<w;X+=14){r(X,back-15,13,17,'#6d675b');r(X,back-15,13,1,'#938b7b');r(X,back-7,13,1,'#46423a');r(X+13,back-15,1,17,'#46423a')}r(YX-6,back-19,w,4,'#8d8576');r(YX-6,back-19,w,1,'#b3aa97');r(YX-6,back+2,w,1,'#17150f');for(const X of [YX+4,YX+YW*.42|0,w-30])std(x,'topiary',X,back+8)}
 if(t>=4){/* the curtain wall */const c=t===5?['#746d60','#645e52','#958c7a']:['#565a60','#4a4d53','#70757c'],H=t===5?56:46,y=back-H;for(let yy=0;yy<H+6;yy+=8)for(let X=YX-2-((yy/8)%2)*8;X<w;X+=16){r(X,y+yy,15,7,(X*3+yy)%5<2?c[1]:c[0]);r(X,y+yy,15,1,c[2]);r(X+15,y+yy,1,8,'#26282b');r(X,y+yy+7,16,1,'#26282b')}for(let X=YX-2;X<w;X+=12){r(X,y-8,8,9,'#0c0d0f');r(X+1,y-7,6,8,c[0]);r(X+1,y-7,6,1,c[2])}
  const gx=YX+YW*.56|0;r(gx-17,y+14,34,H-8,'#0c0d0f');for(let k=0;k<12;k++)r(gx-15+(k<5?4-k:0),y+16+k,30-2*(k<5?4-k:0),1,'#17120e');r(gx-15,y+27,30,H-21,'#17120e');for(let X=gx-13;X<gx+14;X+=5)r(X,y+18,2,H-12,'#4a4d52');for(let Y=y+22;Y<back+4;Y+=7)r(gx-15,Y,30,1,'#4a4d52');lit(x,gx,back-6,26,.16);
  for(const X of [gx-34,gx+22]){r(X,y+12,12,1,'#c9a65c');for(let yy=0;yy<24;yy++)r(X,y+13+yy,12-(yy>19?(yy-19)*2:0),1,'#8a2a1e');r(X+4,y+19,4,6,'#e6c986')}
  
  const v=x.createLinearGradient(0,y-8,0,back+6);v.addColorStop(0,'rgba(10,14,22,.5)');v.addColorStop(1,'rgba(10,14,22,.16)');x.fillStyle=v;x.fillRect(YX-2,y-8,w,H+14)}}
/* the front of the yard, past the Garden */
function homeFront(r,x,g){const {t,w,h,YX}=g;if(t>=3)return estateFront(r,x,g);if(t===0){for(let X=YX+2;X<w;X+=30)std(x,'fencew',X,h-1)}else if(t===1){for(let X=YX+1;X<w;X+=37)std(x,'fence2',X,h-1)}else if(t===2){for(let X=YX+1;X<w;X+=30)std(x,'fencew',X,h-1)}else if(t===3){for(let X=YX+2;X<w;X+=38)std(x,'hedge',X,h-1)}else{r(YX,h-10,w,10,'#0c0d0f');for(let X=YX;X<w;X+=15){r(X,h-9,14,9,t===5?'#746d60':'#565a60');r(X,h-9,14,1,t===5?'#a59d8d':'#828790')}}}
/* the shape of the next property against the sky, no more than a darker patch of night with moonlight on its edge */
const HSIL={};function homeShade(t,w,h){const k=t+'x'+w+'x'+h;if(HSIL[k])return HSIL[k];const g=homeGeo(t,w,h),c=el('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=false;const r=(X,Y,W,H,col)=>{x.fillStyle=col;x.fillRect(X,Y,W,H)};homeHouse(r,x,g,{chests:0,dummy:0});
 const d=x.getImageData(0,0,w,h),a=d.data,o=new Uint8ClampedArray(a.length);const on=(X,Y)=>X>=0&&Y>=0&&X<w&&Y<h&&a[(Y*w+X)*4+3]>235;for(let Y=0;Y<g.GY;Y++)for(let X=0;X<w;X++){if(!on(X,Y))continue;const e=!on(X,Y-1)||!on(X-1,Y)||!on(X+1,Y),i=(Y*w+X)*4;o[i]=e?150:104;o[i+1]=e?172:128;o[i+2]=e?188:148;o[i+3]=e?96:30}d.data.set(o);x.putImageData(d,0,0);return HSIL[k]=c}

/* the yard's animals, drawn small enough to stand beside a hero: [frames][x, y, w, h, colour] */
const beast=(k)=>{if(IMG['b_'+k])return IMG['b_'+k];const F=k==='goat'?26:15,H=k==='goat'?21:13,N=8,c=el('canvas');c.width=F*N;c.height=H;const x=c.getContext('2d');
 for(let i=0;i<N;i++){const f=figure(F,H,r=>{if(k==='goat'){const d=i>3?1:0;r(6,7,13,7,'#b8ad98');r(6,7,13,2,'#d8cfbb');r(7,13,2,6,'#8f8573');r(11,13,2,6,'#7d7363');r(15,13,2,6,'#8f8573');r(17,13,2,6,'#7d7363');r(19,8,1,3,'#d8cfbb');r(2,4+d*3,5,5,'#cbc1ac');r(1,7+d*3,2,2,'#a5846c');r(4,5+d*3,1,1,'#1a1410');r(4,1+d*3,1,3,'#6b5a44');r(6,2+d*3,1,2,'#6b5a44');r(3,9+d*3,1,2,'#e6dfcd')}
  else{const w=k==='henw',a=w?'#cfcabd':'#8a5230',b=w?'#eeeade':'#b06f42',d=w?'#9a9488':'#5f3620',p=i>4&&i<7;r(4,5,7,4,a);r(4,5,6,1,b);r(5,8,5,1,d);r(10,3,2,4,a);r(11,2,1,2,b);r(5,6,3,2,d);if(p){r(2,7,3,2,b);r(1,9,2,1,'#d8a23c');r(3,6,2,1,'#b2342a')}else{r(3,2,2,4,b);r(2,3,1,1,'#d8a23c');r(3,1,2,1,'#b2342a');r(3,5,1,1,'#b2342a');r(3,3,1,1,'#1a1410')}r(6,9,1,2,'#d8a23c');r(8,9,1,2,'#c08c30')}});x.drawImage(f,i*F,0)}return IMG['b_'+k]=c};
/* the Cottage's picture: the shipped strip shows a tent for this property, so the thatched house is drawn here to match its name */
const cottagePic=()=>figure(64,64,(r,x)=>{const n=rn(5);r(6,52,52,8,'#5f7f3a');r(8,50,48,3,'#6f9145');for(let i=0;i<30;i++)r(6+n()*50|0,51+n()*8|0,2,1,'#48662c');r(14,32,36,20,'#b5a888');r(14,32,36,2,'#8a7e63');for(let i=0;i<20;i++)r(15+n()*33|0,34+n()*16|0,2,1,'#9a8e70');for(const X of [14,30,47])r(X,32,3,20,'#54341d');r(14,49,36,3,'#5c574d');r(20,38,8,14,'#3a2416');r(21,39,6,13,'#74502f');r(25,45,1,2,'#d8b46c');r(36,38,8,8,'#3a2416');r(37,39,6,6,'#e8a04c');r(39,39,1,6,'#3a2416');r(37,41,6,1,'#3a2416');for(let y=0;y<20;y++){const q=5+y*1.25;r(32-q,14+y,2*q,1,y%5===4?'#7d612c':'#a5823f');for(let i=0;i<4;i++)r(32-q+n()*2*q|0,14+y,2,1,'#c9a65c')}r(7,33,50,2,'#7d612c');r(26,12,12,3,'#c9a65c');r(42,8,6,12,'#6b655a');r(42,8,6,2,'#8d877b');r(10,46,6,6,'#74502f');r(10,44,6,3,'#5f7f3a');r(11,43,1,1,'#d8c36a');r(14,43,1,1,'#b86a5a')});
