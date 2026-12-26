# hours per Level: best ground a party has at each Level. python3 ag.py V1 V2 ...
import json,sys,re,statistics as s
aged={r['id']:r for r in json.load(open('/tmp/lp/aged.json'))}
c=json.load(open('/tmp/lp/lv.json'))
V=[json.load(open(f'/tmp/lp/{v}.json')) for v in sys.argv[1:]]
def rd(d):
    o={}
    for k,q in d.items():
        p,L,g=k.split(' ')[0].split('@'); x=s.mean(z['levelXp'] for z in q)
        o.setdefault((int(L),p),[]).append((c['xp'][L]/(x/4),g,s.mean(z['gold'] for z in q),s.mean(z['supplies'] for z in q),sum(z['first'] is not None for z in q),len(q),s.mean(z['kills'] for z in q)))
    return {k:sorted(v) for k,v in o.items()}
R=[rd(v) for v in V]
for k in sorted(R[0]):
    print(k[0],k[1],' | '.join('%.2fh %s g%dk s%dk d%d/%d k%d'%(b[0],b[1][:12],b[2]/1e3,b[3]/1e3,b[4],b[5],b[6]) for b in (r[k][0] for r in R)))
if len(R)>1:
  print('hours per Level, mean of 3 parties'); 
  for L in sorted({k[0] for k in R[0]}):
    m=[s.mean(r[k][0][0] for k in r if k[0]==L) for r in R]; t=c['h'][str(L)]
    print(L,'table %.1f'%t,' '.join('%.2f'%x for x in m),' '.join('%+.0f%%'%(100*(x/m[0]-1)) for x in m[1:]))
