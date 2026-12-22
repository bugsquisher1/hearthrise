#!/usr/bin/env python3
"""Builds early/index.html from the locked Hunting HUD (hud/index.html) plus early.css and early.js.
The HUD file is never edited; every change this prototype makes to it is a replacement listed here, and a missing one stops the build."""
import os
import bar
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, '../hud/index.html')).read()
def sub(a, b, n=1):
    global s
    assert s.count(a) >= 1, a
    s = s.replace(a, b, n)
i, j = s.index('<title>'), s.index('</title>')
s = s[:i] + '<title>Hearthrise early game prototype</title>\n<meta name="claude:search" content="A clickable game interface prototype: the first hunt report, a town with a top bar and one task list, a see-through chat box, a lighter hunt analyzer, and an inventory with item details. A review button on the left edge switches scenes. Dark pixel-art role-playing game look.">' + s[j+8:]
sub('<script src="../kit/hearth-kit.js">', '<div id="rev2" class="shut"><button id="rev2T">Review</button><div id="bar2"></div></div>\n<script src="../kit/hearth-kit.js">')
sub('</head>', '<link rel="stylesheet" href="bar.css">\n<link rel="stylesheet" href="early.css">\n</head>')
sub('  <div id="report"></div>\n', '  <div id="report"></div>\n  <div id="tparty"></div>\n  <div id="tplace"></div>\n  <div id="tright"></div>\n  <div id="tasks"></div>\n  <div id="chat"></div>\n  <div id="chatp"></div>\n  <div id="hrep"></div>\n  <div id="recw"></div>\n  <div id="dguide"></div>\n  <div id="tally2"></div>\n')
sub('BY.brannoc.ward=18', 'if(BY.brannoc)BY.brannoc.ward=18')
# the town and The Sewer
sub("G.adv=await load(ROOT+'art/world/fell/hobbs_fell_ground.png');", "G.adv=await load(ROOT+'art/world/fell/hobbs_fell_ground.png');G.sewer=await load(ROOT+'art/world/sewer/sewer_ground.png');G.town=await load(ART+'early/town.png');G.glade=await load(ROOT+'art/world/glade-floor/mosslight_ground.png');SH.fk_brute=await sheet('art/world/heroes/outfit_brute');SH.fk_knight=await sheet('art/world/heroes/outfit_knight');SH.fk_dawn=await sheet('art/world/heroes/outfit_dawnward');SH.fk_coat=await sheet('art/world/heroes/outfit_sweeps_coat');SH.fk_axe=await sheet('art/world/heroes/outfit_berserker');SH.fk_sorc=await sheet('art/world/farheroes/outfit_sorcerer');SH.walking_vine=await sheet('art/world/glade/walking_vine');SH.glade_poacher=await sheet('art/world/glade/glade_poacher');SH.carrion_crow=await sheet('art/world/glade/carrion_crow');SH.slime=await sheet('art/world/hunt/slime');SH.culvert_bat=await sheet('art/world/hunt/culvert_bat');SH.cistern_spider=await sheet('art/world/hunt/cistern_spider');SH.rat_king=await sheet('art/world/hunt/rat_king');")
sub("+Math.sin(t*0.04)*30", "+(SC.town?0:Math.sin(t*0.04)*30)"); sub("+Math.cos(t*0.03)*20", "+(SC.town?0:Math.cos(t*0.03)*20)")
sub("x.lineWidth=3;x.strokeStyle='#050607';x.strokeText(h.n,X,Y)", "if(h.hid)continue;x.lineWidth=3;x.strokeStyle='#050607';x.strokeText(h.n,X,Y)")
sub("if(h.tm<=0){act(h);", "if(h.tm<=0){if(!SC.town)act(h);")
sub("scene(Q.scene==='early'?'early':'adv')", "scene(SCN[Q.scene]?Q.scene:Object.keys(Q).find(k=>SCN[k])||'first')")
sub("HEROES=heroes(k==='adv')", "HEROES=heroes(!!SC.late)")
sub("const pro=k==='adv';", "const pro=!!SC.late;")
sub("'idle:e',Math.floor((t+d.p[1])*5)", "SC.town?idleKey(h,t):'idle:e',SC.town?idleFrame(h,t):Math.floor((t+d.p[1])*5)")
sub("B(vp[0]+Math.cos(a)*22-1,vp[1]+8+Math.sin(a)*8-1,2,2,i%2?'#e6c986':'#8f7445')", "SC.town?B(vp[0]+Math.cos(a)*24-2,vp[1]+9+Math.sin(a)*9-1,4,3,i%2?'#ffd34e':'#1a120a'):B(vp[0]+Math.cos(a)*22-1,vp[1]+8+Math.sin(a)*8-1,2,2,i%2?'#e6c986':'#8f7445')")
sub(" const a=BY.aldric,m=focus(),tx=", " const a=BY.aldric,m=focus();if(SC.town)return;const tx=")
sub("for(const m of mobs)list.push({y:m.y,m});", "for(const m of mobs)list.push({y:m.y,m});if(SC.town)for(const f of folk())list.push({y:f.y,f});")
sub("else{const m=d.m,sh=SH[m.kind]", "else if(d.f){const f=d.f;if(SH[f.o])blit(SH[f.o],idleKey(f,t),idleFrame(f,t),f.x,f.y,null,2,true)}else{const m=d.m,sh=SH[m.kind]")
sub("for(const h of HEROES){const p=at(h),me=h===vh&&!away", "if(SC.town)townNames(x,X0,Y0,vh);else for(const h of HEROES){const p=at(h),me=h===vh&&!away")
# the town picture is just big enough for a 2560 screen, so the view stops at its edges and the heroes stay where they stand
sub("x.drawImage(g,camX,camY,W/Z,H/Z,0,0,W,H);", "const gx=SC.town?Math.round(Math.max(0,Math.min(g.width-W/Z,camX))):camX,gy=SC.town?Math.round(Math.max(0,Math.min(g.height-H/Z,camY))):camY;x.drawImage(g,gx,gy,W/Z,H/Z,0,0,W,H);")
sub("Y0=Math.round(H*0.5);", "Y0=Math.round(H*0.5);if(SC.town){X0=Math.round((SC.cam[0]-gx)*Z);Y0=Math.round((SC.cam[1]-gy)*Z)}")
# Item Details: narrower on small screens, so the pane, the Inventory and the folded report fit side by side
sub("classList.contains('nar')?372:400", "classList.contains('nar')?330:392")
sub("bottom=innerHeight-crest-14-56,top", "bottom=innerHeight-crest-14-(st.classList.contains('nar')?8:56),top")
# 100 slots: six rows show, the rest scroll
sub("rows=Math.ceil(INV.bagSize/cols),dollW" if False else "rows=Math.ceil(INV.bagSize/cols);", "rows=6;")
# the boot's last line belongs to the prototype
k = s.rindex('</script>'); s = s[:k] + '</script>\n<script src="bar.js"></script>\n<script src="early.js"></script>' + s[k + 9:]
open(os.path.join(here, 'index.html'), 'w').write(s)
print('early/index.html', len(s))

# ── Welcome Back: the approved Hunt Report's own code, wrapped so it lives beside the HUD (ids get an rr- prefix), with this prototype's examples ──
import re
r = open(os.path.join(here, '../report/index.html')).read()
css = r[r.index('<style>') + 7:r.index('</style>')]; js = r[r.index("<script>\nconst $=") + 9:r.index("\nconst ROWS=")]
IDS = 'sheet ink co done report veil hdr foot left ledge loot pc'.split()
def rs(a, b, n=1):
    global js
    assert a in js, a
    js = js.replace(a, b) if n == 0 else js.replace(a, b, n)
rs("const $=id=>document.getElementById(id)", "const $=id=>document.getElementById(id==='stage'||id==='tip'?id:'rr-'+id)")
for i in IDS: js = js.replace('id="%s"' % i, 'id="rr-%s"' % i)
rs("s.id='loot'", "s.id='rr-loot'"); rs("draw2();bar()}", "draw2()}")
rs("const VD=", open(os.path.join(here, 'returns-data.js')).read() + "const VD=")
rs("'Consumed \\u00b7 50% Less XP Lost':'None')", "'Consumed \\u00b7 50% Less XP Lost':'None'));if(h.d.risk)b.append(HK.row('Risk',h.d.risk.join(' \\u2192 '))")
rs(" if(SC.hl&&SC.hl.length)", " if(SC.tasks){const h=grp('Tasks Completed');SC.tasks.forEach(a=>h.appendChild(HK.row(a[0],`<span class=\"gold\">+${a[1]}</span>`)))}\n if(SC.hl&&SC.hl.length)")
rs("${SC.back?'Still Hunting'", "${SC.back&&SC.live?'Still Hunting'")
# gold stays in the top bar only; the report's foot keeps the stamina that decides the next hunt
i, j = js.index("f.append(el('span','coin'"), js.index("el('span','fact'"); js = js[:i] + "f.append(" + js[j:]
i = js.index("function leave(t){"); j = js.index("\n", i); js = js[:i] + "function leave(t){skip();$('report').style.display=$('veil').style.display='none';if(window.onReturn)onReturn(t)}" + js[j:]
js = ("/* Made by make.py from report/index.html (the approved Hunt Report) and returns-data.js. Do not edit. */\nconst RET=(()=>{const SEAL=window.SEAL2||SEAL2;" + js.replace("IC=p=>ROOT+'assets/icons-bundle/'+p+'.png'", "IC=p=>(window.PACK||{})['r/assets/icons-bundle/'+p+'.png']||ROOT+'assets/icons-bundle/'+p+'.png'") + """
return {async boot(){build();for(const k in HERO)SHE[k]=await sheet('art/world/heroes/'+HERO[k].sheet);for(const r of [R1]){const c=crop(await load(IC(IT[r.it].ic))),z=Math.max(2,Math.min(4,Math.floor(98/Math.max(c.width,c.height))));c.style.width=c.width*z+'px';c.style.height=c.height*z+'px';PIC[r.it]=c}
 setInterval(()=>{if(!an)parch()},90);(function fr(){if(an)parch();requestAnimationFrame(fr)})();setInterval(()=>{if($('co')&&$('report').style.display!=='none')heroAnim()},90);setInterval(ledge,420)},
 open(k){O.ex=k;lastEx='';draw()},close(){clearTimeout(ALLQ&&ALLQ.t);ALLQ=an=null;$('report').innerHTML='';$('report').style.display=$('veil').style.display='none'},key(){if(an)skip();else if(cur&&!cur.open)breakSeal();else return false;return true}}})();
""")
open(os.path.join(here, 'returns.js'), 'w').write(js)
# its style sheet, every rule kept inside the report's own holder
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S); out = []; p = 0
while True:
    b = css.find('{', p)
    if b < 0: break
    sel = css[p:b].strip(); d, e = 1, b + 1
    while d: d += {'{': 1, '}': -1}.get(css[e], 0); e += 1
    body = css[b:e]; p = e
    if sel.startswith('@keyframes') or sel == ':root': out.append(sel + body); continue
    if sel.startswith('@') or re.match(r'(html|body|#stage|#world|#rev|#bar)', sel): continue
    for i in IDS: sel = re.sub(r'#%s\b' % i, '#rr-' + i, sel)
    out.append(','.join('#rr ' + q.strip() for q in sel.split(',')) + body)
open(os.path.join(here, 'returns.css'), 'w').write('/* Made by make.py from report/index.html. Do not edit. */\n' + '\n'.join(out) + '\n')
s = open(os.path.join(here, 'index.html')).read()
sub('  <div id="tasks"></div>', '  <div id="dcard"></div>\n  <div id="sbox"></div>\n  <div id="rr"><div id="rr-veil"></div><div id="rr-report" class="hk"></div><div id="rr-done"></div></div>\n  <div id="tasks"></div>')
sub('<link rel="stylesheet" href="early.css">', '<link rel="stylesheet" href="early.css">\n<link rel="stylesheet" href="returns.css">\n<link rel="stylesheet" href="more.css">')
sub('<script src="early.js"></script>', '<script src="seal.js"></script>\n<script src="returns.js"></script>\n<script src="town.js"></script>\n<script src="recruit.js"></script>\n<script src="depth.js"></script>\n<script src="early.js"></script>\n<script src="more.js"></script>')
# the page starts only once every script has run: on a slow load it could start before the later files and stay empty
k = "(async()=>{await HK.boot({art:'../'});"
assert s.count(k) == 1; s = s.replace(k, "(async()=>{if(document.readyState!=='complete')await new Promise(r=>addEventListener('load',r,{once:true}));await HK.boot({art:'../'});")
open(os.path.join(here, 'index.html'), 'w').write(s)
open(os.path.join(here, 'seal.js'), 'w').write(open(os.path.join(here, '../report/seal.js')).read().replace('SEAL=', 'SEAL2=', 1))
