# R-return: While you were away. A written account pinned to the board by the hearth (parchment, brass clips, brass caps
# because the player must answer), with the live plan in iron beside it. Bespoke: the hours ribbon, one ink lane per hero.
import sys; sys.path.insert(0, '/home/user/hearthrise/tools/ui-proto')
from r_pm_shell import page, shell, socket, seg, A
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/'
I = 'items/'

CSS = r"""
.veil{position:absolute;inset:0;background:var(--void);opacity:.55}
.win{left:calc(50% + 20*var(--ap));right:auto;bottom:auto;top:calc(var(--sh-top) + 4*var(--ap));transform:translateX(-50%);width:calc(720*var(--ap));max-width:calc(100% - 8*var(--ap))}
.win.small{width:calc(470*var(--ap));top:calc(110*var(--ap))}
.body{display:grid;grid-template-columns:1fr calc(236*var(--ap));gap:calc(8*var(--ap));align-items:start}
.small .body{grid-template-columns:1fr}
.acct{padding:calc(2*var(--ap)) calc(4*var(--ap)) calc(3*var(--ap));display:flex;flex-direction:column;gap:calc(3*var(--ap))}
.acct .t-section{display:flex;align-items:center;gap:calc(3*var(--ap))}
.acct .t-section::after{content:"";flex:1;height:var(--ap);background:var(--earth5);box-shadow:0 var(--ap) 0 var(--bone1)}
/* the hours ribbon */
.rib{display:grid;grid-template-columns:calc(40*var(--ap)) 1fr;row-gap:calc(1*var(--ap));align-items:center}
.rib .who{font:700 var(--t-meta)/1 var(--sans);color:var(--ink)}
.lane{position:relative;height:calc(9*var(--ap))}
.lane .seg2{position:absolute;top:calc(2*var(--ap));height:calc(5*var(--ap))}
.lane .hunt{background:url(img/r-return-hatch.png) 0 0/calc(4*var(--ap)) calc(4*var(--ap));box-shadow:inset 0 var(--ap) 0 var(--ink2),inset 0 calc(-1*var(--ap)) 0 var(--ink2)}
.lane .walk{background:url(img/r-return-dots.png) 0 50%/calc(2*var(--ap)) calc(2*var(--ap)) repeat-x}
.lane .wait{top:calc(4*var(--ap));height:var(--ap);background:var(--earth5)}
.lane .mk{position:absolute;top:var(--ap);width:calc(7*var(--ap));height:calc(7*var(--ap));margin-left:calc(-3*var(--ap));background:var(--bone1) 0 0/100% 100% no-repeat}
.axis{position:relative;height:calc(10*var(--ap));grid-column:2}
.axis span{position:absolute;white-space:nowrap;top:0;transform:translateX(-50%);font:700 var(--t-label)/1 var(--sans);color:var(--ink2);font-variant-numeric:lining-nums tabular-nums}
.axis span::before{content:"";position:absolute;left:50%;top:calc(-3*var(--ap));width:var(--ap);height:calc(2*var(--ap));background:var(--ink2)}
.key{display:flex;gap:calc(7*var(--ap));flex-wrap:wrap}
.key span{display:flex;align-items:center;gap:calc(2*var(--ap))}
.key i{width:calc(7*var(--ap));height:calc(7*var(--ap));background:0 0/100% 100% no-repeat;display:inline-block}
.key i.h{width:calc(12*var(--ap));height:calc(5*var(--ap));background:url(img/r-return-hatch.png) 0 0/calc(4*var(--ap)) calc(4*var(--ap));box-shadow:inset 0 var(--ap) 0 var(--ink2),inset 0 calc(-1*var(--ap)) 0 var(--ink2)}
.log{display:grid;grid-template-columns:calc(34*var(--ap)) 1fr;gap:calc(1*var(--ap)) calc(5*var(--ap))}
.log .tm{font:700 var(--t-meta)/1.45 var(--sans);color:var(--ink2);text-align:right;font-variant-numeric:lining-nums tabular-nums;white-space:nowrap}
.log .t-row{line-height:1.4}
table{border-collapse:collapse;width:100%}
th{font:700 var(--t-label)/1.2 var(--lab);letter-spacing:.01em;color:var(--ink2);text-align:left;padding:0 calc(3*var(--ap)) calc(1*var(--ap)) 0}
td{font:500 var(--t-row)/1.3 var(--sans);color:var(--ink);padding:calc(1*var(--ap)) calc(3*var(--ap)) calc(1*var(--ap)) 0;box-shadow:inset 0 calc(-1*var(--ap)) 0 var(--earth5);font-variant-numeric:lining-nums tabular-nums;white-space:nowrap}
td.r,th.r{text-align:right}
th.fd,td.fd{padding-left:calc(5*var(--ap))}
td b{font-weight:700}
td .face{width:calc(18*var(--ap));height:calc(17*var(--ap));display:inline-block;vertical-align:middle;margin-right:calc(2*var(--ap));background-repeat:no-repeat;background-size:calc(64*var(--ap)) calc(64*var(--ap));background-position:calc(-24*var(--ap)) calc(-20*var(--ap))}
.rare{color:var(--water1);font-weight:700}
.dead{color:var(--blood0);font-weight:700}
/* the iron side: the plan, live */
.plan{display:flex;flex-direction:column;gap:calc(5*var(--ap))}
.plan .blk{display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.find{display:flex;gap:calc(4*var(--ap));align-items:flex-start}
.find .tx{display:flex;flex-direction:column;gap:calc(1*var(--ap))}
.need{display:flex;align-items:center;gap:calc(3*var(--ap));justify-content:space-between;padding:calc(1*var(--ap)) 0}
.need .t-row{flex:1}
.carry{display:flex;flex-direction:column;gap:calc(1*var(--ap))}
.carry p{padding-left:calc(4*var(--ap));box-shadow:inset var(--ap) 0 0 var(--iron1)}
.plan .blk.lines{display:grid;grid-template-columns:1fr auto;gap:calc(2*var(--ap)) calc(4*var(--ap));align-items:center}
.wfoot{display:flex;align-items:center;gap:calc(6*var(--ap));padding-top:calc(7*var(--ap))}
.wfoot .sp{flex:1}
.qfind{display:flex;align-items:center;gap:calc(4*var(--ap));margin-top:calc(4*var(--ap));padding:calc(2*var(--ap)) 0}
.qfind .m-socket{width:calc(24*var(--ap));height:calc(24*var(--ap));display:flex;align-items:center;justify-content:center}
.qfind .m-socket img{width:32px;height:32px}
@media (min-width:2400px){.qfind .m-socket img{width:64px;height:64px}}
.qfind .sp{flex:1}
.prop{border:calc(2*var(--ap)) dashed var(--torch1);padding:calc(3*var(--ap))}
"""

def face(s): return f'<span class="face" style="background-image:url(img/hero-{s}.png)"></span>'
MK = {'level': 'r-return-mk-level', 'find': 'r-return-mk-find', 'death': 'r-return-mk-death', 'end': 'r-return-mk-end'}

def ribbon(total_h, lanes, ticks):
    pct = lambda h: f'{100*h/total_h:.3f}%'
    rows = ''
    for name, spans, marks in lanes:
        segs = ''.join(f'<i class="seg2 {k}" style="left:{pct(a)};width:{pct(b-a)}"></i>' for k, a, b in spans)
        mks = ''.join(f'<i class="mk" style="left:{pct(t)};background-image:url(img/{MK[k]}.png)"></i>' for k, t in marks)
        rows += f'<span class="who">{name}</span><div class="lane">{segs}{mks}</div>'
    ax = ''.join(f'<span style="left:{pct(t)}">{t} h</span>' for t in ticks)
    key = ('<div class="key t-meta"><span><i class="h"></i>Hunting</span><span><i style="background-image:url(img/r-return-mk-level.png)"></i>Level</span>'
           '<span><i style="background-image:url(img/r-return-mk-find.png)"></i>Rare find</span><span><i style="background-image:url(img/r-return-mk-death.png)"></i>Death</span>'
           '<span><i style="background-image:url(img/r-return-mk-end.png)"></i>Hunt ended</span></div>')
    return f'<div class="rib">{rows}<div class="axis">{ax}</div></div>{key}'

def table(rows, total):
    head = '<tr><th>Hero</th><th>Level</th><th class="r">Level XP</th><th class="r">Coins</th><th class="r">Supplies</th><th class="r">Gold kept</th><th class="fd">Found</th></tr>'
    body = ''.join(f'<tr><td>{face(s)}<b>{n}</b></td><td>{lv}</td><td class="r">{xp}</td><td class="r">{c}</td><td class="r">{sp}</td><td class="r"><b>{g}</b></td><td class="fd">{f}</td></tr>' for s, n, lv, xp, c, sp, g, f in rows)
    return f'<table>{head}{body}</table><p class="t-row">{total}</p>'

def window(st):
    caps = '<i class="m-cap tl"></i><i class="m-cap tr"></i><i class="m-cap bl"></i><i class="m-cap br"></i>'
    clips = '<i class="m-clip tl"></i><i class="m-clip tr"></i><i class="m-clip bl"></i><i class="m-clip br"></i>'
    side = f'<aside class="plan">{st["side"]}</aside>' if st.get('side') else ''
    return f"""<section class="win m-window m-steel-frame{' small' if st.get('small') else ''}">{caps}
  <div class="r-head"><h2 class="t-title">While you were away</h2><span class="t-meta">{st['away']}</span><div class="r-chips"><span class="r-esc">Esc</span></div></div>
  <div class="m-rule"></div>
  <div class="r-line"><p class="t-headline">{st['headline']}</p>{st['press']}</div>
  <div class="body">
    <div class="m-parchment acct">{clips}{st['acct']}</div>
    {side}
  </div>{st.get('extra','')}
  <div class="wfoot">{st['foot']}</div>
</section>{st.get('annot','')}"""

# ------------------------------------------------------------------ early: 7 h away, one Rare, food ran out
EARLY_LANES = [
 ('Brannoc', [('hunt', 0, 4.83), ('walk', 4.83, 5.0), ('wait', 5.0, 7)], [('level', 1.12), ('end', 4.83)]),
 ('Aldric',  [('hunt', 0, 4.83), ('walk', 4.83, 5.0), ('wait', 5.0, 7)], [('level', 1.08), ('end', 4.83)]),
 ('Tamsin',  [('hunt', 0, 4.83), ('walk', 4.83, 5.0), ('wait', 5.0, 7)], [('level', 1.07), ('find', 3.2), ('end', 4.83)]),
 ('Maela',   [('hunt', 0, 4.83), ('walk', 4.83, 5.0), ('wait', 5.0, 7)], [('level', 1.18), ('end', 4.83)]),
]
EARLY_ACCT = f"""
<span class="t-section">The hunt, hour by hour</span>
{ribbon(7, EARLY_LANES, [0,1,2,3,4,5,6,7])}
<div class="log">
  <span class="tm">0 h 00 m</span><p class="t-row">Your party left Havora for Meadowbrook Thicket on Steady.</p>
  <span class="tm">1 h 11 m</span><p class="t-row">Everyone had reached Level 10.</p>
  <span class="tm">3 h 12 m</span><p class="t-row">Tamsin found <span class="rare">Rare Leather Boots</span> with Ledge Footing.</p>
  <span class="tm">4 h 50 m</span><p class="t-row">Maela ran out of healing food. Your party rule says All come home, so everyone walked home.</p>
  <span class="tm">5 h 00 m</span><p class="t-row">Everyone has waited in town since then.</p>
</div>
<p class="t-meta">Climbed from Depth 1 to Depth 7 of 20. Fell back 4 times. Nobody died.</p>
<span class="t-section">The heroes</span>
{table([('knight','Brannoc','6 to 13','+297,100','38,600','9,800','+28,800','1 Scarce'),
        ('berserker','Aldric','6 to 13','+304,100','41,200','7,900','+33,300','2 Scarce'),
        ('ranger','Tamsin','6 to 13','+309,600','43,100','5,700','+37,400','<span class="rare">1 Rare</span>, 2 Scarce'),
        ('druid','Maela','6 to 12','+287,200','36,900','6,400','+30,500','1 Scarce')],
       'All heroes together kept <b class="num">130,000 gp</b>. Auto-pick spent the new talent points for Brannoc, Aldric and Tamsin. Maela has 6 points to spend.')}
"""
def early_side(proposal=False):
    plan = ('<p class="t-row">Runs each hero\'s loot plan first.</p>' if not proposal else
            '<p class="t-row">Dispatches loot first: sells 1,214 Wolf Pelt and Bones, deposits 38 Gray Dewclaw.</p>'
            '<p class="t-meta">If Storage is full, the hunt still starts and the rest stays in the bag.</p>')
    return f"""
<div class="blk"><span class="t-section">Best find</span>
  <div class="find">{socket(I+'leather_boots.png','r-rare')}<div class="tx"><span class="t-row"><b>Rare Leather Boots</b> for Tamsin</span>
  <span class="t-meta">Ledge Footing, rank 2. +2.5% damage while no party member is below 90% health.</span>
  <span class="t-meta">Against hers: the same armor, plus the Trait.</span></div></div>
  <button class="m-btn sm">Put them on Tamsin</button></div>
<div class="blk"><span class="t-section">Needs you</span>
  <div class="need"><span class="t-row">Maela ran out of food.</span><button class="m-btn sm">Cook in Work</button></div>
  <div class="need"><span class="t-row">4 heroes have no Blessing. It's free until Level 30.</span><button class="m-btn sm">Bless all</button></div>
  <div class="need"><span class="t-row">Your party is ready for Wickstead.</span><button class="m-btn sm">Go</button></div>
  <div class="need"><span class="t-row">Maela has 6 talent points.</span><button class="m-btn sm">Open Talents</button></div></div>
<div class="blk"><span class="t-section">{'Carry on' if not proposal else 'Dispatch loot and hunt again'}</span>
  <div class="carry">
  <p class="t-row">All four go back to Meadowbrook Thicket on Steady, as one party.</p>
  <p class="t-row">Maela takes 60 Cooked Trout from Storage. She's 50 short of what the last hunt used, and the store sells Salted Trout.</p>
  {plan}</div></div>
<div class="blk lines">
  <span class="t-label">Wear upgrades</span>{seg(['On','Off'],'On')}
  <span class="t-label">Keep going</span>{seg(['On','Off'],'Off')}
  <span class="t-label">Out of stamina or supplies</span>{seg(['Rest hunt on','All home'],'All home')}
</div>
<p class="t-row">Your heroes have stamina to hunt for <b class="num">7 h 20 m</b>.</p>"""

EARLY = dict(away='7 h', headline='Your party came home after 4 h 50 m. Maela ran out of healing food.',
             press='<button class="m-btn">Rest</button><button class="m-btn primary">Carry on</button>', acct=EARLY_ACCT, side=early_side(),
             foot='<span class="m-link t-row">Hunt summary</span><span class="m-key">L</span><span class="sp"></span><span class="t-meta">Closing this card marks every line as read.</span>')
PROPOSAL = dict(EARLY, press='<button class="m-btn">Rest</button><button class="m-btn primary">Dispatch loot and hunt again</button>', side=early_side(True),
  annot='<div class="annot" style="left:50%;transform:translateX(-50%);bottom:calc(8*var(--ap));max-width:calc(420*var(--ap))"><b>PROPOSAL, NOT LIVE.</b> One press runs Dispatch loot, then Carry on. Needs Tyler\'s gameplay approval (ledger M1). The live game draws Carry on here, and Carry on already runs each loot plan first.</div>')

# ------------------------------------------------------------------ advanced: 14 h 10 m, Levels, a death on Bold, Depth climbed
ADV_LANES = [
 ('Brannoc', [('hunt', 0, 11.87), ('walk', 11.87, 12.03), ('wait', 12.03, 14.17)], [('level', 5.35), ('end', 11.87)]),
 ('Aldric',  [('hunt', 0, 6.33), ('wait', 6.33, 14.17)], [('death', 6.33)]),
 ('Tamsin',  [('hunt', 0, 11.87), ('walk', 11.87, 12.03), ('wait', 12.03, 14.17)], [('level', 6.67), ('end', 11.87)]),
 ('Maela',   [('hunt', 0, 11.87), ('walk', 11.87, 12.03), ('wait', 12.03, 14.17)], [('level', 2.08), ('find', 9.08), ('level', 10.33), ('end', 11.87)]),
]
ADV_ACCT = f"""
<span class="t-section">The hunt, hour by hour</span>
{ribbon(14.17, ADV_LANES, [0,2,4,6,8,10,12,14])}
<div class="log">
  <span class="tm">0 h 00 m</span><p class="t-row">Your party left for the Muster Barrows on Bold.</p>
  <span class="tm">5 h 40 m</span><p class="t-row">The party had climbed from Depth 9 to Depth 14 of 20.</p>
  <span class="tm">6 h 20 m</span><p class="t-row"><span class="dead">Aldric died</span> to Captain Hask at Depth 14. He had no Blessing, lost 2,127,000 Level XP and dropped to Level 60.</p>
  <span class="tm"></span><p class="t-row">A death made this hunt safer. The rest hunted on at Steady and held Depth 11.</p>
  <span class="tm">9 h 05 m</span><p class="t-row">Maela found a <span class="rare">Rare Warlock Sash</span> with Long Rite.</p>
  <span class="tm">11 h 52 m</span><p class="t-row">Brannoc, Tamsin and Maela ran out of stamina and came home.</p>
</div>
<p class="t-meta">Tamsin set a new best here: 268,000 Level XP an hour.</p>
<span class="t-section">The heroes</span>
{table([('knight','Brannoc','60 to 61','+2,908,000','121,400','58,900','+62,500','3 Scarce'),
        ('berserker','Aldric','61 to <span class="dead">60</span>','−575,000','66,300','15,100','+51,200','1 Scarce'),
        ('ranger','Tamsin','61 to 62','+2,944,000','131,200','41,700','+89,500','4 Scarce'),
        ('druid','Maela','60 to 62','+2,861,000','109,800','27,300','+82,500','<span class="rare">1 Rare</span>, 3 Scarce')],
       'All heroes together kept <b class="num">285,700 gp</b>. Aldric\'s Level XP is after losing 2,127,000 to a death. Auto-pick spent the new talent points for everyone.')}
"""
ADV_SIDE = f"""
<div class="blk"><span class="t-section">Best find</span>
  <div class="find">{socket(I+'warlock_belt.png','r-rare')}<div class="tx"><span class="t-row"><b>Rare Warlock Sash</b> for Maela</span>
  <span class="t-meta">Long Rite, rank 3. +3.5% healing while the party is below 80% health.</span>
  <span class="t-meta">Against hers: the same armor, plus the Trait.</span></div></div>
  <button class="m-btn sm">Put it on Maela</button></div>
<div class="blk"><span class="t-section">Needs you</span>
  <div class="need"><span class="t-row">Aldric died and lost 2,127,000 Level XP.</span><button class="m-btn sm">Bless, 16,365 gp</button></div>
  <div class="need"><span class="t-row">Maela has better gear in the bag.</span><button class="m-btn sm">Choose</button></div></div>
<div class="blk"><span class="t-section">Carry on</span>
  <div class="carry">
  <p class="t-row">All four go back to the Muster Barrows on Bold, as one party.</p>
  <p class="t-row">Brannoc takes 300 Cooked Swordfish from Storage.</p>
  <p class="t-row">Aldric goes without a Blessing unless you buy one.</p>
  <p class="t-row">Runs each hero's loot plan first.</p></div></div>
<div class="blk lines">
  <span class="t-label">Wear upgrades</span>{seg(['On','Off'],'On')}
  <span class="t-label">Keep going</span>{seg(['On','Off'],'Off')}
  <span class="t-label">Out of stamina or supplies</span>{seg(['Rest hunt on','All home'],'Rest hunt on')}
</div>
<p class="t-row">Brannoc, Tamsin and Maela have stamina for <b class="num">2 h 18 m</b>. Aldric is fully rested.</p>"""
ADV = dict(away='14 h 10 m', headline='Aldric died on Bold. The rest hunted on until their stamina ran out.',
           press='<button class="m-btn">Rest</button><button class="m-btn primary">Carry on</button>', acct=ADV_ACCT, side=ADV_SIDE, foot=EARLY['foot'])

# ------------------------------------------------------------------ quiet: still hunting, nothing to tell
QUIET_ACCT = f"""
<span class="t-section">Still hunting the Muster Barrows</span>
{table([('knight','Brannoc','61','+492,000','20,800','10,100','+10,700','Nothing rare'),
        ('berserker','Aldric','61','+505,000','22,600','5,300','+17,300','Nothing rare'),
        ('ranger','Tamsin','62','+511,000','23,900','7,600','+16,300','Barrow Urn'),
        ('druid','Maela','62','+478,000','19,200','4,900','+14,300','Nothing rare')],
       'Holding Depth 10 of 20 on Steady. Fell back twice. Nobody died.')}
"""
QUIET_FIND = ('<div class="qfind"><div class="m-socket"><img src="img/r-return-cache-muster_barrows.png" alt=""></div>'
  '<span class="t-label">Best find</span><span class="t-row"><b>Barrow Urn</b></span><span class="t-meta">Tamsin</span>'
  '</div>')
QUIET = dict(small=True, extra=QUIET_FIND, away='2 h 05 m', headline='Nothing needs you yet. There\'s stamina for another 5 h 40 m of hunting.',
             press='<button class="m-btn primary">OK</button>', acct=QUIET_ACCT,
             foot='<span class="m-link t-row">Hunt summary</span><span class="m-key">L</span><span class="sp"></span><span class="t-meta">Your party keeps hunting while you\'re away.</span>')

STATES = {'early': (EARLY, '5,200', '7 h 20 m'), 'advanced': (ADV, '1,570,300', '2 h 18 m'), 'quiet': (QUIET, '1,343,200', '5 h 40 m'),
          'proposal': (PROPOSAL, '5,200', '7 h 20 m')}
for k, (st, purse, left) in STATES.items():
    body = '<div class="veil"></div>' + shell(active='none', place='Havora', sub='By the hearth' if k != 'quiet' else 'Party at the Muster Barrows', left=left, purse=purse, plate='rail', roster='early' if k in ('early', 'proposal') else 'advanced', view='maela') + window(st)
    open(OUT + f'R-return-{k}.html', 'w').write(page('Hearth Ironwork, refinement: Return (' + k + ')', 'r-return-bg', CSS, body))
print('ok')
