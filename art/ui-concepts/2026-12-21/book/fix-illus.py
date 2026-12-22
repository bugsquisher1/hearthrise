# Hand fixes to the PixelLab picks, at no generation cost. Run once, from the raw picks:
#   python3 fix-illus.py <folder with the snapped takes>
# The spider was drawn with seven legs, and the wolf's skull ran off the sheet.
import sys
from PIL import Image
src = sys.argv[1]
take = lambda n: Image.open(f'{src}/snapped_{n}.png').convert('RGBA')

s = take('cistern_spider-02')
leg = s.crop((16, 20, 40, 72))
out = Image.new('RGBA', s.size)
out.paste(leg, (24, 14), leg)      # the eighth leg stands behind the others
out.alpha_composite(s)
out.save('illus/cistern_spider.png')

take('gray_wolf-01').save('illus/gray_wolf.png')   # the smaller take, so the wolf stays smaller than Grayjaw

w, g = take('gray_wolf-study-02'), take('grayjaw-study-02')
out = Image.new('RGBA', w.size)
out.paste(g.crop((5, 0, 42, 64)), (0, 3))
out.alpha_composite(w.crop((36, 0, 125, 64)), (39, 0))
out.save('illus/gray_wolf-study.png')
