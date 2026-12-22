#!/usr/bin/env python3
"""Writes index.html: the approved Hunting HUD prototype (../hud/index.html) with this folder's bar.css, bar-data.js and bar.js laid over it."""
import os, re, base64
h = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(h, p)).read()
s = rd('../hud/index.html')
s = s.replace('<title>Hunting HUD: sixth pass</title>', '<title>Action Bar: three versions</title>\n<meta name="claude:search" content="Interactive prototype of a pixel-art game action bar in three versions, shown over an active hunt. Switch between Refined, Large Sections and Automated, change hero, slot size and Level, and hover slots for tooltips.">')
new = '{' + ','.join(f"{n}:'data:image/png;base64,{base64.b64encode(open(f'{h}/icons/{n}.png','rb').read()).decode()}'" for n in ('challenge', 'parry', 'greater_mend', 'precision_shot', 'hunters_mark')) + '}'
panel = '''<div id="rev"><button id="revT">Review</button><div id="bar">
 <span>Version</span><div><button data-ver="A">A · Refined</button><button data-ver="B">B · Large Sections</button><button data-ver="C">C · Automated</button></div>
 <span>A: Additions</span><div><button data-ex="lines">Use Lines</button><button data-ex="wait">Waiting Light</button><button data-ex="low">Low Supplies</button><button data-ex="name">Hero Name</button><button data-ex="plus">Add Slot</button><button data-ex="none">All Off</button><button data-ex="all">All On</button></div>
 <span>This Round</span><div><button data-rf="1">New</button><button data-rf="0">Before</button></div>
 <span>Supplies Left</span><div><button data-su="plenty">Plenty</button><button data-su="low">Low</button><button data-su="shop">Buying</button><button data-su="last">Low, No Backup</button><button data-su="out">None</button></div>
 <span>Ability States</span><div><button data-st="0">Live Hunt</button><button data-st="1">All States</button><button data-key="1">State Key</button></div>
 <span>Hero</span><div><button data-hr="0">Aldric</button><button data-hr="1">Brannoc</button><button data-hr="2">Maela</button><button data-hr="3">Tamsin</button></div>
 <span>Slot Size</span><div><button data-sl="0">Version's Own</button><button data-sl="44">44 (today)</button><button data-sl="48">48</button><button data-sl="52">52</button></div>
 <span>Icons</span><div><button data-ic="new">Proposed</button><button data-ic="now">Current</button></div>
 <span>Hunt</span><div><button data-c="new">Level 1</button><button data-c="early">Level 6</button><button data-c="adv">Level 64</button></div>
 <span>Second Row</span><div><button data-r="0" class="on">Hidden</button><button data-r="1">Shown</button></div>
 <span>Supplies</span><div><button data-sp="1">Open Supplies</button></div>
 <span>Hearth Fire</span><div><button data-f="25">Small</button><button data-f="75">Tall</button><button data-f="95">Golden</button></div>
 <span>Size</span><div><button data-z="fit" class="on">Fit</button><button data-z="1366x768">1366 × 768</button><button data-z="1920x1080">1920 × 1080</button></div>
 <div hidden><button id="revGrow"></button><button id="revStudy"></button><input type="range" id="revOp"><b id="revOpV"></b></div>
</div></div>
</div>
<script src='''
a, b = s.index('<div id="rev">'), s.index('<script src="../kit')
s = s[:a] + panel + s[b + len('<script src='):]
s = s.replace('</style></head>', rd('bar.css') + rd('early.css') + '</style></head>')
end = s.rindex('</body></html>')
s = s.replace('BY.brannoc.ward=18', 'if(BY.brannoc)BY.brannoc.ward=18')
end = s.rindex('</body></html>')
s = s[:end] + '<script>\n' + rd('bar-data.js') + 'const NEW_ICON=' + new + ';\n' + rd('bar.js') + rd('extras.js') + rd('early.js') + '</script>\n' + s[end:]
open(os.path.join(h, 'index.html'), 'w').write(s); print(len(s))
