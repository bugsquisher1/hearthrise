import re
D='/home/user/hearthrise/docs/design/ui-overhaul/'
O='/home/user/scripts/orig/'
src=open(O+'H-inventory.html').read()
# shared HUD css (party plate, place banner, menu, chat) and its 1366 rules, copied from the original screens
hud_css=src[src.index('.world{'):src.index('/* a docked window')]
hud_css+=""".win{position:absolute;z-index:5;display:flex;flex-direction:column;background:var(--body)}
.wf{display:flex;align-items:center;gap:10px;padding:8px 2px 0;box-shadow:inset 0 var(--ap) 0 var(--earth2);margin-top:auto}
.wf .sp{flex:1}
.off{opacity:.45}
.why{font:600 14.5px var(--sans);color:var(--stone)}
.whead .who{font:600 16px var(--sans);color:var(--stone)}
.btn-i.on{color:var(--bone1)}
@media (max-width:1500px){
  .party{width:300px}.chat{width:250px;font-size:14.5px}.chat p:first-of-type{display:none}
  .place h1{font-size:22px}.place .row{gap:10px}
  .mi{padding:2px 4px}.mi img{width:28px;height:28px}
  .whead h2{font-size:18px}.wline{padding:5px 0}.wline p{font-size:16px}
}
"""
body=src[src.index('<body>')+6:src.index('<div class="win')]
party_plate=body[body.index('<div class="party'):body.index('<div class="place')]
rest_hud=body[body.index('<div class="place'):]
def hud(active,plate=True):
    h=('<div class="world"></div><div class="dimL"></div>'+(party_plate if plate else '')+rest_hud)
    h=h.replace('<div class="mi on">','<div class="mi">')
    return h.replace('<div class="mi"><img src="img/ic-%s.png">'%active,'<div class="mi on"><img src="img/ic-%s.png">'%active)
A='../../../assets/icons-bundle/pixel/'
def esc_head(title,who=''):
    return ('<div class="whead"><h2>%s</h2>%s<div class="x"><span class="key">Esc</span></div></div>'
            %(title,'<span class="who">%s</span>'%who if who else ''))

# ---------------- INVENTORY ----------------
inv_css=r"""
.inv{right:6px;top:78px;bottom:6px;width:1160px;padding:6px 10px 8px}
.placeAt{left:calc((100% - 1160px + 340px)/2)}
.inv .body{display:grid;grid-template-columns:428px 656px;gap:16px;min-height:0;margin-top:2px}
/* the doll: worn pieces round a stone alcove, the hero standing on a dais */
.plate{display:grid;grid-template-columns:76px 1fr 76px;gap:6px;padding:8px;background:var(--void);
  border:calc(3*var(--ap)) solid transparent;border-image:url(img/v2-plate.png) 3 / calc(3*var(--ap)) stretch;image-rendering:pixelated}
.plate .col{display:flex;flex-direction:column;gap:6px}
.plate .mid{display:flex;flex-direction:column;gap:6px;min-width:0}
.plate .nm{display:flex;align-items:center;justify-content:center;gap:8px;font:700 18px var(--sans);height:36px}
.plate .nm .role{font:600 14.5px var(--sans);color:var(--stone)}
.alcove{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:6px;
  background:url(img/inv-wall.png) 0 0/32px 32px;image-rendering:pixelated;box-shadow:inset 0 0 0 var(--ap) var(--iron0),inset 0 calc(4*var(--ap)) 0 var(--void)}
.figure{width:128px;height:160px;background:url(img/hero-druid.png) no-repeat -76px -84px/256px 256px;image-rendering:pixelated;position:relative;z-index:1;margin-bottom:-30px}
.dais{width:192px;height:56px;background:url(img/inv-dais.png) 0 0/192px 56px;image-rendering:pixelated}
.hands{display:flex;gap:6px;justify-content:center}
.ds{width:76px;height:76px}
.ds img{width:64px;height:64px}
.ds.held img{opacity:.3}
.upm{position:absolute;right:2px;top:2px;width:18px;height:12px;background:url(img/up-mark.png) 0 0/18px 12px;image-rendering:pixelated}
/* the stats in one fixed order; a compare column only while a piece is picked */
.stats{margin-top:14px;display:flex;flex-direction:column;gap:1px}
.stats .sect{margin-bottom:4px}
.st{display:grid;grid-template-columns:1fr 70px;align-items:baseline;font:600 16px var(--sans);color:var(--bone0);padding:1px 2px}
.stats.cmpg .st{grid-template-columns:1fr 70px 110px}
.st b{text-align:right;color:var(--bone1);font-weight:700}
.st>:nth-child(n+2){text-align:right;font-weight:700}
.st.hd{font:500 14.5px var(--sc);color:var(--stone);letter-spacing:.03em}
.st.hd span{text-align:right}
/* the bag column */
.bagcol{position:relative;min-width:0}
.tools{display:flex;gap:8px;align-items:center}
.field{flex:1;display:flex;align-items:center;gap:8px;background:var(--void);box-shadow:inset 0 0 0 var(--ap) var(--iron0);padding:6px 10px;font:500 16px var(--sans);color:var(--stone2)}
.drop{background:var(--void);box-shadow:inset 0 0 0 var(--ap) var(--iron0);padding:6px 10px;font:600 16px var(--sans);color:var(--bone0);display:flex;gap:10px;white-space:nowrap}
.drop::after{content:"";width:8px;height:8px;margin-top:5px;box-shadow:inset -2px -2px 0 var(--stone);transform:rotate(45deg)}
.count{display:flex;align-items:baseline;gap:10px;margin:10px 2px 6px;font:600 16px var(--sans);color:var(--stone)}
.count b{color:var(--bone1)}
.count.full,.count.full b{color:var(--torch0)}
.bag{padding:2px;border:calc(4*var(--ap)) solid transparent;border-image:url(img/v2-leather-frame.png) 4 fill / calc(4*var(--ap)) stretch;image-rendering:pixelated;
  background:url(img/v2-leather.png) 0 0/64px 64px;background-clip:padding-box}
.grid{display:grid;grid-template-columns:repeat(8,76px);gap:4px}
.pk{width:76px;height:76px}
.pk img{width:64px;height:64px}
.pk .n{position:absolute;right:3px;bottom:1px;font:700 14.5px var(--sans);color:var(--bone1);text-shadow:0 2px 0 var(--void),1px 0 0 var(--void),-1px 0 0 var(--void),0 -1px 0 var(--void)}
.pk.e{opacity:.8}
/* Rare keeps the game's frost rim. No gold rims in the bag. */
.rare::after{content:"";position:absolute;inset:-6px;border:6px solid transparent;border-image:url(../../../assets/ui/std-frame-rare.png) 3 / 6px stretch;image-rendering:pixelated;pointer-events:none}
.pk.cant img{filter:grayscale(.6) brightness(.55)}
.pk.cant{background:rgba(142,31,31,.45)}
.pk.pick{box-shadow:0 0 0 var(--ap) var(--void),0 0 0 calc(2*var(--ap)) var(--bone1)}
.pk.hov{box-shadow:0 0 0 var(--ap) var(--void),0 0 0 calc(2*var(--ap)) var(--iron3)}
.pk.sel{box-shadow:0 0 0 var(--ap) var(--void),0 0 0 calc(2*var(--ap)) var(--bone0)}
.pk.sel .tick{position:absolute;left:3px;top:3px;width:12px;height:12px;background:var(--bone1);box-shadow:0 0 0 2px var(--void),inset -2px -2px 0 var(--bone0)}
/* the fixed details panel: same place, same height, one of four states */
.det{height:184px;margin-top:10px;padding:12px 14px;background:var(--void);box-shadow:inset 0 0 0 var(--ap) var(--earth2);display:flex;flex-direction:column;gap:8px;overflow:hidden}
.pick-row{display:grid;grid-template-columns:76px 1fr auto;gap:6px 14px;align-items:center}
.pick-row .sock{width:76px;height:76px;grid-row:span 2}
.pick-row .sock img{width:64px;height:64px}
.pick-row h3{font:700 18px var(--sans);color:var(--bone1)} .pick-row h3 small{font:600 14.5px var(--sans);color:var(--stone);margin-left:8px}
.cmp{display:flex;gap:14px;font:700 16px var(--sans);align-items:baseline;flex-wrap:wrap}
.cmp .dim{font-weight:600}
.acts{display:flex;gap:8px;align-items:center}
.det .foot{display:flex;gap:16px;align-items:center;margin-top:auto;font:600 14.5px var(--sans);color:var(--stone)}
.det .foot .sp{flex:1}
.seltop{display:flex;align-items:baseline;gap:12px}
.seltop b{font:700 18px var(--sans)} .seltop .sp{flex:1}
.up-row{display:grid;grid-template-columns:40px 1fr auto auto;gap:12px;align-items:center;font:600 16px var(--sans)}
.up-row .sock{width:40px;height:40px} .up-row .sock img{width:32px;height:32px}
.up-row .cmp{font-size:14.5px;gap:10px}
/* a worse or mixed swap is quiet: no button plate, stone words */
.up-row.worse{color:var(--stone)}
.up-row.worse .sock img{opacity:.6}
.quiet{font:700 14.5px var(--sc);color:var(--stone);letter-spacing:.04em;padding:2px 10px}
/* hover card: opens OUTSIDE the window, to its left over the world, level with the hovered pocket. Never over pockets or buttons. */
.tip{position:fixed !important;left:auto !important;right:calc(100vw - 754px + 14px) !important;top:var(--ty,200px) !important}
.tip::after{top:18px !important;left:auto !important;right:-20px;border:8px solid transparent;border-left:10px solid var(--iron2) !important;border-bottom:8px solid transparent !important}
@media (max-width:1500px){.tip{right:calc(100vw - 536px + 12px) !important;top:var(--ty2,150px) !important}}
.bagwrap{position:relative}
.tip{position:absolute;z-index:20;top:calc(100% + 14px);width:340px;padding:12px 14px;display:flex;flex-direction:column;gap:6px;background:var(--void);
  border:calc(3*var(--ap)) solid transparent;border-image:url(img/v2-plate.png) 3 / calc(3*var(--ap)) stretch;image-rendering:pixelated;box-shadow:0 0 0 2px var(--void)}
.tip::after{content:"";position:absolute;top:-22px;left:var(--ax,24px);border:8px solid transparent;border-bottom:10px solid var(--iron2)}
.tip .req{font:700 16px var(--sans);color:var(--blood1)}
.tip h4{font:700 18px var(--sans);color:var(--frost1);line-height:1.15}
.tip .kind{font:600 14.5px var(--sans);color:var(--stone)}
.tip .rows{display:flex;flex-direction:column;gap:1px;font:600 16px var(--sans);color:var(--bone0)}
.tip .rows p{display:flex;justify-content:space-between}
.tip .il{font:600 14.5px var(--sans);color:var(--stone2);display:flex;justify-content:space-between;box-shadow:inset 0 var(--ap) 0 var(--earth2);padding-top:6px}
@media (max-width:1500px){
  .inv{right:4px;top:62px;bottom:4px;width:826px;padding:4px 6px 6px}
  .placeAt{left:calc((100% - 826px + 300px)/2)}
  .inv .body{grid-template-columns:288px 463px;gap:12px}
  .hide1366b{display:none}
  .tip{top:calc(100% + 6px)}.tip .rows{gap:0}.tip::after{top:-20px}
  .plate{grid-template-columns:52px 1fr 52px;gap:3px;padding:4px}
  .plate .col{gap:3px}
  .ds,.pk{width:52px;height:52px} .ds img,.pk img{width:32px;height:32px}
  .plate .nm{font-size:16px;height:26px}.plate .nm .shield{transform:scale(.85)}
  .figure{width:96px;height:120px;background-position:-57px -63px;background-size:192px 192px;margin-bottom:-22px}
  .dais{width:144px;height:42px;background-size:144px 42px}
  .alcove{padding-bottom:2px}
  .hands{gap:3px}
  .grid{grid-template-columns:repeat(8,52px);gap:3px}
  .bag{padding:1px}
  .pk .n{font-size:13px;right:2px}
  .upm{width:9px;height:6px;background-size:9px 6px}
  .rare::after{inset:-3px;border-width:3px;border-image-width:3px}
  .stats{margin-top:6px;gap:0}.stats .sect{margin-bottom:0}.st{font-size:14.5px;line-height:1.25}.st.hd{font-size:13px}
  .stats.cmpg .st{grid-template-columns:1fr 50px 90px}
  .hero .nm .r{display:none}
  .count{margin:6px 2px 4px;font-size:14.5px}
  .field,.drop{padding:4px 8px;font-size:14.5px}
  .det{height:140px;padding:8px 10px;gap:6px}
  .pick-row{grid-template-columns:52px 1fr auto}
  .pick-row .sock{width:52px;height:52px}.pick-row .sock img{width:32px;height:32px}
  .pick-row h3{font-size:16px}.pick-row h3 small{font-size:14.5px}
  .cmp{font-size:14.5px;gap:10px}
  .det .foot{font-size:13px}
  .seltop b{font-size:16px}
  .tip{width:250px;padding:6px 10px;gap:3px}.tip h4{font-size:16px}.tip .req{font-size:14.5px}.tip .rows{font-size:14.5px}.tip .il{font-size:13px}
  .hide1366{display:none}
  .hero .bar .t{padding-right:8px}
}
"""
def sock(cls,img,extra=''):
    return '<div class="sock %s">%s%s</div>'%(cls,'<img src="%s">'%img if img else '',extra)
I=A+'items/'
UPM='<i class="upm"></i>'
def doll(up=True):
    left=[('woodwards_hood',0),('woolen_cloak',0),('apprentice_body',1),('apprentice_gloves',0),('apprentice_pants',0),('apprentice_boots',0)]
    right=[('ghost-necklace',None),('ghost-earrings',None),('copper_ring',0),('ghost-ring',None),('apprentice_belt',0),('ghost-ammo',None)]
    def s(n,u):
        if u is None: return sock('ds','img/%s.png'%n)
        return sock('ds',I+n+'.png',UPM if (u and up) else '')
    L=''.join(s(n,u) for n,u in left); R=''.join(s(n,u) for n,u in right)
    hands=sock('ds',I+'apprentice_staff.png',UPM if up else '')+sock('ds held',I+'apprentice_staff.png')
    return ('<div class="plate"><div class="col">%s</div><div class="mid"><div class="nm"><span class="shield">6</span><span>Maela</span><span class="role">Healer</span></div>'
            '<div class="alcove"><div class="figure"></div><div class="dais"></div></div><div class="hands">%s</div></div><div class="col">%s</div></div>')%(L,hands,R)
STATS=[('Health','314',''),('Mana','180',''),('Armor','11',''),('Magic attack','18','▲ 6'),('Magic power','14','▲ 8'),('Heal power','29',''),('Dodge','4',''),('Mana back a second','1.2',''),('Move speed','100','')]
def stats(cmp=None):
    rows=''
    for i,(n,v,dl) in enumerate(STATS):
        h=' hide1366' if i>=7 else (' hide1366b' if i==6 else '')
        rows+='<div class="st%s"><span>%s</span><b class="num">%s</b>%s</div>'%(h,n,v,('<span class="up num">%s</span>'%dl) if cmp else '')
    head='<div class="st hd"><span></span><span>Now</span><span>%s</span></div>'%cmp if cmp else ''
    return '<div class="stats%s"><div class="sect">What Maela wears gives</div>%s%s</div>'%(' cmpg' if cmp else '',head,rows)
def pk(name,cnt=None,cls='',folder='items',extra=''):
    n='<span class="n num">%s</span>'%cnt if cnt and cnt!='1' else ''
    return '<div class="sock pk %s"><img src="%s%s/%s.png">%s%s</div>'%(cls,A,folder,name,n,extra)
TICK='<i class="tick"></i>'
def bag_main():
    g=[pk('oak_staff',cls='up pick',extra=UPM),pk('adept_body',cls='up',extra=UPM),pk('dawnlit_mantle',cls='rare cant hov'),pk('banded_staff',cls='rare'),
       pk('practice_club'),pk('apprentice_wand'),pk('ratters_hood'),pk('leather_boots'),
       pk('salted_trout','40',folder='supplies'),pk('thin_turnip_juice','18',folder='supplies'),pk('cooked_trout','8'),pk('turnip_juice','6'),
       pk('wolf_pelt','14'),pk('gray_dewclaw','6'),pk('grayjaw_whisker','22'),pk('raw_wolf_meat','9'),
       pk('trout','18'),pk('turnip','12'),pk('wheat','20'),pk('carrot','5'),pk('coal','30'),pk('copper_ore','40'),pk('bronze_bar','4'),pk('bone_chips','40'),
       pk('small_fang','7'),pk('boar_bristle','3'),pk('bear_pelt','1'),pk('bones','12'),pk('silk_thread','8'),pk('giant_rat_hide','4'),pk('normal_log','25')]
    g+=['<div class="sock pk e"></div>']*(40-len(g))
    return '<div class="bag"><div class="grid">%s</div></div>'%''.join(g)
def bag_full():
    g=[pk('oak_staff',cls='up',extra=UPM),pk('adept_body',cls='up',extra=UPM),pk('dawnlit_mantle',cls='rare cant'),pk('banded_staff',cls='rare'),
       pk('practice_club',cls='sel',extra=TICK),pk('apprentice_wand',cls='sel',extra=TICK),pk('ratters_hood',cls='sel',extra=TICK),pk('leather_boots',cls='sel',extra=TICK),
       pk('salted_trout','1,240',folder='supplies'),pk('thin_turnip_juice','980',folder='supplies'),pk('cooked_trout','312'),pk('turnip_juice','96'),
       pk('wolf_pelt','1,240'),pk('gray_dewclaw','406'),pk('grayjaw_whisker','2,215'),pk('raw_wolf_meat','870'),
       pk('trout','1,240'),pk('turnip','644'),pk('wheat','1,019'),pk('carrot','95'),pk('coal','9,999'),pk('copper_ore','1,240'),pk('bronze_bar','188'),pk('bone_chips','3,410'),
       pk('small_fang','77'),pk('boar_bristle','312'),pk('bear_pelt','41'),pk('bones','1,200'),pk('silk_thread','84'),pk('giant_rat_hide','46'),pk('normal_log','1,240'),pk('bierguard_sword',cls='rare cant hov'),
       pk('shortbow',cls='sel',extra=TICK),pk('bronze_sword',cls='sel',extra=TICK),pk('oak_log','512'),pk('maple_log','233'),pk('copper_ring'),pk('alpha_fang','2'),pk('crow_quill','64'),pk('bat_wing','18')]
    return '<div class="bag"><div class="grid">%s</div></div>'%''.join(g)
DET_PICK=('<div class="det"><div class="pick-row"><div class="sock"><img src="%soak_staff.png"></div>'
  '<h3>Oak Staff<small>Staff, both hands</small></h3><div class="acts"><span class="btn-i">Equip</span><span class="btn-i">More</span></div>'
  '<div class="cmp" style="grid-column:2/-1"><span class="up">▲ 6 magic attack</span><span class="up">▲ 8 magic power</span><span class="dim">against your Apprentice Staff</span></div></div>'
  '<div class="foot"><span>From Meadowbrook Thicket</span><span class="sp"></span><span>Worth <b class="num" style="color:var(--bone1)">48 gp</b></span></div></div>')%I
DET_SALE=('<div class="det"><div class="seltop"><b>6 selected, worth <span class="num">412 gp</span></b><span class="link">Clear</span></div>'
  '<div style="font:600 16px var(--sans);color:var(--bone0)">Outgrown pieces are picked.</div>'
  '<div class="foot"><span class="btn-i">Keep them</span><span class="btn-i">Deposit</span><span class="btn-i">Lock</span></div></div>')
TIP_MANTLE=('<div class="tip" style="--ty:300px;--ty2:200px;left:%s"><div class="req">Needs Level 9. Maela is Level 6.</div><h4>Dawnlit Mantle</h4>'
  '<div class="rows"><p><span>Melee power</span><b class="up">▲ 2</b></p><p><span>Range power</span><b class="up">▲ 2</b></p><p><span>Magic power</span><b class="up">▲ 2</b></p></div>'
  '<div class="il"><span>Rare cape, Item Level 9</span><span>Worth 180 gp</span></div></div>')
TIP_SWORD=('<div class="tip" style="--ty:545px;--ty2:418px;left:%s"><div class="req">Needs Melee 20. Maela has 4.</div><h4>Bierguard Sword of the Millrace Watch</h4>'
  '<div class="rows"><p><span>Melee attack</span><b>31</b></p><p><span>Melee power</span><b>24</b></p><p><span>Armor</span><b>3</b></p></div>'
  '<div class="il"><span>Rare sword, Item Level 20</span><span>Worth 1,240 gp</span></div></div>')
FOOT='<div class="wf"><span class="sp"></span><span class="btn-i">Deposit materials</span><span class="btn-i">Dispatch loot</span></div>'
def page(title,css,inner,hudhtml):
    return ('<!doctype html><html><head><meta charset="utf-8"><title>%s</title>\n<link rel="stylesheet" href="v2.css">\n<style>\n%s%s</style></head><body>\n%s%s\n</body></html>\n'
            %(title,hud_css,css,hudhtml,inner))
def inv_win(line,cmp,bag,count,tools_sel,det,tip):
    return ('<div class="win inv f-win">'+esc_head('Inventory','Maela')+line+
      '<div class="body"><div>'+doll()+stats(cmp)+'</div><div class="bagcol">'
      '<div class="tools"><div class="field"><span>Search the bag</span></div><div class="drop">All kinds</div><div class="drop">Sort by kind</div><span class="btn-i%s">%s</span></div>'%(' on' if tools_sel else '','Selecting' if tools_sel else 'Select')+
      count+'<div class="bagwrap">'+bag+tip+'</div>'+det+'</div></div>'+FOOT+'</div>')
main=inv_win('<div class="wline"><img src="img/up-mark.png" style="width:18px;height:12px"><p>2 better pieces are in your bag.</p><span class="btn-g">Equip upgrades</span></div>',
   'Oak Staff',bag_main(),'<div class="count"><span><b class="num">31</b> of <b class="num">40</b> spaces</span></div>',False,DET_PICK,
   TIP_MANTLE%'var(--tipY1)')
full=inv_win('<div class="wline"><p>Your bag is full, so sell the 6 pieces Maela has outgrown.</p><span class="btn-g">Sell 6 for 412 gp</span></div>',
   None,bag_full(),'<div class="count full"><span><b class="num">40</b> of <b class="num">40</b> spaces</span></div>',True,DET_SALE,
   TIP_SWORD%'auto;right:0;--ax:calc(100% - 44px)')
tipvars=':root{--tipY1:142px;--tipY5:0px}@media (max-width:1500px){:root{--tipY1:94px}}\n'
open(D+'H-inventory.html','w').write(page('Hearth Ironwork: Inventory (Maela in Havora)',inv_css+tipvars,main,hud('bag')))
open(D+'H-inventory-full.html','w').write(page('Hearth Ironwork: Inventory, full bag',inv_css+tipvars,full,hud('bag')))
# states sheet
board_css=r"""
.board{position:absolute;inset:0;background:var(--body);padding:28px 40px;display:grid;grid-template-columns:656px 656px 1fr;gap:22px 40px;align-content:start}
.board h1{grid-column:1/-1;font:700 26px var(--head);color:var(--bone1);letter-spacing:.04em}
.board .det{margin-top:0}
.board .wide{grid-column:1/-1}
.board .tip{position:static;right:auto}
.board .tip::after{display:none}
.board .cap{font:500 14.5px var(--sc);color:var(--br3);letter-spacing:.03em;margin:0 0 4px}
"""
def cap(t): return '<div class="cap">%s</div>'%t
S=[]
S.append('<div>'+cap('Nothing picked: the upgrades, all of them when there are 3 or fewer')+'<div class="det">'
  '<div class="up-row"><div class="sock"><img src="%soak_staff.png"></div><span>Oak Staff</span><span class="cmp"><span class="up">▲ 6 magic attack</span><span class="up">▲ 8 magic power</span></span><span class="btn-i">Equip</span></div>'%I+
  '<div class="up-row"><div class="sock"><img src="%sadept_body.png"></div><span>Adept Robe</span><span class="cmp"><span class="up">▲ 2 armor</span><span class="up">▲ 6 magic attack</span></span><span class="btn-i">Equip</span></div>'%I+
  '</div></div>')
S.append('<div>'+cap('A bag item picked: one compare line, one main button, More')+DET_PICK+'</div>')
S.append('<div style="grid-row:span 2">'+cap('Hover card: below the bag over the details panel, never over pockets, requirement first')+TIP_MANTLE%'0'+'</div>')
S.append('<div>'+cap('A worn slot picked: Unequip, then Swap for. A mixed or worse piece stays quiet')+'<div class="det">'
  '<div class="up-row"><div class="sock"><img src="%sapprentice_staff.png"></div><span><b>Apprentice Staff</b> <span class="dim">is worn. Swap for</span></span><span></span><span class="btn-i">Unequip</span></div>'%I+
  '<div class="up-row"><div class="sock"><img src="%soak_staff.png"></div><span>Oak Staff</span><span class="cmp"><span class="up">▲ 6 magic attack</span><span class="up">▲ 8 magic power</span></span><span class="acts"><span class="btn-i">Equip</span></span></div>'%I+
  '<div class="up-row worse"><div class="sock rare" style="position:relative"><img src="%sbanded_staff.png"></div><span>Banded Staff</span><span class="cmp"><span class="up">▲ 4 magic attack</span><span class="down">▼ 2 magic power</span></span><span class="quiet">Equip</span></div>'%I+
  '</div></div>')
S.append('<div>'+cap('A selection (Select mode, Ctrl or Shift)')+'<div class="det">'
  '<div class="seltop"><b>3 selected, worth <span class="num">281 gp</span></b><span class="sp"></span><span class="link">Clear</span></div>'
  '<div class="acts"><span class="btn-i">Sell</span><span class="btn-i">Deposit</span><span class="btn-i">Lock</span></div>'
  '<div class="foot"><span class="sp"></span><span class="link">Select outgrown</span></div></div></div>')
S.append('<div class="wide">'+cap('Bag full: the sale is the headline primary, the panel keeps the other choices')+
  '<div style="display:grid;grid-template-columns:1100px;gap:6px"><div class="wline" style="box-shadow:inset 0 calc(-1*var(--ap)) 0 var(--earth2)"><p>Your bag is full, so sell the 6 pieces Maela has outgrown.</p><span class="btn-g">Sell 6 for 412 gp</span></div><div style="width:656px">'+DET_SALE+'</div></div></div>')
S.append('<div class="wide">'+cap('In a hunt: the headline says where loot goes, and the foot keeps Deposit and Dispatch visible but off, with the reason')+
  '<div style="width:1100px"><div class="wline"><p>Loot goes to your bag. Dispatch it in town.</p></div>'
  '<div class="wf" style="margin-top:0"><span class="sp"></span><span class="why">These work in town. Maela is hunting.</span><span class="btn-i off">Deposit materials</span><span class="btn-i off">Dispatch loot</span></div></div></div>')
states=('<div class="board"><h1>Inventory details panel, one fixed place, four states</h1>'+''.join(S)+'</div>')
open(D+'H-inventory-states.html','w').write(page('Hearth Ironwork: Inventory details panel states',inv_css+board_css,states,''))
print('ok')

# ---------------- PARTY ----------------
party_css=r"""
.pw{right:6px;top:78px;width:1290px;padding:6px 10px 8px}
.placeAt{left:calc((100% - 1290px)/2)}
/* the one shared block: where the party hunts and how long it can */
.hunt{display:flex;align-items:center;gap:18px;padding:8px 16px 8px 8px;background:var(--void);box-shadow:inset 0 0 0 var(--ap) var(--earth2);margin-top:2px}
.hunt .sock{width:76px;height:76px;flex:none} .hunt .sock img{width:64px;height:64px}
.hunt .gnm{display:flex;flex-direction:column;gap:2px;min-width:0}
.hunt .gnm b{font:700 20px var(--head);color:var(--bone1);letter-spacing:.03em;white-space:nowrap}
.hunt .gnm span{font:600 16px var(--sans);color:var(--stone)}
.hunt .vr{width:var(--ap);align-self:stretch;background:var(--earth2)}
.hunt .sp{flex:1}
.cell{display:flex;flex-direction:column;gap:4px}
.cell .v{font:700 18px var(--sans);color:var(--bone1);white-space:nowrap}
.cell .v.warn{color:var(--torch0)}
.cell .v small{font:600 14.5px var(--sans);color:var(--torch0);margin-left:4px}
/* the roster: one row per hero */
.rhead,.prow{display:grid;grid-template-columns:280px 220px 210px 210px 1fr;column-gap:14px;align-items:center}
.rhead{padding:12px 10px 4px}
.prow{padding:8px 10px;box-shadow:inset 0 var(--ap) 0 var(--earth1)}
.prow.prob{background:rgba(242,160,58,.06);box-shadow:inset 0 var(--ap) 0 var(--earth1),inset calc(2*var(--ap)) 0 0 var(--torch0)}
.who{display:flex;gap:12px;align-items:center;min-width:0}
.niche{width:72px;height:84px;flex:none;background-color:var(--void);background-repeat:no-repeat;background-size:128px 128px;background-position:-32px -36px;image-rendering:pixelated;box-shadow:inset 0 0 0 var(--ap) var(--iron0)}
.who .tx{display:flex;flex-direction:column;gap:3px;flex:1;min-width:0}
.who .n{display:flex;align-items:center;gap:8px;font:700 18px var(--sans);color:var(--bone1)}
.who .role{font:600 14.5px var(--sans);color:var(--stone);white-space:nowrap}
.who .bar.hp{height:calc(6*var(--ap))} .who .bar.mp{height:calc(3*var(--ap))}
.who .bar .t{font-size:13px;justify-content:flex-end;padding-right:6px}
.does{display:flex;align-items:center;gap:8px;font:600 14.5px var(--sans);color:var(--stone)}
.sup{display:flex;align-items:center;gap:10px;min-width:0}
.sup .sock{width:76px;height:76px;flex:none} .sup .sock img{width:64px;height:64px}
.sup .tx{display:flex;flex-direction:column;gap:1px;min-width:0}
.sup .tx b{font:700 16px var(--sans);color:var(--bone1);white-space:nowrap;display:flex;align-items:center;gap:8px}
.sup .tx b::after{content:"";width:7px;height:7px;margin-top:-4px;box-shadow:inset -2px -2px 0 var(--stone);transform:rotate(45deg);flex:none}
.sup .tx span{font:600 14.5px var(--sans);color:var(--stone)}
.sup.warn .sock{box-shadow:0 0 0 var(--ap) var(--void),0 0 0 calc(2*var(--ap)) var(--torch0)}
.sup.warn .tx b{color:var(--torch1)} .sup.warn .tx span{color:var(--torch0)}
.fix{display:flex;flex-direction:column;align-items:flex-start;gap:3px}
.fix .why{font-size:14.5px}
@media (max-width:1500px){
  .pw{right:4px;top:62px;width:1060px;padding:4px 6px 6px}
  .placeAt{left:calc((100% - 1060px)/2)}
  .chat{display:none}
  .hunt{gap:12px;padding:4px 10px 4px 4px}
  .hunt .sock{width:52px;height:52px} .hunt .sock img{width:32px;height:32px}
  .hunt .gnm b{font-size:18px}.hunt .gnm span{font-size:14.5px}
  .cell .v{font-size:16px}
  .hunt .seg span{padding:2px 7px}
  .rhead,.prow{grid-template-columns:228px 196px 176px 176px 1fr;column-gap:8px}
  .who .bar.mp{display:none}.who .bar.hp{height:calc(5*var(--ap))}.who .tx{gap:2px}
  .seg span{white-space:nowrap}
  .sup .tx b::after{display:none}
  .wf{padding-top:4px}
  .rhead{padding:8px 8px 2px}
  .prow{padding:4px 8px}
  .niche{width:56px;height:64px;background-size:96px 96px;background-position:-24px -27px}
  .who{gap:8px}.who .n{font-size:16px}.who .role{font-size:13px}
  .sup .sock{width:52px;height:52px} .sup .sock img{width:32px;height:32px}
  .sup .tx b{font-size:14.5px}.sup .tx span{font-size:13px}
  .does .seg span{padding:2px 7px}
  .fix .btn-i{font-size:14.5px;padding:1px 8px}.fix .why{font-size:13px}
}
"""
SUP=A+'supplies/'
def seg(opts,on): return '<span class="seg">%s</span>'%''.join('<span%s>%s</span>'%(' class="on"' if o==on else '',o) for o in opts)
def supc(img,name,cnt,lasts,warn=False):
    return ('<div class="sup%s"><div class="sock"><img src="%s"></div><div class="tx"><b>%s %s</b><span>lasts %s</span></div></div>'
            %(' warn' if warn else '',img,cnt,name,lasts))
def prow(sprite,name,role,hp,mp,does,food,drink,last='',prob=False):
    return ('<div class="prow%s"><div class="who"><div class="niche" style="background-image:url(img/hero-%s.png)"></div><div class="tx">'
      '<div class="n"><span class="shield">6</span>%s</div><span class="role">%s</span>'
      '<div class="bar hp"><i style="width:100%%"></i><span class="t num">%s</span></div><div class="bar mp"><i style="width:100%%"></i></div></div></div>'
      '<div class="does">%s</div>%s%s%s</div>')%(' prob' if prob else '',sprite,name,role,hp,does,food,drink,last)
TROUT=SUP+'salted_trout.png'; JUICE=SUP+'thin_turnip_juice.png'
rows=[
 prow('berserker','Aldric','Tank with two axes','500 / 500','', 'Target '+seg(['Nearest','Weakest'],'Nearest'),
      supc(TROUT,'Salted Trout','31','2 h 10 m'),supc(JUICE,'Thin Turnip Juice','18','3 h')),
 prow('knight','Brannoc','Guard with sword and shield','470 / 470','', 'Target '+seg(['Nearest','Weakest'],'Nearest'),
      supc(TROUT,'Salted Trout','24','1 h 40 m'),supc(JUICE,'Thin Turnip Juice','12','2 h')),
 prow('druid','Maela','Druid healer with a staff','314 / 314','', 'Heals '+seg(['Lowest','Tank first'],'Lowest'),
      supc(TROUT,'Salted Trout','22','2 h 30 m'),supc(JUICE,'Thin Turnip Juice','2','25 m',True),
      '<div class="fix"><span class="btn-i">Take 20 from Storage</span><span class="why">Then her drinks last 4 h 35 m</span></div>',True),
 prow('ranger','Tamsin','Archer with a bow','288 / 288','', 'Target '+seg(['Nearest','Weakest'],'Weakest'),
      supc(TROUT,'Salted Trout','9','1 h 10 m'),'<div></div>',supc(A+'items/bronze_arrows.png','Bronze Arrows','140','2 h')),
]
# Tamsin: food, no drink pick (she casts nothing), ammo in the last column
rows[3]=rows[3].replace('<div></div>',supc(JUICE,'Thin Turnip Juice','8','1 h 50 m'))
pwin=('<div class="win pw f-win">'+esc_head('Party')+
  '<div class="wline"><p>Your party is ready for Meadowbrook Thicket, but Maela has only 2 drinks.</p><span class="btn-g">Start hunting</span></div>'
  '<div class="hunt"><div class="sock"><img src="%sheads/gray_wolf.png"></div>'%A+
  '<div class="gnm"><b>Meadowbrook Thicket</b><span>Gray wolves <span class="link" style="margin-left:8px">Change ground</span></span></div><span class="sp"></span>'
  '<div class="cell"><span class="lab">Depth</span>'+seg(['1','2','3','4'],'3')+'</div><div class="vr"></div>'
  '<div class="cell"><span class="lab">Party stance</span>'+seg(['Careful','Steady','Bold'],'Steady')+'</div><div class="vr"></div>'
  '<div class="cell"><span class="lab">Hunting left today</span><span class="v num">6 h 40 m</span></div><div class="vr"></div>'
  '<div class="cell"><span class="lab">Supplies last</span><span class="v warn num">25 m<small>Maela</small></span></div></div>'
  '<div class="rhead"><span></span><span class="lab">Does</span><span class="lab">Food</span><span class="lab">Drink</span><span class="lab">Ammo</span></div>'
  +''.join(rows)+
  '<div class="wf" style="margin-top:6px"><span class="sp"></span><span class="btn-i">Invite</span><span class="btn-i">Leave party</span></div></div>')
open(D+'H-party.html','w').write(page('Hearth Ironwork: Party window (P)',party_css,pwin,hud('party',plate=False)))
print('party ok')
