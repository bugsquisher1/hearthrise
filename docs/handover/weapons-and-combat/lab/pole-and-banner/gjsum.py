import json,collections
B={};G={}
for l in open('/tmp/wb.out'):
    r=json.loads(l); g,v=r['id'].split('|'); B[g,v,r['seed']]=r['xp']
for l in open('/tmp/gj.out'):
    r=json.loads(l)
    if 'xp' not in r: print(r.get('err','')[:100]); continue
    g,v=r['id'].split('|'); G[g,v,r['seed']]=r['xp']
for v,b in (('MG','Mbow'),('NG','Nhammer'),('JF','Mbow'),('JB','Mbow'),('JB','Mhammer')):
    P=collections.defaultdict(list)
    for (g,x,s),xp in G.items():
        if x==v and (g,b,s) in B: P[g].append((xp/B[g,b,s]-1)*100)
    m={g:round(sum(x)/len(x),1) for g,x in P.items()}
    print(v,'vs',b,'mean',round(sum(m.values())/max(1,len(m)),1),'n',sum(map(len,P.values())),m)
