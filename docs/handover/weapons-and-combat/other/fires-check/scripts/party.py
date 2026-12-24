import json
from collections import defaultdict
rows=[json.loads(l) for l in open('A.jsonl')]
P={'hammer':'p0 tank,hammer,bow,healer','axes':'p1 tank,axes,mage,healer','sword':'p2 tank,sword,crossbow,healer'}
acc=defaultdict(lambda:defaultdict(lambda:[0,0]))
for o in rows:
  if not o.get('F') or o['bar']!='def': continue
  p=P[o['seats'][1]]
  for i,f in enumerate(o['F']):
    for t in ('worrier','snuffed','hayloft','numbed','lime_pit','spore_dust','sour_vault','soft_scale','file_breaker'):
      v=f.get('T:'+t)
      if v: a=acc[t][(p,o['seats'][i],o['risk'])][0:2]; q=acc[t][(p,o['seats'][i],o['risk'])]; q[0]+=v[2]; q[1]+=v[3]
for t in acc:
  print(t)
  for k in sorted(acc[t]): 
    if k[2]=='steady': print('   ',k[0],k[1],f"{100*acc[t][k][1]/acc[t][k][0]:.1f}%")
