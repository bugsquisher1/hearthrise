# H-map.html generator, v2: pixel stamps (map_stamps.py) placed at x2 on the vellum chart.
import sys; sys.path.insert(0, '/home/user/scripts')
import map_stamps as MS
from PIL import Image
H = '../../../assets/icons-bundle/pixel/heads/'
I = '../../../assets/icons-bundle/pixel/items/'
IMG = '/home/user/hearthrise/docs/design/ui-overhaul/img/'
W, HH = 520, 430

def stepped(pts, step=4):
    d = []; x, y = pts[0]; d.append(f'M{x} {y}')
    for (tx, ty) in pts[1:]:
        while (x, y) != (tx, ty):
            dx = max(-step, min(step, tx - x)); dy = max(-step, min(step, ty - y))
            if dx: x += dx; d.append(f'H{x}')
            if dy: y += dy; d.append(f'V{y}')
    return ' '.join(d)

def stamp(name, x, y):
    w, h = Image.open(IMG + name + '.png').size
    return f'<image href="img/{name}.png" x="{x}" y="{y}" width="{w}" height="{h}"/>'

HAV = (170, 246)
grounds = {
 'cellar':  dict(x=112, y=318, name='Mill Cellar', lv='Level 1 to 8', head='rat', state='ok'),
 'sewer':   dict(x=222, y=324, name='The Sewer', lv='Level 5 to 19', head='drain_rat', state='ok'),
 'thicket': dict(x=304, y=160, name='Meadowbrook Thicket', lv='Level 5 to 15', head='gray_wolf', state='pick'),
 'wick':    dict(x=372, y=300, name='Wickstead', lv='From Level 10', head='granary_rat', state='dim'),
 'moss':    dict(x=448, y=88, name='Mosslight Glade', lv='From Level 16', head='carrion_crow', state='dim'),
 'bell':    dict(x=86, y=118, name='Bellstone Cut', lv='From Level 24', head='banded_deserter', state='dim'),
}
svg = [f'<svg class="chart" width="{W*2}" height="{HH*2}" viewBox="0 0 {W} {HH}" shape-rendering="crispEdges">']

# hills: the Bellstone ridge in the north west and the copper hill in the north east, in ranges, back to front
# the Bellstone ridge: one long range, west to east, a second row in front
random_r = __import__('random').Random(5)
ridge = []
x = 4
while x < 200:
    big = random_r.random() < .45 and x < 170
    ridge.append((x, 50 + random_r.randint(0, 6) if big else 58 + random_r.randint(0, 8), 2 if big else random_r.randint(0, 1)))
    x += (18 if big else 11) + random_r.randint(0, 6)
ridge += [(30, 76, 0), (58, 80, 1), (140, 74, 0), (214, 70, 1)]
# the copper hill: one big hill with its foothills
copper = [(452, 18, 2), (436, 28, 0), (474, 30, 1), (488, 22, 0), (420, 38, 1), (500, 36, 1)]
# low hills north of the Thicket
low = [(262, 52, 1), (278, 46, 0), (294, 54, 1), (344, 38, 0), (358, 44, 1)]
hills = ridge + copper + low
for x, y, v in sorted(hills, key=lambda h: h[1]):
    svg.append(stamp(f'map-hill{v}', x, y))
svg.append('<text x="468" y="10" class="t-sm halo" text-anchor="middle">the copper hill</text>')
svg.append('<text x="232" y="64" class="t-sm halo">the Bellstone ridge</text>')

# fields: the farmland round Havora and Wickstead, in loose blocks
# a patchwork: blocks laid edge to edge with a one pixel lane between them
fields = [(104,200,0),(126,200,2),(104,211,1),(122,210,0),(194,204,2),(214,204,1),(194,213,1),(212,214,0),
          (126,276,0),(148,276,1),(126,287,2),(146,286,0),(186,282,2),(206,282,0),(186,292,1),
          (398,338,0),(420,338,2),(398,349,1),(418,348,0),(330,340,1),(350,340,2)]
for x, y, v in fields:
    svg.append(stamp(f'map-field{v}', x, y))

# the mill pond and the brook
svg.append('<rect x="72" y="276" width="26" height="12" fill="var(--water1)"/><rect x="76" y="272" width="18" height="20" fill="var(--water1)"/>')
brook = [(492, 124), (474, 128), (452, 124), (436, 132), (420, 150), (398, 150), (380, 168), (372, 192), (352, 206), (338, 228), (318, 236), (300, 254),
         (282, 262), (258, 264), (236, 262), (214, 266), (190, 262), (170, 266), (140, 266), (110, 276), (96, 282)]
bp = stepped(brook, 2)
svg.append(f'<path d="{bp}" fill="none" stroke="var(--water1)" stroke-width="3"/>')
svg.append(f'<path d="{stepped([(72,284),(50,298),(20,300),(0,306)],2)}" fill="none" stroke="var(--water1)" stroke-width="3"/>')
svg.append('<text x="410" y="190" class="t-it halo">the Meadowbrook</text>')

# woods: drawn along the brook, the Thicket the largest
woods = [('thicket', 236, 100, 168, 124, 140, 11, [(40, 50, 100, 96)]),
         ('upstream', 380, 64, 124, 76, 40, 12, [(24, 14, 124, 76)]),
         ('west', 6, 150, 64, 80, 26, 13, []),
         ('south', 404, 356, 108, 66, 34, 14, []),
         ('ditch', 14, 346, 74, 66, 18, 15, [])]
for name, x, y, w, h, n, seed, holes in woods:
    MS.wood(name, w, h, n, seed, holes)
    svg.append(stamp(f'map-wood-{name}', x, y))

# roads (ink, dashed, stepped) then the picked route in red-brown ink
roads = [[(164, 230), (164, 190), (110, 166), (92, 146)], [(196, 252), (260, 290), (340, 300)], [(326, 150), (368, 124), (420, 106)],
         [(150, 258), (124, 300)], [(190, 262), (218, 308)], [(394, 302), (450, 272), (520, 266)], [(170, 262), (170, 340), (190, 430)]]
for r in roads:
    svg.append(f'<path d="{stepped(r, 4)}" fill="none" stroke="var(--earth2)" stroke-width="1.5" stroke-dasharray="3 2"/>')
pick = [(190, 236), (224, 212), (252, 194), (272, 178), (288, 168)]
svg.append(f'<path d="{stepped(pick, 4)}" fill="none" stroke="var(--bone0)" stroke-width="5"/>')
svg.append(f'<path d="{stepped(pick, 4)}" fill="none" stroke="var(--cloth1)" stroke-width="2.5" stroke-dasharray="5 2"/>')
svg.append('<text x="470" y="260" class="t-sm halo" text-anchor="end">to the Barrow March</text>')
svg.append('<text x="196" y="424" class="t-sm halo">south road</text>')

# buildings: the mill on its pond, bridges where roads cross the brook, farmsteads by the fields
svg.append(stamp('map-mill', 94, 266))
svg.append(stamp('map-bridge', 164, 262))
svg.append(stamp('map-bridge', 226, 262))
svg.append(stamp('map-bridge', 414, 146))
for x, y in [(146, 188), (234, 226), (322, 300), (430, 322), (52, 228)]:
    svg.append(stamp('map-farm', x, y))

# Havora: the walled keep
hx, hy = HAV
svg.append(stamp('map-keep', hx - 11, hy - 16))
svg.append(f'<text x="{hx}" y="{hy+12}" class="t-town halo" text-anchor="middle">Havora</text>')

# grounds: a head in a vellum plate, the pick ringed in red-brown ink
for k, g in grounds.items():
    x, y = g['x'], g['y']
    svg.append(f'<g class="g-{g["state"]}">')
    if g['state'] == 'pick':
        svg.append(f'<rect x="{x-14}" y="{y-14}" width="28" height="28" fill="var(--cloth1)"/>')
        svg.append(f'<rect x="{x-12}" y="{y-12}" width="24" height="24" fill="var(--bone0)"/>')
    svg.append(f'<rect x="{x-11}" y="{y-11}" width="22" height="22" fill="var(--bone1)" stroke="var(--earth1)" stroke-width="1"/>')
    flt = ' style="filter:grayscale(1)"' if g['state'] == 'dim' else ''
    svg.append(f'<image href="{H}{g["head"]}.png" x="{x-8}" y="{y-9}" width="16" height="16"{flt}/>')
    svg.append(f'<text x="{x}" y="{y+21}" class="t-name halo" text-anchor="middle">{g["name"]}</text>')
    svg.append(f'<text x="{x}" y="{y+29}" class="t-lv halo" text-anchor="middle">{g["lv"]}</text>')
    svg.append('</g>')
svg.append('</svg>')
SVG = '\n'.join(svg)

def mon(head, name, lv, boss=False):
    return f'<div class="mon{" boss" if boss else ""}"><span class="hd"><img src="{H}{head}.png"></span><span class="n">{name}</span><span class="l">Level {lv}</span></div>'
def drop(item, name, note):
    return f'<div class="drp"><div class="sock"><img src="{I}{item}.png"></div><span class="n">{name}</span><span class="o">{note}</span></div>'

html = open('/home/user/scripts/map-template2.html').read()
html = html.replace('%%SVG%%', SVG)
html = html.replace('%%MONS%%', ''.join([
    mon('gray_whelp', 'Wolf Pup', 5), mon('gray_wolf', 'Gray Wolf', 8), mon('briarcoat_wolf', 'Briarcoat Wolf', 10),
    mon('dire_gray', 'Dire Gray', 13), mon('grayjaw', 'Old Grayjaw', 15, True)]))
html = html.replace('%%DROPS%%', ''.join([
    drop('wolf_pelt', 'Wolf Pelt', 'every pack'), drop('grayjaw_whisker', 'Grayjaw Whisker', 'Odo pays 40'),
    drop('alpha_fang', 'Alpha Fang', 'Old Grayjaw'), drop('graypelt_cloak', 'Graypelt Cloak', 'rare')]))
open('/home/user/hearthrise/docs/design/ui-overhaul/H-map.html', 'w').write(html)
print('ok')
