#!/usr/bin/env python3
"""Pack this page into a folder that runs alone from any web server. Usage: python3 pack.py <out dir>  (the out dir must not exist yet)"""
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
for table, d in (('AB', 'abilities'), ('ITN', 'items')):
    body = re.search(r'const ' + table + r'=\{(.*?)\};', door, re.S).group(1)
    for k in re.findall(r'(\w+):\[', body): put(f'{repo}/assets/icons-bundle/pixel/{d}/{k}.png', f'r/assets/icons-bundle/pixel/{d}/{k}.png')
for f in os.listdir(here + '/art'): put(f'{here}/art/{f}', 'art/' + f)
legal = {f: re.sub(r'<!--.*?-->', '', rd(f'{repo}/legal/{f}'), flags=re.S) for f in ('PRIVACY_POLICY.md', 'TERMS_OF_SERVICE.md')}  # the owner's notes stay out
wr('legal.js', 'window.DOOR_LEGAL=' + json.dumps(legal, ensure_ascii=False) + ';\nwindow.DOOR_META=' + rd(here + '/art/sprites.json') + ';\n')
wr('index.html', rd(here + '/index.html').replace('../kit/', 'kit/').replace('<script src="scene.js">', '<script src="legal.js"></script>\n<script src="scene.js">'))
wr('door.js', door.replace("HK.boot({art:'../'})", "HK.boot({root:'r/',art:'a/'})"))
put(here + '/scene.js', 'scene.js'); put(here + '/door.css', 'door.css'); wr('kit/hearth-kit.js', kitjs); wr('kit/hearth-kit.css', kitcss.replace('../../../../assets/fonts/', '../r/assets/fonts/'))
print(sum(len(f) for _, _, f in os.walk(out)), 'files')
