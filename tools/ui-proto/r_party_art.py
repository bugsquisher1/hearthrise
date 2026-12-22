# R-party art: the gate band the party stands on in the Party window. A native-scale (1 art px = 1 world px) strip cut from the
# town gate scene (img/bg-gate.png is a 2x render of a 720x450 native scene), with no baked figures in it, so the four heroes'
# own sprites stand in front of the open gate in marching order. Output: img/r-party-gate.png (720 x 71, native).
from PIL import Image
IMG = '/home/user/hearthrise/docs/design/ui-overhaul/img/'
src = Image.open(IMG + 'bg-gate.png').convert('RGBA')
y0, y1 = 136, 278                      # 2x rows: wall feet, the open gate and the packed dirt in front of it (above the guard and lamps)
band = src.crop((0, y0, src.width, y1))
native = band.resize((band.width // 2, band.height // 2), Image.NEAREST)
# check the scene really is 2x (every 2x2 block one color) so the strip stays on the one grid
bad = sum(1 for y in range(0, band.height - 1, 2) for x in range(0, band.width - 1, 2)
          if len({band.getpixel((x + i, y + j)) for i in (0, 1) for j in (0, 1)}) > 1)
native.save(IMG + 'r-party-gate.png')
print('r-party-gate.png', native.size, 'mixed 2x2 blocks:', bad)
