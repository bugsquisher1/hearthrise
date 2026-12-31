# python3 still_four.py : the four picked standing pictures (round2/berserker_b, ranger_b, sorcerer_b, druid_c) cleaned by hand into <who>.png, before they are turned and moved, so every
# later picture has the fix. Each face is painted again over the drawing (stern, plainly a woman's, the hair framing it), a bow and two staffs that came back in pieces are whole, and
# plain rows come out so all four stand about as tall as the female knight.
from PIL import Image
import math
P = {'a': '#0b0a0c', 'g': '#e6dcbc', 'i': '#dcae86', 'S': '#b5835f', 'l': '#e6dcbc', 'h': '#c9bfa0', 'd': '#a88457', 'D': '#6e4c30', 'r': '#8e1f1f', 'y': '#ffd36a', 'o': '#cfa25c', 'e': '#8a6440', 'E': '#6e4c30',
     'n': '#2c2e33', 'N': '#4a4d54', 'w': '#c4ccd2', 'W': '#969aa1', 'k': '#553a26', 'm': '#7a4f26', 'M': '#a8743a', 'q': '#3d2a1d', 'b': '#2b4a6a', 'v': '#4a5a2a', 'G': '#73944c', 'L': '#7ccf4a', 't': '#8a6440'}
rgb = lambda h: tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)) + (255,)
Q = {k: rgb(v) for k, v in P.items()}
class Pic:
    def __init__(s, f): s.im = Image.open(f'round2/{f}.png').convert('RGBA'); s.px = s.im.load()
    def on(s, x, y): return 0 <= x < 48 and 0 <= y < 48 and s.px[x, y][3] > 127
    def put(s, x, y, c):
        if 0 <= x < 48 and 0 <= y < 48: s.px[x, y] = (0, 0, 0, 0) if c == '.' else Q[c]
    def row(s, y, x, t):
        for k, c in enumerate(t):
            if c != ' ': s.put(x + k, y, c)
    def rows(s, y, x, ts):
        for k, t in enumerate(ts): s.row(y + k, x, t)
    def clear(s, x0, y0, x1, y1):
        for y in range(y0, y1):
            for x in range(x0, x1): s.put(x, y, '.')
    def pole(s, ys, at, a, b, over=False):
        """two px of wood and an outline at x = at(y); only on empty px unless `over`"""
        for y in ys:
            x = round(at(y))
            for k, c in ((-1, 'a'), (0, a), (1, b), (2, 'a')):
                if over or not s.on(x + k, y): s.put(x + k, y, c)
    def out(s, name, drop=()):
        o = Image.new('RGBA', (48, 48)); keep = [y for y in range(48) if y not in drop]
        for j, y in enumerate(keep): o.paste(s.im.crop((0, y, 48, y + 1)), (0, 48 - len(keep) + j))
        o.save(name + '.png'); print(name, o.getbbox())

# THE BERSERKER: pale hair loose down both shoulders, outside the face, braided at the ends
p = Pic('berserker_b'); p.clear(0, 0, 48, 8)
p.rows(4, 17, ['....aaaaa....',
               '...ahlhhda...',
               '..ahlhhhhda..',
               '..alhiiihda..',
               '.ahligiiSdda.',
               '.ahliaiaShda.',
               '.ahhigiiShda.',
               '.alhaiiSahda.',
               'aahdaSSSadhaa',
               'ahhda   adhda',
               'aldha a  hdda',
               'ahda a a adha',
               'aldha   ahdda',
               ' ahda   adha ',
               ' aDDa   aDDa ',
               ' adha   adha ',
               '  aa     aa  '])
p.out('berserker', drop=(41,))

# THE RANGER: one long blonde braid, a whole bow
p = Pic('ranger_b'); p.clear(32, 0, 48, 21); p.clear(32, 27, 48, 48); p.clear(30, 36, 32, 42); p.clear(17, 0, 28, 12)
p.rows(3, 17, ['...aaaaa..',
               '..aoyyoea.',
               '.aoyyooeea',
               '.aoyiiiiea',
               '.aoigiiSea',
               '.aoiaiaSea',
               '.aeigiiSa.',
               '.aoeiSSSa.',
               'aayoaSSaaa'])
p.rows(12, 17, ['aoya', 'aeoa', 'aoya', 'aeoa', 'aoya', 'aeoa', 'aoya', 'aeoa', 'aoya', 'abba', 'aeoa', ' aa '])
bow = lambda y: 33 + (y - 2) / 39 * -2 + 5 * math.sin(math.pi * (y - 2) / 39) ** 0.8 if 2 <= y <= 41 else 0
hand = {(x, y): p.px[x, y] for y in range(21, 27) for x in range(28, 38) if p.on(x, y)}
p.clear(37, 18, 48, 30)
p.pole(range(2, 42), bow, 'E', 'M', over=True)
for (x, y), c in hand.items():
    if x < 34 or y in (23, 24): p.px[x, y] = c
p.row(1, 33, 'aa'); p.row(42, 31, 'aa')
for y in range(3, 41):
    x = round(33 + (y - 2) / 39 * -2) - 1
    if not p.on(x, y): p.put(x, y, 'n')
p.out('ranger', drop=(33, 29))

# THE SORCERESS: black hair to the chest with one white lock, a face under the brim, a whole staff
p = Pic('sorcerer_b')
p.rows(10, 18, ['aaaaaaaaaaa',
                'anwiiiiSNna',
                'anwigiiSNna',
                'anwiaiaSNna',
                'anwigiiSNna',
                'anwaiiSaNna',
                'anwnaSSanNa',
                'anwNnaanNna',
                'anwna   Nna',
                'anNna   nNa',
                'anwna   Nna',
                'anwa    aNa',
                ' ana    ana',
                '  a      a '])
keep = {(x, y): p.px[x, y] for y in range(18, 25) for x in range(29, 38) if p.on(x, y)}
p.clear(33, 10, 44, 18); p.clear(32, 25, 44, 48)
staff = lambda y: 35.4 - (y - 10) * 0.075
p.pole(range(10, 46), staff, 'k', 'D', over=False)
for (x, y), c in keep.items(): p.px[x, y] = c
for y in range(17, 19): p.pole([y], staff, 'k', 'D', over=True)
p.row(46, 33, 'aa')
p.out('sorcerer', drop=(35, 30))

# THE DRUID: brown hair loose over both shoulders, a stern face, a whole staff
p = Pic('druid_c')
p.rows(7, 20, ['mkkigikk', 'kiigiiSk', 'kSiaiaSk', 'kkigiiSk', 'kaSiSSak', ' kaiSak '])
p.clear(10, 26, 14, 46)
p.pole(range(15, 19), lambda y: 12, 'k', 'm', over=True); p.pole(range(24, 45), lambda y: 12, 'k', 'm', over=False); p.row(45, 12, 'aa')
p.out('druid', drop=(37,))
