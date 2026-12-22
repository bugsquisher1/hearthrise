#!/usr/bin/env python3
<<<<<<< HEAD
"""Flatten one concept page (hud, work, hunts, early or items) into a self-contained folder for upload as an artifact.
Usage: python3 build-dist.py hud|work|hunts|early|items <out dir>
=======
"""Flatten one concept page (hud, work or hunts) into a self-contained folder for upload as an artifact.
Usage: python3 build-dist.py hud|work|hunts <out dir>
>>>>>>> origin/claude/project-thread-883qzy
The page keeps its markup. Paths are rewritten: kit/ beside the page, repo assets under r/, concept art under a/. Sprite metadata is inlined."""
import sys, os, re, json, shutil
page, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__)); repo = os.path.abspath(os.path.join(here, '../../..'))
html = open(os.path.join(here, page, 'index.html')).read()
own = {}
if page == 'items':  # it runs on the early game page's own files, so they travel beside it
    for f in re.findall(r'"\.\./early/([\w-]+\.(?:js|css))"', html): own[f] = open(os.path.join(here, 'early', f)).read()
    html = html.replace('../early/', '')
for f in re.findall(r'(?:src|href)="([\w-]+\.(?:js|css))"', html):
    if f not in own: own[f] = open(os.path.join(here, page, f)).read()
page_html = html; html = html + '\n'.join(own.values())  # the page's own files are searched for art paths too
kitjs = open(os.path.join(here, 'kit/hearth-kit.js')).read(); kitcss = open(os.path.join(here, 'kit/hearth-kit.css')).read()
shutil.rmtree(out, ignore_errors=True); os.makedirs(out + '/kit')
def put(rel, base=repo, pre='r/'):
    src = os.path.join(base, rel)
    if not os.path.exists(src): print('missing', rel); return
    dst = os.path.join(out, pre + rel); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy(src, dst)
for f in re.findall(r"assets/fonts/([\w.-]+)", kitcss): put('assets/fonts/' + f)
for f in ['a1','a2','b1','c1','d1','d2','e1','e2']: put('gen-hud/medallion-r2/'+f+'.png', here, 'a/')
for f in ['medallion-96','socket-rest-22','socket-low-22','coin-12','coal-left-48x24','coal-mid-32x24','coal-right-48x24']: put('gen-hud/picks/'+f+'.png', here, 'a/')
if page == 'work' and os.path.isdir(os.path.join(here, 'gen-work/picks')):
    for f in os.listdir(os.path.join(here, 'gen-work/picks')): put('gen-work/picks/' + f, here, 'a/')
put('window-frame/B4-01.png', here, 'a/'); put('title-plate/B4-01.png', here, 'a/'); put('assets/icons/gold.svg')
for p in re.findall(r"""['"]((?:hearthfire|pixel)/[\w/]+)['"]""", kitjs + html): put('assets/icons-bundle/' + p + '.png')
if page == 'items':
    for p in re.findall(r'"(pixel/[\w/]+)"', html): put('assets/icons-bundle/' + p + '.png')
    for f in os.listdir(os.path.join(here, 'items/sil')): put('sil/' + f, os.path.join(here, 'items'), '')
meta = {}
for s in re.findall(r"sheet:'(\w+)'", html): meta['art/world/heroes/' + s] = 1
for s in re.findall(r"sheet\('([\w/-]+)'\)", html): meta[s] = 1
for s in meta: put(s + '.png'); meta[s] = json.load(open(os.path.join(repo, s + '.json')))
for s in re.findall(r"load\(ROOT\+'([\w/.-]+)'\)", html): put(s)
for s in re.findall(r"load\(ART\+'([\w/.-]+)'\)", html): put(s, here, 'a/')
if page == 'hunts':
    for m in re.findall(r"\['[^']+','(\w+)',\d+,'", html): put('assets/icons-bundle/pixel/heads/' + m + '.png')
<<<<<<< HEAD
    for f in re.findall(r"""['"]((?:items|armour|weapons|food|supplies)/\w+)['"]""", html):
=======
    for f in re.findall(r"'((?:items|armour|weapons|food|supplies)/\w+)'", html):
>>>>>>> origin/claude/project-thread-883qzy
        for base in ('hearthfire/', 'pixel/'):
            if os.path.exists(os.path.join(repo, 'assets/icons-bundle/' + base + f + '.png')): put('assets/icons-bundle/' + base + f + '.png')
if os.path.isdir(os.path.join(here, page, 'map')):
    for f in os.listdir(os.path.join(here, page, 'map')): put(page + '/map/' + f, here, 'a/')
for a in re.findall(r"AB\('(\w+)'\)|\['(\w+)','[^']+',\d+,\d+,[01]\]", html): put('assets/icons-bundle/pixel/abilities/' + (a[0] or a[1]) + '.png')
for a in (re.findall(r"(?:id|makes):\[?'(\w+)'|takes:\[\['(\w+)'|\{id:'(\w+)'|:\['(\w+)','[^']+','(?:Requires )?\w+ \d+'\]", html) if page != 'hunts' else []):
    for x in a:
        if x: put('assets/icons-bundle/pixel/items/' + x + '.png')
for a in re.findall(r"'((?:r-)?work-\w+|bg-hearth)'", html): put('docs/design/ui-overhaul/img/' + a + '.png')
html = page_html
for f, t in own.items(): open(os.path.join(out, f), 'w').write(t)
html = html.replace('../kit/', 'kit/').replace("HK.boot({art:'../'})", "HK.boot({root:'r/',art:'a/'})")
html = html.replace('<script src="kit/hearth-kit.js"></script>', '<script>window.HK_META=' + json.dumps(meta, separators=(',', ':')) + '</script>\n<script src="kit/hearth-kit.js"></script>')
open(out + '/index.html', 'w').write(html)
open(out + '/kit/hearth-kit.js', 'w').write(kitjs)
open(out + '/kit/hearth-kit.css', 'w').write(kitcss.replace('../../../../assets/fonts/', '../r/assets/fonts/'))
if page in ('early', 'items'):  # small pictures travel in one pack.js, so the upload is a short list of files
    import base64
    pack = {}
    for d, _, fs in os.walk(out):
        for f in fs:
            q = os.path.join(d, f)
            if f.endswith('.png') and os.path.getsize(q) < 60000:
                pack[os.path.relpath(q, out)] = ('data:image/svg+xml' if f.endswith('.svg') else 'data:image/png') + ';base64,' + base64.b64encode(open(q, 'rb').read()).decode(); os.remove(q)
    open(out + '/pack.js', 'w').write('window.PACK=' + json.dumps(pack, indent=0) + ';')
    for f, a, r in [('kit/hearth-kit.js', 'i.src=src}', 'i.src=(window.PACK||{})[src]||src}'), ('index.html', "const IC=p=>ROOT+'assets/icons-bundle/'+p+'.png'", "const IC=p=>PACK['r/assets/icons-bundle/'+p+'.png']||ROOT+'assets/icons-bundle/'+p+'.png'"), ('index.html', '<script src="kit/', '<script src="pack.js"></script><script src="kit/')]:
        t = open(os.path.join(out, f)).read(); assert a in t, a; open(os.path.join(out, f), 'w').write(t.replace(a, r, 1))
n = sum(len(f) for _, _, f in os.walk(out)); print(page, n, 'files')
