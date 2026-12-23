#!/bin/bash
# after tools/open-ground.mjs on a tree: the hand rows, the new screens' data, the title receipts (argv: tree)
set -e; cd "$1"; export PATH=/opt/node24/bin:$PATH
python3 - "$1" <<'P'
import sys
T=sys.argv[1]
p=T+'/src/shell/hunt-list.js'; s=open(p).read()
if 'quickthorn_maze:' not in s:
    a="wickstead: [0, 0, 0] });"; assert a in s; s=s.replace(a,"wickstead: [0, 0, 0],\n  quickthorn_maze: [0, 0, 0], greenfire_smelter: [20, 27, 10] });"); open(p,'w').write(s)
row=open('/mnt/project-files/new-ground/openings/s-241b-row.md').read().strip('\n')
p=T+'/docs/design/redesign/13-security-list.md'; L=open(p).read().split('\n')
if not any(x.startswith('| S-241b |') for x in L):
    i=[k for k,x in enumerate(L) if x.startswith('| S-241 |')][0]; L.insert(i+1,row); open(p,'w').write('\n'.join(L))
P
grep -q "quickthorn_maze" src/shell/book-habitat.js 2>/dev/null || git apply /mnt/project-files/new-ground/openings/new-ui/maze-smelter-new-ui.patch
node tests/read-receipts.mjs --sign /mnt/project-files/new-ground/openings/slayer-titles-read.txt --name opening-slayer-titles || true
node tests/read-receipts.mjs --sign /mnt/project-files/new-ground/openings/field-notes-read.txt --name opening-field-notes || true
