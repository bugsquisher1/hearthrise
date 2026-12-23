#!/usr/bin/env python3
"""Build the attacks prototype: the approved Book prototype (../../2026-12-21/book, left as it is) with attacks.js and attacks.css added.
Usage: python3 build.py <out dir>   (then serve the folder, or upload it as an artifact)
Page state in the address: #sec=bestiary&pick=rat_king&wins=Careful,Steady&kills=140&size=1366x768&rev=0"""
import os, shutil, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.abspath(sys.argv[1]); base = os.path.join(here, '../../2026-12-21')
subprocess.check_call([sys.executable, os.path.join(base, 'build-dist.py'), 'book', out])
for f in ('illus', 'creatures.png', 'items.png', 'habitat.png'):   # what the page loads by name; build-dist finds the rest
    s, d = os.path.join(base, 'book', f), os.path.join(out, 'a/book', f)
    if os.path.isdir(s): os.makedirs(d, exist_ok=True); [shutil.copy(os.path.join(s, p), d) for p in os.listdir(s) if p.endswith('.png') and p != 'contact-sheet.png']
    elif not os.path.exists(d): shutil.copy(s, d)
os.makedirs(os.path.join(out, 'a/abilities'), exist_ok=True)
for p in os.listdir(os.path.join(here, 'abilities')): shutil.copy(os.path.join(here, 'abilities', p), os.path.join(out, 'a/abilities'))
for f in ('attacks.js', 'attacks.css'): shutil.copy(os.path.join(here, f), out)
p = os.path.join(out, 'index.html'); h = open(p).read()
def swap(a, b):
    global h
    assert h.count(a) == 1, (h.count(a), a[:60]); h = h.replace(a, b)
swap('</style>\n</head>', '</style>\n<link rel="stylesheet" href="attacks.css">\n</head>')
swap('</script>\n</body>', "</script>\n<script>const ABIL='a/abilities/';</script>\n<script src=\"attacks.js\"></script>\n</body>")
swap("PROP='<i class=\"prop\">Proposed</i>'", "PROP=''")                                  # the owner approved the kill rewards on 2026-12-22
swap(' Cosmetic only. Proposed, not in the game yet.', ' Cosmetic only.')
swap('<title>Book: Bestiary, Hunting Grounds, Traits</title>', '<title>Bestiary: Attacks and What Stops Them</title>')
open(p, 'w').write(h); print('built', out)
