"""The Great Hearth as the game draws it, from hearth3/worn-b.png: its drawn fire taken out for the moving one, firelight laid on the steps,
the cupola's cut tip put back. Writes hearth-final.png (352 x 452, 4 px taller at the top) and logs-mask.png (white: what stands before the fire).
The game's own files are cut from these two by tools/world-art/hearth-fire.mjs."""
import numpy as np
from PIL import Image, ImageDraw
im = np.array(Image.open('hearth3/worn-b.png').convert('RGBA')); h, w = im.shape[:2]
rgb = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.uint8)
yy, xx = np.mgrid[0:h, 0:w]
# the logs that stay in front of the flames (hearth px)
m = Image.new('1', (w, h)); d = ImageDraw.Draw(m)
d.polygon([(151, 324), (156, 341), (164, 341), (203, 318), (203, 308), (199, 305), (192, 306), (154, 325)], fill=1)
d.polygon([(191, 327), (194, 338), (205, 339), (208, 332), (199, 324)], fill=1); d.polygon([(142, 320), (145, 329), (152, 327), (150, 320)], fill=1)
logs = np.array(m)
r, g, b = (im[..., i].astype(int) for i in range(3))
mouth = (xx > 130) & (xx < 218) & (yy > 252) & (yy < 316) & ~logs
hot = mouth & (r > 120) & (r - b > 70) & (xx > 143) & (xx < 206)
for y, x in np.argwhere(hot): im[y, x, :3] = rgb('#231d1f') if y % 7 == 0 or (x + 7 * (y // 7 % 2)) % 14 == 0 else rgb('#3e1216')   # brick, sooted red
# firelight on the steps, in three hard bands from the fire's mouth
lit = {'#aaa49a': ('#ffd36a', '#f2a03a', '#c49a5c'), '#8a867d': ('#f2a03a', '#c49a5c', '#a88457'), '#6a6865': ('#c49a5c', '#a88457', '#8a6440'), '#c49a5c': ('#ffd36a', '#ffd36a', '#f2a03a'),
       '#a88457': ('#f2a03a', '#c49a5c', '#a88457'), '#a8743a': ('#f2a03a', '#c49a5c', '#a88457'), '#8a6440': ('#c49a5c', '#a88457', '#8a6440'), '#cfa25c': ('#ffd36a', '#ffd36a', '#f2a03a'), '#7a4f26': ('#a8743a', '#a8743a', '#7a4f26'), '#6e4c30': ('#a8743a', '#8a6440', '#6e4c30')}
far = np.hypot((xx - 174) / 1.25, yy - 338); steps = (yy > 345) & (im[..., 3] > 0) & (np.abs(xx - 174) < 95)
src = im.copy()
for a, to in lit.items():
    at = steps & (src[..., :3] == rgb(a)).all(-1)
    for lo, hi, c in ((0, 40, to[0]), (40, 66, to[1]), (66, 88, to[2])): im[at & (far >= lo) & (far < hi), :3] = rgb(c)
out = np.zeros((h + 4, w, 4), np.uint8); out[4:] = im
cx = int(np.argwhere(im[0, :, 3] > 0).mean()) if (im[0, :, 3] > 0).any() else 178
for y, half in ((3, 1), (2, 1), (1, 0)): out[y, cx - half - 1:cx + half + 2] = (*rgb('#0b0a0c'), 255); out[y, cx - half:cx + half + 1] = (*rgb('#4a4d54'), 255)
out[0, cx] = (*rgb('#0b0a0c'), 255)
# the chest stands on the ledge itself (Tyler 2026-12-25, "make sure the chest sits on the hearth correctly"): the table is taken out, the shelf's floor runs on behind it
gy, gx = yy[:32, :56], xx[:32, :56]; floor = np.where((gy > 23 + gx // 14 % 2)[..., None], rgb('#6e4c30'), rgb('#553a26')); floor[gy < 9 + gx // 9 % 3] = rgb('#3d2a1d')
floor[(gx * 7 + gy * 13) % 43 == 0] = rgb('#3d2a1d'); out[320:352, 264:320, :3] = floor; out[320:352, 264:320, 3] = 255
# the banner's sign is the Hearthrise H (Tyler 2026-12-25, "i do want the H on the hearth"): the logo's two pillars and its arch with the fire under it, sewn in the old flame's gold
H = """aaaaa.......aaaaa
bbbbb.......bbbbb
.abbb.......abbb.
.abbb.......abbb.
.abbb.......abbb.
.abbb.......abbb.
.abbb.......abbb.
.abbb.......abbb.
.aaaaaaaaaaaaaaa.
.bbbbbbbbbbbbbbb.
.abbbb.....bbbbb.
.abbb...f...abbb.
.abbb...f...abbb.
.abbb..ff...abbb.
.abbb..fff..abbb.
.abbb.ffgff.abbb.
.abbb.fgggf.abbb.
.abbb.fgggf.abbb.
.abbb..ggg..abbb.
aaaaa.......aaaaa
bbbbb.......bbbbb""".split('\n')
cloth = out[99:132, 165:185]; r, g, b = (cloth[..., i].astype(int) for i in range(3)); sewn = (r > 110) & (g > 60) & (xx[:33, :20] > 0) & (xx[:33, :20] < 19)
cloth[sewn, :3] = out[126, 175, :3] if out[126, 175, 0] > 110 and out[126, 175, 1] < 60 else rgb('#8f2020')
for j, row in enumerate(H):
    for i, c in enumerate(row):
        if c != '.': out[104 + j, 167 + i] = (*rgb({'a': '#ffd36a', 'b': '#c49a5c', 'f': '#f2a03a', 'g': '#ffd36a'}[c]), 255)
Image.fromarray(out).save('hearth-final.png'); tall = np.zeros((h + 4, w), bool); tall[4:] = logs
k = (tall * 255).astype(np.uint8); Image.fromarray(np.dstack([k, k, k, np.full_like(k, 255)])).save('logs-mask.png')
