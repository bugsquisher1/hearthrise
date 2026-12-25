# still.py <who> <version> <raw turn, e.g. rot-bow-41> : one weapon version's eight standing pictures, snapped to the look's colors, loose specks gone, as turn/<who>-<version>/<facing>.png
import json, os, sys
from PIL import Image
from seat import near, H
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def specks(im, n):
    q = im.load(); seen = set()
    for i in [(x, y) for y in range(64) for x in range(64)]:
        if i in seen or not q[i][3]: continue
        c = [i]; seen.add(i)
        for x, y in c:
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    j = (x + a, y + b)
                    if 0 <= j[0] < 64 and 0 <= j[1] < 64 and j not in seen and q[j][3]: seen.add(j); c.append(j)
        if len(c) < n:
            for j in c: q[j] = (0, 0, 0, 0)
    return im
def snap(f, who, n=8):
    P = [rgb(h) for h in json.load(open(os.path.join(H, 'palettes.json')))[who]]; im = Image.open(f).convert('RGBA'); q = im.load(); memo = {}
    for y in range(64):
        for x in range(64):
            p = q[x, y]
            if p[3] < 128: q[x, y] = (0, 0, 0, 0); continue
            if p not in memo: memo[p] = near(p, P) + (255,)
            q[x, y] = memo[p]
    return specks(im, n)
if __name__ == '__main__':
    who, v, src = sys.argv[1:4]; d = os.path.join(H, 'turn', f'{who}-{v}'); os.makedirs(d, exist_ok=True)
    for f in ('south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'): snap(os.path.join(H, 'raw', who, src, f + '.png'), who).save(os.path.join(d, f + '.png'))
