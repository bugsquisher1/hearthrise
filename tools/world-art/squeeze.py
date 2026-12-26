#!/usr/bin/env python3
"""tools/world-art/squeeze.py: the same atlas in fewer bytes. No pixel, color or size changes: only the compressed stream is packed again, slower (Zopfli), about 7% smaller.

  pip install zopfli
  python3 tools/world-art/squeeze.py tanyards gardens ...    each set's every page, rewritten in place when it comes out smaller

build.mjs packs with Node's own zlib, so a set built again is its larger self until this runs on it. Run it last.
"""
import glob, os, struct, sys, zlib
from zopfli.zlib import compress

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'world')


def chunks(data):
    at = 8
    while at < len(data):
        size, = struct.unpack('>I', data[at:at + 4])
        yield data[at + 4:at + 8], data[at + 8:at + 8 + size]
        at += 12 + size


def squeeze(path):
    with open(path, 'rb') as f:
        data = f.read()
    parts = list(chunks(data))
    raw = zlib.decompress(b''.join(body for kind, body in parts if kind == b'IDAT'))
    packed = compress(raw, numiterations=15)
    if zlib.decompress(packed) != raw:
        raise SystemExit('squeeze: ' + path + ' does not unpack to itself')
    out, done = data[:8], False
    for kind, body in parts:
        if kind == b'IDAT':
            if done:
                continue
            body, done = packed, True
        out += struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body))
    if len(out) < len(data):
        with open(path, 'wb') as f:
            f.write(out)
    return len(data), min(len(out), len(data))


if __name__ == '__main__':
    total = [0, 0]
    for name in sys.argv[1:]:
        pages = sorted(glob.glob(os.path.join(HERE, 'atlas-' + name + '.png')) + glob.glob(os.path.join(HERE, 'atlas-' + name + '.[0-9].png')))
        if not pages:
            raise SystemExit('squeeze: no atlas named ' + name)
        for page in pages:
            was, now = squeeze(page)
            total = [total[0] + was, total[1] + now]
            print(os.path.basename(page), was, now)
    print('saved', total[0] - total[1], 'bytes of', total[0])
