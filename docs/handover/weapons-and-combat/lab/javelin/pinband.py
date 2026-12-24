import json,re,sys
g=sys.argv[1]; p='/home/user/j1/tests/danger-band-pins.json'; raw=open(p,encoding='utf8').read(); d=json.loads(raw); r=d['grounds'][g]
t=open(f'/tmp/m3/cc2_{g}.txt',encoding='utf8').read()
v=re.search(rf'^{g} on the Danger scale .*: (\w+)$',t,re.M).group(1)
b=re.search(r'^  band (.*)$',t,re.M).group(1); pr=re.search(r'print of the rows measured: (\w+)',t).group(1)
ref,fl,top=[int(re.search(k+r' (\d+)',b).group(1)) for k in('refStep','floorStep','topStep')]
kh=re.search(r'refKillsHead (\S+(?: \d+\))?)',b).group(1); held=re.search(r'refHeld (\d+)',b).group(1); coin=re.search(r'coinPm (\d+)',b).group(1)
k='the floor of 120' if 'PAY' in kh else kh
assert v=='OPEN',v
r['print']=pr; r['measured']='2026-12-23'
r['hand']=(r.get('hand','')+' ' if r.get('hand') else '')+f"2026-12-23 (each weapon type its own abilities, joined with release 1): measured again on the rows as they now stand, {v}: refStep {ref}, floorStep {fl}, topStep {top}, refKillsHead {k}, refHeld {held}, coinPm {coin}. The row's own steps, kill rate and coin stay as set by hand above; pay is set again on this join."
ind=re.match(r'\{\n( *)',raw); out=json.dumps(d,ensure_ascii=False,indent=len(ind.group(1)) if ind else 1)
nl='\n' if raw.endswith('\n') else ''
open(p,'w',encoding='utf8').write(out+nl); print(g,pr,r['hand'][-330:])
