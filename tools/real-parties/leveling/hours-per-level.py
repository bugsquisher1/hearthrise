# an.py A B : by Level, best ground each party (chosen on A, same ground on B and B's own best), hours a Level
import json,sys,statistics as s
c=json.load(open('/tmp/old/levels.json'))
def rd(n):
    o={}
    for k,q in json.load(open(f'/tmp/lp/{n}.json')).items():
        p,L,g=k.split(' ')[0].split('@')
        if any(x is None for x in q): continue
        o.setdefault((int(L),p),{})[g]={z:s.mean(x[z] for x in q) for z in('kills','levelXp','gold','supplies','deaths','depth','rares','skillXp')}|{'d':sum(x['first'] is not None for x in q),'n':len(q)}
    return o
A,B=rd(sys.argv[1]),rd(sys.argv[2]); v='-v' in sys.argv
Ls=sorted({k[0] for k in A})
print('Lvl  h/Lvl before>after   XP/hero k     kills        gold/hero      supplies/hero  net gold  rares  deaths(hunts)')
for L in Ls:
    P=[k for k in A if k[0]==L]; a=[];b=[]
    for k in P:
        g=max(A[k],key=lambda x:A[k][x]['levelXp']); g2=max(B[k],key=lambda x:B[k][x]['levelXp'])
        a.append(A[k][g]);b.append(B[k][g2])
        if v: print('   ',L,k[1],g[:12],'>',g2[:12],'%.2fh>%.2fh'%tuple(c['xp'][str(L)]/(x['levelXp']/4) for x in(A[k][g],B[k][g2])),'depth %.1f>%.1f'%(A[k][g]['depth'],B[k][g2]['depth']),'d %d>%d'%(A[k][g]['d'],B[k][g2]['d']))
    m=lambda r,z:s.mean(x[z] for x in r)
    h=[s.mean(c['xp'][str(L)]/(x['levelXp']/4) for x in r) for r in(a,b)]
    pc=lambda z:100*(m(b,z)/m(a,z)-1) if m(a,z) else 0
    al=[(A[k][g]['d'],B[k][g]['d'],A[k][g]['n']) for k in P for g in A[k]]
    net=[(m(r,'gold')-m(r,'supplies'))/4e3 for r in(a,b)]
    print('%3d  %.2f > %.2f %+5.1f%%  %4.0f>%4.0f  %3.0f>%3.0f %+5.1f%%  %5.1fk>%5.1fk %+5.1f%%  %4.1fk>%4.1fk %+5.1f%%  %5.1f>%5.1f %+.0f%%  %.2f>%.2f  %d>%d of %d'%(L,h[0],h[1],100*(h[1]/h[0]-1),m(a,'levelXp')/4e3,m(b,'levelXp')/4e3,m(a,'kills'),m(b,'kills'),pc('kills'),m(a,'gold')/4e3,m(b,'gold')/4e3,pc('gold'),m(a,'supplies')/4e3,m(b,'supplies')/4e3,pc('supplies'),net[0],net[1],100*(net[1]/net[0]-1),m(a,'rares'),m(b,'rares'),sum(x[0] for x in al),sum(x[1] for x in al),sum(x[2] for x in al)))
