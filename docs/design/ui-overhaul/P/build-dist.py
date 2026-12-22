#!/usr/bin/env python3
"""Flatten the prototype into one folder that can be published as an artifact (no ../ paths, only the art it uses).
   python3 build-dist.py <out dir> [<dir of old 1920 shots named R-<screen>-<state>-1920.png>]"""
import os, re, shutil, sys
from pathlib import Path
here = Path(__file__).resolve().parent; root = here.parent; assets = root.parents[2] / 'assets'
out = Path(sys.argv[1]); shots = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if out.exists(): shutil.rmtree(out)
(out / 'screens').mkdir(parents=True)
src = {}
for f in ['index.html', 'p-shell.css', 'p-hunt.css', 'p-data.js', 'p-shell.js'] + ['screens/' + p.name for p in sorted((here / 'screens').glob('*.js'))]:
    t = (here / f).read_text()
    t = t.replace('../../../../assets/icons-bundle/pixel/', 'icons/').replace('../materials.css', 'materials.css').replace('../shell.css', 'shell.css').replace('../dir-', 'dir-').replace('../img/', 'img/').replace('../before/', 'before/')
    if f.startswith('screens/'): t = t.replace('url(img/', 'url(img/')
    src[f] = t; (out / f).write_text(t)
for f in ['materials.css', 'shell.css', 'ds-fonts.css', 'dir-a.css', 'dir-b.css', 'dir-c.css']:
    t = (root / f).read_text().replace('../../../assets/fonts/', 'fonts/'); src[f] = t; (out / f).write_text(t)
blob = '\n'.join(src.values()); toks = set(re.findall(r'[A-Za-z0-9_\-\.]+', blob))
pref = [t for t in toks if t.endswith('-') and len(t) >= 4] + ['sh-f-', 'm-']
n = 0
(out / 'img').mkdir()
for p in sorted((root / 'img').iterdir()):
    if p.name in toks or p.stem in toks or any(p.stem.startswith(x) for x in pref): shutil.copy(p, out / 'img' / p.name); n += 1
for d in ['items', 'heads', 'abilities', 'supplies']:
    for p in sorted((assets / 'icons-bundle/pixel' / d).iterdir()):
        if p.stem in toks: (out / 'icons' / d).mkdir(parents=True, exist_ok=True); shutil.copy(p, out / 'icons' / d / p.name); n += 1
(out / 'fonts').mkdir()
for m in re.findall(r"fonts/([a-z0-9\-]+\.woff2)", src['ds-fonts.css']): shutil.copy(assets / 'fonts' / m, out / 'fonts' / m); n += 1
if shots:
    from PIL import Image
    (out / 'before').mkdir()
    want = set(re.findall(r"R-[a-z]+-", blob)) | {'SHELL-'}
    for p in sorted(shots.glob('*-1920.png')):
        if any(p.name.startswith(w) for w in want): Image.open(p).convert('RGB').save(out / 'before' / p.name.replace('-1920.png', '.jpg'), quality=78); n += 1
size = sum(f.stat().st_size for f in out.rglob('*') if f.is_file()); files = sum(1 for f in out.rglob('*') if f.is_file())
print(files, 'files', round(size / 1e6, 1), 'MB')
