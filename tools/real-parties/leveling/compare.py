import json,sys,statistics as s
a,b=[json.load(open(f'/tmp/lp/{x}.json')) for x in sys.argv[1:3]]
T=2.365;A=B=0
for k in a:
    if k not in b: continue
    r=[k[:2]]
    for z in('kills','levelXp','gold'):
        x=[q[z] for q in a[k]];y=[q[z] for q in b[k]];n=len(y);d=[v-u for u,v in zip(x,y)];h=lambda v:T*s.stdev(v)/n**.5;m=s.mean(x)
        r.append('%s %.0f±%.0f > %.0f±%.0f (%+.1f%% ±%.1f)'%(z,m,h(x),s.mean(y),h(y),100*s.mean(d)/m,100*h(d)/m))
    c=lambda q:sum(t['first'] is not None for t in q);A+=c(a[k]);B+=c(b[k])
    print(' | '.join(r),'| deaths %d>%d of %d'%(c(a[k]),c(b[k]),len(b[k])))
print('deaths',A,B)
