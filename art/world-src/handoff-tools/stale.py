import json,subprocess,sys
from collections import OrderedDict
o=subprocess.run(['/opt/node24/bin/node','tools/world-art/anim-audit.mjs','--check'],capture_output=True,text=True);o=o.stdout+o.stderr
p='tests/anim-audit.baseline.json';j=json.loads(open(p).read(),object_pairs_hook=OrderedDict)
for l in o.splitlines():
    if 'stale baseline entry' in l: del j['accepted'][l.split('delete it): ')[1].strip()]
open(p,'w').write(json.dumps(j,indent=1,ensure_ascii=False)+'\n')
