#!/usr/bin/env python3
"""Builds early/index.html from the locked Hunting HUD (hud/index.html) plus early.css and early.js.
The HUD file is never edited; every change this prototype makes to it is a replacement listed here, and a missing one stops the build."""
import os
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, '../hud/index.html')).read()
def sub(a, b, n=1):
    global s
    assert s.count(a) >= 1, a
    s = s.replace(a, b, n)
i, j = s.index('<title>'), s.index('</title>')
s = s[:i] + '<title>Hearthrise early game prototype</title>\n<meta name="claude:search" content="A clickable game interface prototype: the first hunt report, a town with a top bar and one task list, a see-through chat box, a lighter hunt analyzer, and an inventory with item details. A review button on the left edge switches scenes. Dark pixel-art role-playing game look.">' + s[j+8:]
sub('<script src="../kit/hearth-kit.js">', '<div id="rev2" class="shut"><button id="rev2T">Review</button><div id="bar2"></div></div>\n<script src="../kit/hearth-kit.js">')
sub('</head>', '<link rel="stylesheet" href="early.css">\n</head>')
sub('  <div id="report"></div>\n', '  <div id="report"></div>\n  <div id="tparty"></div>\n  <div id="tplace"></div>\n  <div id="tright"></div>\n  <div id="tasks"></div>\n  <div id="chat"></div>\n  <div id="chatp"></div>\n  <div id="hrep"></div>\n  <div id="tally2"></div>\n')
# the town and The Sewer
sub("G.adv=await load(ROOT+'art/world/fell/hobbs_fell_ground.png');", "G.adv=await load(ROOT+'art/world/fell/hobbs_fell_ground.png');G.sewer=await load(ROOT+'art/world/sewer/sewer_ground.png');G.town=await load(ART+'early/town.png');SH.slime=await sheet('art/world/hunt/slime');SH.culvert_bat=await sheet('art/world/hunt/culvert_bat');SH.cistern_spider=await sheet('art/world/hunt/cistern_spider');SH.rat_king=await sheet('art/world/hunt/rat_king');")
sub("+Math.sin(t*0.04)*30", "+(SC.town?0:Math.sin(t*0.04)*30)"); sub("+Math.cos(t*0.03)*20", "+(SC.town?0:Math.cos(t*0.03)*20)")
sub("x.fillText(h.n,X,Y);B(p[0]-17", "x.fillText(h.n,X,Y);if(SC.town)continue;B(p[0]-17")
sub("x.lineWidth=3;x.strokeStyle='#050607';x.strokeText(h.n,X,Y)", "if(h.hid)continue;x.lineWidth=3;x.strokeStyle='#050607';x.strokeText(h.n,X,Y)")
sub("if(h.tm<=0){act(h);", "if(h.tm<=0){if(!SC.town)act(h);")
sub("scene(Q.scene==='early'?'early':'adv')", "scene(SCN[Q.scene]?Q.scene:Object.keys(Q).find(k=>SCN[k])||'first')")
sub("HEROES=heroes(k==='adv')", "HEROES=heroes(!!SC.late)")
sub("const pro=k==='adv';", "const pro=!!SC.late;")
sub("'idle:e',Math.floor((t+d.p[1])*5)", "SC.town?'idle:s':'idle:e',Math.floor((t+d.p[1])*5)")
# the town picture is just big enough for a 2560 screen, so the view stops at its edges and the heroes stay where they stand
sub("x.drawImage(g,camX,camY,W/Z,H/Z,0,0,W,H);", "const gx=SC.town?Math.round(Math.max(0,Math.min(g.width-W/Z,camX))):camX,gy=SC.town?Math.round(Math.max(0,Math.min(g.height-H/Z,camY))):camY;x.drawImage(g,gx,gy,W/Z,H/Z,0,0,W,H);")
sub("Y0=Math.round(H*0.5);", "Y0=Math.round(H*0.5);if(SC.town){X0=Math.round((SC.cam[0]-gx)*Z);Y0=Math.round((SC.cam[1]-gy)*Z)}")
# Item Details: narrower on small screens, so the pane, the Inventory and the folded report fit side by side
sub("classList.contains('nar')?372:400", "classList.contains('nar')?330:392")
sub("bottom=innerHeight-crest-14-56,top", "bottom=innerHeight-crest-14-(st.classList.contains('nar')?8:56),top")
# 100 slots: six rows show, the rest scroll
sub("rows=Math.ceil(INV.bagSize/cols),dollW" if False else "rows=Math.ceil(INV.bagSize/cols);", "rows=6;")
# the boot's last line belongs to the prototype
k = s.rindex('</script>'); s = s[:k] + '</script>\n<script src="early.js"></script>' + s[k + 9:]
open(os.path.join(here, 'index.html'), 'w').write(s)
print('early/index.html', len(s))
