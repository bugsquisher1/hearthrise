import json,glob,collections
SZ=dict(red_vein=17,cracked_ore=19,pit_prop=7,narrow_crossing=19,pike_wall=19,thaw=17,clean_break=14,thin_ice=13)
ld=lambda p:[json.loads(l) for f in glob.glob(p) for l in open(f)]
def m(x):return sum(x)/len(x) if x else float('nan')
def se(x):
  a=m(x);return (sum((b-a)**2 for b in x)/max(1,len(x)-1)/max(1,len(x)))**.5
def added(r):
  out={};tot=sum(r['tot'])
  for h in range(4):
    for t,v in r['d'][h].items():
      f=1.0035**SZ[t];x=v/100*(1-1/f)*r['tot'][h];o=out.setdefault(t,[0,0,0]);o[0]+=x
      if t!='pit_prop':o[1]=v;o[2]=x/(r['tot'][h]-x)*100
  for t in out: out[t].append(out[t][0]/(tot-out[t][0])*100)
  return out
for f in ('tw?.jsonl','t?.jsonl'):
  R=ld(f);print(f,len(R));G=collections.defaultdict(list)
  for r in R:
    A=added(r)
    for t in (A or {'(none held)':[0,0,0,0]}):G[(r['n'],t)].append(A.get(t,[0,0,0,0]))
  for k,v in sorted(G.items()):print('  ',k[0].ljust(14),k[1].ljust(16),len(v),'held %.0f%% own +%.2f%% (%.1f..%.1f) party +%.2f%%'%(m([x[1] for x in v]),m([x[2] for x in v]),min(x[2] for x in v),max(x[2] for x in v),m([x[3] for x in v])))
R=ld('t?.jsonl');I={(r['n'],r['g'],r['seed']):r for r in R}
for p in 'kcasmh':
  q=[(I[(p+'1',)+k[1:]],r) for k,r in I.items() if k[0]==p+'0' and (p+'1',)+k[1:] in I]
  if q:print(p,len(q),'pairs: own',' '.join('%+.1f±%.1f'%(100*m([a['tot'][h]/b['tot'][h]-1 for a,b in q]),100*se([a['tot'][h]/b['tot'][h]-1 for a,b in q])) for h in range(4)),'| party %+.1f xp %+.1f±%.1f'%(100*m([sum(a['tot'])/sum(b['tot'])-1 for a,b in q]),100*m([a['xp']/b['xp']-1 for a,b in q]),100*se([a['xp']/b['xp']-1 for a,b in q])))
