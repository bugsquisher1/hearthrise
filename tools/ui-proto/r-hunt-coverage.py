# Measures how much of the hunt scene the HUD covers: a pixel counts as covered when the render differs from the
# bare backdrop (img/bg-party*.png or img/r-hunt-bg-barrows*.png) by more than 3 in any channel (the backdrop is drawn pixel-exact, so untouched scene matches).
# python3 tools/ui-proto/r-hunt-coverage.py
from PIL import Image, ImageChops
D = '/home/user/hearthrise/docs/design/ui-overhaul/'
ST = ['early', 'orders', 'advanced', 'bar2', 'multi', 'low', 'fellback']
BAR = {'advanced', 'bar2'}
for w in (1920, 2560):
    for s in ST:
        bg = ('r-hunt-bg-barrows' if s in BAR else 'bg-party') + ('-2560' if w == 2560 else '') + '.png'
        a = Image.open(D + 'shots/R-hunt-%s-%d.png' % (s, w)).convert('RGB')
        b = Image.open(D + 'img/' + bg).convert('RGB')
        if b.size != a.size: b = b.resize(a.size, Image.NEAREST)
        d = ImageChops.difference(a, b).split()
        m = ImageChops.lighter(ImageChops.lighter(d[0], d[1]), d[2]).point(lambda v: 255 if v > 3 else 0)
        n = m.histogram()[255]
        print('%-9s %d  covered %5.1f%%  scene shows %5.1f%%' % (s, w, 100 * n / (a.size[0] * a.size[1]), 100 - 100 * n / (a.size[0] * a.size[1])))
