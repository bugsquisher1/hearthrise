import json
from collections import defaultdict
B=[json.loads(l) for l in open('B.jsonl')]; S=[json.loads(l) for l in open('/tmp/w/c40/S2.jsonl')]
a=defaultdict(lambda:[0,0])
for o in B+S:
  sid=o['k'].split('|')[1]; base=sid.split('_v')[0] if '_v' in sid else sid
  if base not in('cairn_belt','ferry_pennies','bargemans_pole','lock_keepers_chain','the_cellar_key'):continue
  if base=='ferry_pennies' and o['bar']!='full':continue
  if base!='ferry_pennies' and o['bar']!='def':continue
  for i,f in enumerate(o['F']):
    n=sum(v[1] for k,v in f.items() if k.startswith('R:'+sid+':') and k.endswith('=did'))
    x=a[(sid,o['seats'][i],o['risk'])]; x[0]+=o['h']; x[1]+=n
ids=sorted(set(k[0] for k in a))
for s in ids: print(s,'; '.join(f"{w} {a[(s,w,'steady')][1]/max(.01,a[(s,w,'steady')][0]):.1f}/{a[(s,w,'bold')][1]/max(.01,a[(s,w,'bold')][0]):.1f}" for w in('tank','sword','hammer','axes','bow','crossbow','mage','healer') if a[(s,w,'steady')][0]))
