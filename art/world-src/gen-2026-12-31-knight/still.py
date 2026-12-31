# still.py: the knight's standing picture made ready for its turns (by hand, no drawing): the shield's and the cloth's blue and gold as in the
# first picture (round/knight_a.png), the crest a shade redder, the steel one step lighter so the tank is found at once. Every color is the palette's.
#   python3 still.py   round2/knight_e.png -> knight.png
from PIL import Image
STEEL = {'3a3a3e': '4f4e52', '4a4d54': '6e727a', '4f4e52': '6a6865', '6a6865': '8a867d', '8a867d': 'aaa49a', 'aaa49a': 'c4ccd2', '969aa1': 'c4ccd2'}
CLOTH = {'3a4652': '2b4a6a', '4a4d54': '3a4652', '4f4e52': '5c6c7a', '6a6865': '5c6c7a', '2c2e33': '1a2c44'}
SHIELD = {'3a4652': '2b4a6a', '4a4d54': '2b4a6a', '4f4e52': '2b4a6a', '2c2e33': '1a2c44', '3a3a3e': '1a2c44', '231d1f': '1a2c44', 'dcae86': 'e8c547', 'a88457': 'c49a5c', '8a6440': 'a8743a', '6a6865': 'c49a5c', '8a867d': 'c49a5c'}
CREST = {'5e1a1f': '8e1f1f', '8e1f1f': 'c23a2a', '3e1216': '5e1a1f'}
SHIELD_BOX, CLOTH_BOX = (31, 20, 48, 47), (20, 32, 31, 48)
i = Image.open('round2/knight_e.png').convert('RGBA'); px = i.load()
inside = lambda b, x, y: b[0] <= x < b[2] and b[1] <= y < b[3]
def shield(x, y):   # its own outline: between the gold rims of the row
    row = [a for a in range(30, 48) if px0[a, y][3] and '%02x%02x%02x' % px0[a, y][:3] in ('dcae86', 'a88457', '8a6440', '6e4c30')]
    return inside(SHIELD_BOX, x, y) and row and min(row) <= x <= max(row)
px0 = i.copy().load()
for y in range(i.height):
    for x in range(i.width):
        p = px0[x, y]
        if p[3] < 128: continue
        h = '%02x%02x%02x' % p[:3]
        blue = inside(CLOTH_BOX, x, y) and any('%02x%02x%02x' % px0[a, b][:3] == '3a4652' for a in (x - 1, x, x + 1) for b in (y - 1, y, y + 1))
        t = (SHIELD if shield(x, y) else CLOTH if blue else {**STEEL, **CREST}).get(h)
        if t: px[x, y] = tuple(int(t[k:k + 2], 16) for k in (0, 2, 4)) + (255,)
for y in range(4):   # the stray light px on the crest's tip
    for x in range(i.width):
        if px[x, y][3] and px[x, y][0] - px[x, y][2] < 30 and max(px[x, y][:3]) > 90: px[x, y] = (0, 0, 0, 0) if y < 2 else (0xc2, 0x3a, 0x2a, 255)
i.save('knight.png')
