# R-party / R-return / R-map world backgrounds. The town art (bg-gate, bg-hearth) is 2x of a 720x450 native scene.
# We rebuild it at native size, extend the canvas with a tile cut from the same scene (dirt at the gate, flagstones by the hearth),
# then scale by whole numbers only: x2 for 1920x1080 (--ap 2) and x3 for 2560x1440 (--ap 3). No smoothing.
from PIL import Image
IMG = '/home/user/hearthrise/docs/design/ui-overhaul/img/'

def native(name, crop=None):
    im = Image.open(IMG + name + '.png').convert('RGB').resize((720, 450), Image.NEAREST)
    return im.crop(crop) if crop else im

def tile_fill(canvas, src, box):
    t = src.crop(box)
    tw, th = t.size
    for y in range(0, canvas.size[1], th):
        for x in range(0, canvas.size[0], tw):
            canvas.paste(t, (x, y))

def build(name, crop, tilebox, anchor, out):
    src = native(name, crop)
    for W, H, k, tag in [(960, 540, 2, '1920'), (854, 480, 3, '2560')]:
        c = Image.new('RGB', (W, H))
        tile_fill(c, native(name), tilebox)
        ax, ay = anchor(W, H, src.size)
        c.paste(src, (ax, ay))
        big = c.resize((W * k, H * k), Image.NEAREST).crop((0, 0, 1920 if tag == '1920' else 2560, 1080 if tag == '1920' else 1440))
        big.save(IMG + f'{out}-{tag}.png')

# the gate: the muster before a hunt. Scene centred, dirt below and at the sides.
build('bg-gate', (4, 0, 715, 445), (262, 372, 358, 436), lambda W, H, s: ((W - s[0]) // 2, 0), 'r-party-bg')
# the hearth: the return. Scene at the right, flagstones to the left and below.
build('bg-hearth', None, (232, 8, 360, 136), lambda W, H, s: (W - s[0], 0), 'r-return-bg')
# the map is opened in town too: the hearth, scene at the left so the fire shows past the window's right edge
build('bg-hearth', None, (232, 8, 360, 136), lambda W, H, s: (W - s[0], 0), 'r-map-bg')
print('ok')
