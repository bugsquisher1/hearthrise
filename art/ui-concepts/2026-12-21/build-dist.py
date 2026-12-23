#!/usr/bin/env python3
"""Flatten one concept page (hud, work, hunts, early, action-bar, depth, items or hunts-refined) into a self-contained folder for upload as an artifact.
Usage: python3 build-dist.py hud|work|hunts|early|action-bar|depth|items|hunts-refined <out dir> [--pack]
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
if page in ('hunts', 'depth'):
    for m in re.findall(r"\['[^']+','(\w+)',\d+,'", html): put('assets/icons-bundle/pixel/heads/' + m + '.png')
    for f in re.findall(r"""['"]((?:items|armour|weapons|food|supplies)/\w+)['"]""", html):
        for base in ('hearthfire/', 'pixel/'):
            if os.path.exists(os.path.join(repo, 'assets/icons-bundle/' + base + f + '.png')): put('assets/icons-bundle/' + base + f + '.png')
if page == 'hunts-refined':  # its data names every creature and icon, so each quoted name that is a picture in the repo comes along
    js = ''.join(open(os.path.join(here, f)).read() for f in ('hunts-refined/app.js', 'hunts-refined/shared.js', 'hunts-refined/hunts-data.js', 'depth/depth.js', 'depth/guide.js', 'depth/depth-data.js'))
    for s in sorted(set(re.findall(r'''["']([\w/.-]+)["']''', js))):
        for pre in ('art/world/heroes/', ''):
            if '/' in s + pre and os.path.exists(os.path.join(repo, pre + s + '.json')) and os.path.exists(os.path.join(repo, pre + s + '.png')):
                put(pre + s + '.png'); meta[pre + s] = json.load(open(os.path.join(repo, pre + s + '.json')))
        for pre in ('assets/icons-bundle/', 'assets/icons-bundle/pixel/items/', 'assets/icons-bundle/pixel/supplies/'):
            if os.path.exists(os.path.join(repo, pre + s + '.png')): put(pre + s + '.png')
        if s.endswith('.png') and '/' in s and os.path.exists(os.path.join(repo, s)): put(s)
maps = 'hunts' if page == 'depth' else page  # the depth page draws the hunts maps
if os.path.isdir(os.path.join(here, maps, 'map')):
    for f in os.listdir(os.path.join(here, maps, 'map')): put(maps + '/map/' + f, here, 'a/')
for a in re.findall(r"AB\('(\w+)'\)|\['(\w+)','[^']+',\d+,\d+,[01]\]", html): put('assets/icons-bundle/pixel/abilities/' + (a[0] or a[1]) + '.png')
for a in (re.findall(r"(?:id|makes):\[?'(\w+)'|takes:\[\['(\w+)'|\{id:'(\w+)'|:\['(\w+)','[^']+','(?:Requires )?\w+ \d+'\]", html) if page not in ('hunts', 'depth') else []):
    for x in a:
        if x: put('assets/icons-bundle/pixel/items/' + x + '.png')
for a in re.findall(r"'((?:r-)?work-\w+|bg-hearth)'", html): put('docs/design/ui-overhaul/img/' + a + '.png')
if page == 'action-bar':
    # the bar reads its icons from its data, so ship every icon named there and every ability tile it can show
    for p in set(re.findall(r'"((?:hearthfire|pixel|items|armour|weapons|food|supplies)/[\w/-]+)"', html)):
        for base in ('', 'hearthfire/', 'pixel/'):
            if os.path.exists(os.path.join(repo, 'assets/icons-bundle/' + base + p + '.png')): put('assets/icons-bundle/' + base + p + '.png')
    for f in sorted(os.listdir(os.path.join(repo, 'assets/icons-bundle/pixel/abilities'))):
        if f[:-4] in html: put('assets/icons-bundle/pixel/abilities/' + f)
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
for f in re.findall(r'<script src="([\w-]+\.js)"></script>', html): shutil.copy(os.path.join(here, page, f), out)  # a page's own script
if page == 'hunts-refined':  # it also uses the depth page's scripts and the map thread's map
    for f in ('depth-data.js', 'depth.js', 'guide.js'): shutil.copy(os.path.join(here, 'depth', f), out)
    shutil.copytree(os.path.join(here, '../2026-12-22/map/art'), out + '/map/art')
    for f in ('world-map.js', 'world-map.css'): shutil.copy(os.path.join(here, '../2026-12-22/map', f), out + '/map/')
    open(out + '/index.html', 'w').write(html.replace('../depth/', '').replace('../../2026-12-22/map/', 'map/'))
if page == 'hunts-refined':  # its boot line is in app.js
    from PIL import Image  # it only shows creatures standing still, so the other rows of each sheet are emptied
    for s, m in meta.items():
        f = os.path.join(out, 'r', s + '.png'); im = Image.open(f).convert('RGBA'); h = m['anchor_px'][0] * 2; r = 0; keep = Image.new('RGBA', im.size)
        for a in m['anims']:
            for d in ('s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'):
                if a['dirs'].get(d) is None: continue
                if a['name'] == 'idle' and d in 'se': box = (0, r * h, im.width, r * h + h); keep.paste(im.crop(box), box)
                r += 1
        keep.save(f)
    p = out + '/app.js'; s = open(p).read(); assert "HK.boot({art:'../'})" in s; open(p, 'w').write(s.replace("HK.boot({art:'../'})", "HK.boot({root:'r/',art:'a/'})"))
n = sum(len(f) for _, _, f in os.walk(out)); print(page, n, 'files')
if '--pack' in sys.argv:  # every picture goes into one script, so an upload is a handful of files
    import base64
    packed = {}
    for d, _, fs in os.walk(out):
        for f in fs:
            p = os.path.join(d, f)
            if f.endswith('.png'):
                packed[os.path.relpath(p, out)] = 'data:image/png;base64,' + base64.b64encode(open(p, 'rb').read()).decode(); os.remove(p)
    open(out + '/pack.js', 'w').write('window.HK_PACK=' + json.dumps(packed, separators=(',', ':')) + ';')
    k = open(out + '/kit/hearth-kit.js').read(); assert 'i.src=src}' in k
    open(out + '/kit/hearth-kit.js', 'w').write(k.replace('i.src=src}', 'i.src=(window.HK_PACK&&HK_PACK[src])||src}', 1))
    h = open(out + '/index.html').read(); ic = "const IC=p=>ROOT+'assets/icons-bundle/'+p+'.png';"; assert ic in h or page == 'hunts-refined'  # that page asks HK_PACK itself
    h = h.replace(ic, "const IC=p=>HK_PACK[ROOT+'assets/icons-bundle/'+p+'.png']||'';").replace('<script>window.HK_META=', '<script src="pack.js"></script>\n<script>window.HK_META=', 1)
    open(out + '/index.html', 'w').write(h)
    print(sum(len(f) for _, _, f in os.walk(out)), 'files after packing')
