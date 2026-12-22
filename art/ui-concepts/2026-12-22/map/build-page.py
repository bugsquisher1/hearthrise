#!/usr/bin/env python3
"""Builds the review page: the current Hunts window prototype (../../2026-12-21/depth) with this map in its map column.
Usage: python3 build-page.py <out dir>. The Hunts thread owns the window; only the lines below are changed, and each must be found."""
import os, sys, re, json, base64, shutil, subprocess
here = os.path.dirname(os.path.abspath(__file__)); repo = os.path.abspath(os.path.join(here, '../../../..')); out = sys.argv[1]
subprocess.run([sys.executable, os.path.join(here, '../../2026-12-21/build-dist.py'), 'depth', out, '--pack'], check=True)
p = out + '/index.html'; h = open(p).read()
def sub(a, b, n=1):
    global h
    assert a in h, 'not found: ' + a[:80]; h = h.replace(a, b, n)
def cut(a, b, new):
    global h
    i = h.index(a); j = h.index(b, i); h = h[:i] + new + h[j:]
heads = {'charwood': [('Soot Devil', 'soot_devil', 136, 'Common'), ('Dead Collier', 'dead_collier', 138, 'Common'), ('Char Oak', 'char_oak', 142, 'Uncommon'), ('Reek', 'reek', 140, 'Rare')],
         'cobalt_delvings': [('Kobold Delver', 'kobold_delver', 136, 'Common'), ('Cobalt Beetle', 'cobalt_beetle', 137, 'Common'), ('Blue Cap', 'blue_cap', 138, 'Common'), ('Kobold Lamper', 'kobold_lamper', 140, 'Uncommon')]}
about = {'charwood': "Gault's colliers burn the wood to charcoal, and the soot and smoke get up and kill.", 'cobalt_delvings': 'Kobolds took the cobalt mines back, and blue fungus grows on the old mine timbers.'}
extra = [dict(id=k, n={'charwood': 'Charwood', 'cobalt_delvings': 'Cobalt Delvings'}[k], rg='mh', b=[136, 150], x=0, y=0, seal='rat', xp=[0, 0], gp=[0, 0], sup=[0, 0], cr=[list(c) for c in v], loot=dict(eq=[], mat=[], rare=[]), about=about[k]) for k, v in heads.items()]
sub('for(const g of G){const d=DEPTH_DATA[g.id]', 'G.push(...' + json.dumps(extra) + ');\nfor(const g of G){const d=DEPTH_DATA[g.id]')
sub('for(const g of G){const d=DEPTH_DATA[g.id];if(d)g.b=d.band}', "for(const g of G){const d=DEPTH_DATA[g.id];if(d)g.b=d.band;const m=WM.pinOf(g.id);g.rg={greenhaven:'gh',barrow_march:'bm',morrow_hills:'mh'}[m.region]}\n"
    "Object.assign(gN={},{muster_barrows:'The Muster Barrows',pyre_field:'The Pyre Field',ash_gardens:'The Ash Gardens'});for(const g of G)if(gN[g.id])g.n=gN[g.id];".replace('Object.assign(gN={},', 'const gN={};Object.assign(gN,'))
sub("const REGIONS={", "const REGIONS={mh:{name:'The Morrow Hills'},"); h = h.replace("const REGIONS={mh:{name:'The Morrow Hills'},", "const REGIONS={", 1); sub("['Pine Slope',84,194]]}};", "['Pine Slope',84,194]]},mh:{name:'The Morrow Hills',map:'hunts/map/greenhaven.png',marks:[]}};")
sub("const REC={early:", "SCEN_MORE=()=>{for(const [k,lv,pick] of [['late',62,'muster_barrows'],['end',142,'charwood']]){SCEN[k]={...SCEN.adv,pick,heroes:SCEN.adv.heroes.map((o,i)=>({...o,lv:lv+[1,2,0,1][i]}))}}};\nconst REC={early:".replace('SCEN_MORE=', 'const SCEN_MORE='))
sub("let scen='early',region='gh'", "SCEN_MORE();let scen='early',region='gh'")
h = h.replace("'Underleveled'", "'Above Your Level'").replace('>Underleveled<', '>Above Your Level<').replace('Show Outgrown (', 'Show Outgrown Grounds (').replace('Hide Outgrown', 'Hide Outgrown Grounds')
feat = {'charwood': 'art/world/charfolk/soot_devil', 'cobalt_delvings': 'art/world/delvefolk/kobold_delver'}
sub('const FEAT={', 'Object.assign(HK_META,' + json.dumps({v: json.load(open(os.path.join(repo, v + '.json'))) for v in feat.values()}) + ');\nconst FEAT={' + ''.join(f"{k}:()=>sheet('{v}')," for k, v in feat.items()))
# the map itself
h = re.sub(r'#chart canvas\s*\{[^}]*\}', '', h)
cut('function chartSize()', '/* ── the window ── */', """const RK={gh:'greenhaven',bm:'barrow_march',mh:'morrow_hills'};let soon=false;
const SOON={hobbs_fell:"Hobb's Fell",the_saltings:'The Saltings',carters_rest:"Carter's Rest",ox_road:'The Ox Road',wyvern_roost:'Wyvern Roost',unmarked_catacombs:'Unmarked Catacombs'};
const wmo=()=>({region:RK[region],pick:pick&&pick.id,next:nextHunt&&nextHunt.id,fit:id=>gById(id)?fitOf(gById(id)):'above',name:id=>gById(id)?gById(id).n:SOON[id],show:id=>!!gById(id)||soon,
 tip:id=>{const g=gById(id);return HK.tipHtml({name:g?g.n:SOON[id],sub:g?'Level '+g.b[0]+'\\u2013'+g.b[1]+' \\u00b7 '+FITW[fitOf(g)]:'Not yet in the game'},'')},onPick:id=>{const g=gById(id);if(g)setPick(g,false)}});
function drawChart(){WM.update(wmo())}
""")
sub("const cv=el('canvas');cv.id='chartc';ch.appendChild(cv);", '')
sub("hud.appendChild(W.win);chartEvents();", "hud.appendChild(W.win);WM.mount(ch,wmo());for(const n of $('cleg').querySelectorAll('i'))n.replaceWith(WM.key(n.parentNode.className||'in'));")
sub('page();chartSize();if(pick)panTo(pick);drawChart();guideView()', 'page();guideView()'); sub('if(pan)panTo(g);drawChart()', 'drawChart()')
sub("for(const k in REGIONS){try{PAPER[k]=await load(ART+REGIONS[k].map)}catch(e){PAPER[k]=null}}", "await WM.load('map/',WM_PLACES);")
sub("scene(Q.scene==='adv'?'adv':'early');", "if(Q.soon==='1')soon=true;scene(SCEN[Q.scene]?Q.scene:'early');")
sub('<button data-c="adv">Experienced</button>', '<button data-c="adv">Level 28</button><button data-c="late">Level 62</button><button data-c="end">Level 142</button>'); sub('data-c="early" class="on">Early Game', 'data-c="early" class="on">Level 7')
sub('<button data-rg="bm">The Barrow March</button>', '<button data-rg="bm">The Barrow March</button><button data-rg="mh">The Morrow Hills</button></div>\n <span>Unopened Grounds</span><div><button data-sn="0" class="on">Hidden</button><button data-sn="1">Shown</button>')
sub("document.querySelectorAll('#bar [data-c]')", "document.querySelectorAll('#bar [data-sn]').forEach(b=>b.onclick=()=>{soon=b.dataset.sn==='1';document.querySelectorAll('#bar [data-sn]').forEach(o=>o.classList.toggle('on',o===b));build()});\n document.querySelectorAll('#bar [data-c]')")
sub('</style>\n</head>', '</style>\n<link rel="stylesheet" href="map/world-map.css">\n</head>'); sub('<script src="depth.js"></script>', '<script src="map/places.js"></script>\n<script src="map/world-map.js"></script>\n<script src="depth.js"></script>')
h = re.sub(r'<title>.*?</title>', '<title>Hearthrise: World Map</title>', h, count=1); h = re.sub(r'(<meta name="claude:search" content=")[^"]*', r'\1World map prototype: hand-inked region maps in the Hunts window, with a drawing for every hunting ground', h, count=1)
open(p, 'w').write(h)
os.makedirs(out + '/map')
for f in ('world-map.js', 'world-map.css'): shutil.copy(os.path.join(here, f), out + '/map/')
for f in os.listdir(os.path.join(here, 'art')): shutil.copy(os.path.join(here, 'art', f), out + '/map/')
k = open(out + '/pack.js').read(); pack = json.loads(k[len('window.HK_PACK='):-1])
for v in heads.values():
    for _, m, *_ in v: r = 'assets/icons-bundle/pixel/heads/' + m + '.png'; pack['r/' + r] = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(repo, r), 'rb').read()).decode()
for v in feat.values(): pack['r/' + v + '.png'] = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(repo, v + '.png'), 'rb').read()).decode()
for m in [m for m in pack if m.startswith('a/hunts/map/') and '/seal-' not in m]: del pack[m]  # the seals are still used beside creatures
open(out + '/pack.js', 'w').write('window.HK_PACK=' + json.dumps(pack, separators=(',', ':')) + ';'); print('page built in', out)
