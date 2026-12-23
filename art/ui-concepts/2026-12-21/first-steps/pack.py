#!/usr/bin/env python3
"""Pack a page into a folder that runs alone from any web server. Usage: python3 pack.py <out dir> [town]
(the out dir must not exist yet; with "town": Training, the Burning Tower and Settings, else sign-in, hero creation and hero select)"""
import sys, os, re, json, shutil
out = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__)); con = os.path.dirname(here); repo = os.path.abspath(os.path.join(con, '../../..'))
os.makedirs(out + '/kit')
def put(src, rel):
    dst = os.path.join(out, rel); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy(src, dst)
rd = lambda p: open(p, encoding='utf-8').read()
def wr(rel, t): open(os.path.join(out, rel), 'w', encoding='utf-8').write(t)
kitjs, kitcss, door = rd(con + '/kit/hearth-kit.js'), rd(con + '/kit/hearth-kit.css'), rd(here + '/door.js')
for f in set(re.findall(r'assets/fonts/([\w.-]+)', kitcss)): put(f'{repo}/assets/fonts/{f}', 'r/assets/fonts/' + f)
for f in ('window-frame/B4-01.png', 'title-plate/B4-01.png'): put(f'{con}/{f}', 'a/' + f)
for p in set(re.findall(r"'((?:hearthfire|pixel)/[\w/]+)'", kitjs)):
    if os.path.exists(f'{repo}/assets/icons-bundle/{p}.png'): put(f'{repo}/assets/icons-bundle/{p}.png', f'r/assets/icons-bundle/{p}.png')
if sys.argv[2:] == ['town']:
    js = {n: rd(f'{here}/{n}.js') for n in ('scene', 'town', 'training', 'chest', 'tower', 'settings')}; items = f'{repo}/assets/icons-bundle/pixel/items/'
    names = set(re.findall(r"'(\w+)'", js['chest'])) | {f'training_{w}_{h}h' for w in ('sword', 'bow', 'wand', 'shield') for h in (12, 24)} \
        | {f'{k}_{m}' for k in ('tower_key', 'waterlogged_key', 'bone_key') for m in ('bronze', 'silver', 'gold', 'platinum')}
    for n in sorted(names):
        if os.path.exists(f'{items}{n}.png'): put(f'{items}{n}.png', f'r/assets/icons-bundle/pixel/items/{n}.png')
    for f in os.listdir(f'{repo}/assets/ui/tower'):
        if 'narrow' not in f: put(f'{repo}/assets/ui/tower/{f}', 'r/assets/ui/tower/' + f)
    for f in ('square', 'heroes', 'fx', 'smoke', 'yard', 'town', 'keepers', 'shaft-tower', 'shaft-flooded', 'shaft-bone'): put(f'{here}/art/{f}.png', f'art/{f}.png')
    wr('meta.js', 'window.DOOR_META=' + rd(here + '/art/sprites.json') + ';\nwindow.TOWN_META=' + rd(here + '/art/town.json') + ';\nwindow.SHAFT_META=' + rd(here + '/art/shaft.json') + ';\n')
    wr('index.html', rd(here + '/town.html').replace('../kit/', 'kit/').replace('<script src="scene.js">', '<script src="meta.js"></script><script src="scene.js">'))
    js['town'] = js['town'].replace("HK.boot({art:'../'})", "HK.boot({root:'r/',art:'a/'})")
    for n, t in js.items(): wr(n + '.js', t)
    put(here + '/door.css', 'door.css'); put(here + '/town.css', 'town.css'); wr('kit/hearth-kit.js', kitjs); wr('kit/hearth-kit.css', kitcss.replace('../../../../assets/fonts/', '../r/assets/fonts/'))
    print(sum(len(f) for _, _, f in os.walk(out)), 'files'); sys.exit()
for table, d in (('AB', 'abilities'), ('ITN', 'items')):
    body = re.search(r'const ' + table + r'=\{(.*?)\};', door, re.S).group(1)
    for k in re.findall(r'(\w+):\[', body): put(f'{repo}/assets/icons-bundle/pixel/{d}/{k}.png', f'r/assets/icons-bundle/pixel/{d}/{k}.png')
for f in os.listdir(here + '/art'):
    if not re.match(r'shaft|keepers|town|yard', f): put(f'{here}/art/{f}', 'art/' + f)
legal = {f: re.sub(r'<!--.*?-->', '', rd(f'{repo}/legal/{f}'), flags=re.S) for f in ('PRIVACY_POLICY.md', 'TERMS_OF_SERVICE.md')}  # the owner's notes stay out
wr('legal.js', 'window.DOOR_LEGAL=' + json.dumps(legal, ensure_ascii=False) + ';\nwindow.DOOR_META=' + rd(here + '/art/sprites.json') + ';\n')
wr('index.html', rd(here + '/index.html').replace('../kit/', 'kit/').replace('<script src="scene.js">', '<script src="legal.js"></script>\n<script src="scene.js">'))
wr('door.js', door.replace("HK.boot({art:'../'})", "HK.boot({root:'r/',art:'a/'})"))
put(here + '/scene.js', 'scene.js'); put(here + '/door.css', 'door.css'); wr('kit/hearth-kit.js', kitjs); wr('kit/hearth-kit.css', kitcss.replace('../../../../assets/fonts/', '../r/assets/fonts/'))
print(sum(len(f) for _, _, f in os.walk(out)), 'files')
