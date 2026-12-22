#!/usr/bin/env python3
"""Builds items/index.html: the Item Details prototype on its own link, opening on the Inventory. It is the early-game page (early/index.html, the newest
approved look of the town, bars, chat and Inventory) plus data.js, items.css and items.js. Nothing in early/, hud/ or kit/ is edited: every change is a
replacement listed here, and a missing one stops the build. Run gen-data.mjs first when the examples change."""
import os, re
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, '../early/index.html')).read()
def sub(a, b):
    global s
    assert s.count(a) >= 1, a
    s = s.replace(a, b, 1)
i, j = s.index('<title>'), s.index('</title>')
s = s[:i] + '<title>Hearthrise Item Details prototype</title>' + s[j + 8:]
s, n = re.subn(r'<meta name="claude:search" content="[^"]*">', '<meta name="claude:search" content="A clickable game inventory: pick any item to see its stats, how it compares for each of four heroes, and what can be done with it. Dark pixel-art role-playing game look.">', s)
assert n == 1
OWN = re.findall(r'(?:src|href)="([\w-]+\.(?:js|css))"', s)
for f in OWN: s = s.replace('"%s"' % f, '"../early/%s"' % f, 1)
sub('</head>', '<link rel="stylesheet" href="items.css">\n</head>')
sub('<script src="../early/more.js"></script>', '<script src="../early/more.js"></script>\n<script src="data.js"></script>\n<script src="items.js"></script>')
sub("const paneW=()=>$('stage').classList.contains('nar')?330:392", "const paneW=()=>window.PANEW?PANEW():392")
sub("||'first')", "||'town')")
open(os.path.join(here, 'index.html'), 'w').write(s)
print('items/index.html', len(s), OWN)
