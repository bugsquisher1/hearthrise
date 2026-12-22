#!/usr/bin/env python3
"""Style pictures for the drawn destinations: the map's own pen at the size the places are drawn (transparent, 56 x 56)."""
import os
from ink import *
import regions as R
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gen', 'style')
def ref(n, f):
    s = Sheet(56, 56, 0); f(s); s.image().save(os.path.join(OUT, n + '.png'))
def town(s): s.rows(5, 26, R.TOWN, R.KEY)
def woods(s): R.wood(s, [(28, 34, 22, 13)], 26, 4, [(oak, 5), (pine, 2), (poplar, 1)], lambda x, y: x < 8 or x > 48 or y > 52 or y < 18, gap=4.6, size=(1.2, 1.1))
def heights(s): R.ranges(s, [(20, 44, 38, 34), (38, 48, 34, 26)], 3); scree(s, 28, 50, 34, 3, 14, 3)
def mill(s): R.crops(s, 6, 40, 20, 9, 3, 0); R.windmill(s, 38, 46); cottage(s, 16, 34, 2)
def mounds(s): hill(s, 28, 50, 46, 14, 5, ('leaf3', 'leaf4', 'pap5'), 'ink2'); R.ruin(s, 28, 40); bush(s, 10, 50, 2); dead(s, 46, 48, 3)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in (town, woods, heights, mill, mounds): ref(f.__name__, f)
