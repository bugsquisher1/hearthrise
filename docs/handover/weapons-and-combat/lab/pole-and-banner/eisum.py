import json,sys,collections
sys.path.insert(0,'/tmp')
R={}
for l in open('/tmp/embiron.out'):
    if l[0]!='{': print(l[:150]); continue
    r=json.loads(l); g,v=r['id'].split('|'); R.setdefault((g,r['seed']),{})[v]=r
S=collections.defaultdict(list)
for k,d in sorted(R.items()):
    print(k,{v:(round(x['xp']/1000),'deaths',x['falls'],'held',x['held'],'u10',x['under10'],round(x['pulls'])) for v,x in d.items()})
    if len(d)==2: S[k[0]].append((d['iron']['xp']/d['ember']['xp']-1)*100)
for v in ('ember','iron'): print(v,sum(1 for d in R.values() if v in d and d[v]['falls']),'hunts with a death of',sum(1 for d in R.values() if v in d),'deaths',sum(d[v]['falls'] for d in R.values() if v in d))
for g,x in S.items(): print(g,'iron vs ember %+.1f'%(sum(x)/len(x)),len(x))
b=[d['bow'] for d in R.values() if 'bow' in d]
print('bow',sum(1 for x in b if x['falls']),'hunts with a death of',len(b))
for o in ('ember','iron'):
    x=[(d[o]['xp']/d['bow']['xp']-1)*100 for d in R.values() if 'bow' in d and o in d]
    if x: print(o,'vs bow %+.1f'%(sum(x)/len(x)),len(x))
