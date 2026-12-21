# R-party: the Party window (Y). The muster at the town gate: the order of march on the left, and each hero standing in an
# iron stall with their kit laid out in front of them, front of the march to the back. States: early, advanced, supply.
import sys; sys.path.insert(0, '/home/user/hearthrise/tools/ui-proto')
from r_pm_shell import page, shell, socket, seg, A
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/'
S = 'supplies/'; I = 'items/'; Hd = 'heads/'

CSS = r"""
.body{flex:1;min-height:0;display:grid;grid-template-columns:calc(206*var(--ap)) minmax(0,1fr);gap:calc(6*var(--ap))}
/* the order of march: engraved charcoal, no well, sections divided by cut rules */
.march{display:flex;flex-direction:column;gap:calc(4*var(--ap));min-height:0;padding-right:calc(2*var(--ap));justify-content:space-between}
.march .blk{display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.march .m-rule{margin:calc(1*var(--ap)) 0}
.ground{display:flex;gap:calc(4*var(--ap));align-items:center}
.ground .m-socket{width:calc(36*var(--ap));height:calc(36*var(--ap))}
.ground .gn{display:flex;flex-direction:column;gap:calc(1*var(--ap))}
.ground .t-title{font-size:var(--t-headline);letter-spacing:.03em}
.risk{display:grid;grid-template-columns:repeat(3,1fr);gap:calc(2*var(--ap))}
.risk .m-btn{flex-direction:column;gap:calc(1*var(--ap));padding:calc(2*var(--ap)) calc(2*var(--ap)) calc(3*var(--ap));white-space:normal}
.risk .m-btn small{font:500 var(--t-meta)/1.15 var(--sans);letter-spacing:0;color:var(--stone4);text-transform:none}
.risk .m-btn.is-down{border-image-source:url(img/m-btn-iron-down.png);transform:none;color:var(--bone1)}
.risk .m-btn.is-down::after{content:"";position:absolute;left:0;right:0;bottom:calc(-1*var(--ap));height:calc(2*var(--ap));background:var(--br2)}
.risk .m-btn.is-down small{color:var(--bone0)}
/* the Depth gauge: 20 cut notches, the held one marked by a brass pointer */
.gauge{position:relative;display:grid;grid-template-columns:repeat(20,1fr);gap:var(--ap);height:calc(10*var(--ap));border:calc(2*var(--ap)) solid transparent;border-image:url(img/m-bar-track.png) 3 fill / calc(2*var(--ap)) stretch;padding:var(--ap)}
.gauge i{background:var(--iron0);box-shadow:inset 0 var(--ap) 0 var(--iron1)}
.gauge i.h{background:var(--br2);box-shadow:inset 0 var(--ap) 0 var(--br3),inset 0 calc(-1*var(--ap)) 0 var(--br1)}
.gscale{display:flex;justify-content:space-between}
.depthline{display:flex;align-items:baseline;gap:calc(3*var(--ap))}
.lab2{display:flex;justify-content:space-between;align-items:baseline}
.rules .seg{display:flex}
.foot{display:flex;flex-wrap:wrap;gap:calc(3*var(--ap))}
/* the lockers */
.right{display:flex;flex-direction:column;min-height:0;gap:calc(2*var(--ap))}
.risk .m-btn{position:relative}
.order{display:flex;align-items:center;gap:calc(4*var(--ap));padding-right:calc(4*var(--ap))}
.order .line{flex:1;height:calc(2*var(--ap));background:url(img/m-rule.png) 0 0/calc(4*var(--ap)) calc(2*var(--ap)) repeat-x}
.order .arrow{width:0;height:0;border-top:calc(3*var(--ap)) solid transparent;border-bottom:calc(3*var(--ap)) solid transparent;border-right:calc(4*var(--ap)) solid var(--iron2)}
.lockers{flex:1;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:calc(4*var(--ap))}
.lk{display:flex;flex-direction:column;gap:calc(3*var(--ap));min-height:0;padding:calc(2*var(--ap)) calc(4*var(--ap)) calc(2*var(--ap))}
.lk.m-iron-well{border-width:calc(4*var(--ap))}
.lk.view{border-image-source:url(img/m-socket-selected.png)}
.top{display:flex;gap:calc(4*var(--ap));align-items:flex-end}
.fig{width:calc(34*var(--ap));height:calc(48*var(--ap));flex:none;background-repeat:no-repeat;background-size:calc(64*var(--ap)) calc(64*var(--ap));background-position:calc(-15*var(--ap)) calc(-13*var(--ap));
  box-shadow:inset 0 calc(-3*var(--ap)) 0 var(--raised),inset 0 calc(-4*var(--ap)) 0 var(--void)}
.idc{flex:1;min-width:0;display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.nm{display:flex;align-items:center;gap:calc(3*var(--ap))}
.nm .m-medallion{width:calc(18*var(--ap));height:calc(18*var(--ap));font-size:var(--t-row)}
.nm b{font:700 var(--t-headline)/1 var(--sans);color:var(--bone1)}
.nm .tag{margin-left:auto}
.role{display:flex;gap:calc(3*var(--ap));align-items:baseline}
.lk .m-bar{height:calc(4*var(--ap))}
.lk .m-bar.thin{height:calc(2*var(--ap))}
.lk .m-bar .t{font-size:var(--t-label)}
.kv{display:grid;grid-template-columns:auto 1fr;gap:calc(1*var(--ap)) calc(4*var(--ap));align-items:center}
.kv .t-label{white-space:nowrap}
.duo{display:flex;gap:calc(3*var(--ap));align-items:center;justify-content:space-between}
.sup{display:flex;flex-direction:column;gap:calc(1*var(--ap))}
.cell{display:flex;gap:calc(4*var(--ap));align-items:center}
.cell .tx{display:flex;flex-direction:column;min-width:0}
.cell .tx .t-row{white-space:nowrap}
.cell .tx .t-meta{line-height:1.25}
.cell.warn .m-socket{border-image-source:url(img/m-socket-selected.png)}
.cell.warn .t-warn{display:block;font-size:var(--t-meta);line-height:1.25}
.cell .m-socket.empty img{opacity:.35}
.status{display:flex;align-items:center;gap:calc(3*var(--ap));min-height:calc(15*var(--ap));padding-top:calc(2*var(--ap));box-shadow:inset 0 calc(1*var(--ap)) 0 var(--iron0);margin-top:auto;font:600 var(--t-row)/1.2 var(--sans)}
.status .ok{color:var(--leaf5);font-weight:700}
.status .m-btn{margin-left:auto}
.lead{font:700 var(--t-label)/1 var(--lab);letter-spacing:.01em;color:var(--br3)}
.friend{color:var(--frost1)}
.lk.fr .note{display:flex;flex-direction:column;gap:calc(3*var(--ap))}
.lk.fr .acts{display:flex;flex-wrap:wrap;gap:calc(3*var(--ap))}
.aside{display:flex;gap:calc(3*var(--ap));align-items:center}
.aside .face{width:calc(20*var(--ap));height:calc(20*var(--ap));background-repeat:no-repeat;background-size:calc(64*var(--ap)) calc(64*var(--ap));background-position:calc(-22*var(--ap)) calc(-14*var(--ap));box-shadow:inset 0 0 0 var(--ap) var(--iron0);flex:none}
"""

def fig(sprite):
    return f'<div class="fig" style="background-image:url(img/hero-{sprite}.png)"></div>'

def cell(c):
    cls = 'cell' + (' warn' if c.get('warn') else '')
    sock = socket(c['icon'], 'empty' if c.get('empty') else '')
    lines = f'<span class="t-row"><b class="num">{c["n"]}</b> {c["name"]}</span>'
    if c.get('then'): lines += f'<span class="t-meta">{c["then"]}</span>'
    if c.get('warn'): lines += f'<span class="t-warn">{c["warn"]}</span>'
    elif c.get('lasts'): lines += f'<span class="t-meta">{c["lasts"]}</span>'
    return f'<div class="{cls}">{sock}<div class="tx">{lines}</div></div>'

def locker(h):
    if h.get('friend'): return friend(h)
    lead = '<span class="lead tag">Leads</span>' if h.get('lead') else ''
    hp = h['hp']
    styles = ['Offensive', 'Balanced', 'Defensive']
    status = h.get('status') or '<span class="ok">Ready</span>'
    return f"""<section class="lk m-iron-well{' view' if h.get('view') else ''}">
  <div class="top">{fig(h['sprite'])}
    <div class="idc">
      <div class="nm"><span class="m-medallion">{h['level']}</span><b>{h['name']}</b>{lead}</div>
      <div class="role"><span class="t-label">{h['role']}</span><span class="t-meta">{h.get('tagline','')}</span></div>
      <div class="m-bar"><i class="hp" style="width:{h.get('hpPct',100)}%"></i><span class="t">{hp}</span></div>
      <div class="m-bar thin"><i class="mp" style="width:{h.get('mpPct',100)}%"></i></div>
    </div>
  </div>
  <div class="kv">
    <span class="t-label">Setup</span><span class="sel">{h['setup']}</span>
    <span class="t-label">Style</span>{seg(styles, h['style'], 'wide')}
    <span class="t-label">Target</span><span class="sel">{h['target']}</span>
    <span class="t-label">Chase</span><span class="duo">{seg(['On', 'Off'], 'On' if h['chase'] else 'Off')}<span class="step"><i>−</i><b>{h['dist']}</b><i>+</i></span></span>
    <span class="t-label">If out</span>{seg(['Buy more', 'Come home'], h.get('empty','Buy more'), 'wide')}
  </div>
  <div class="t-meta">{h['setupline']}</div>
  <div class="sup">
    {''.join(cell(c) for c in h['sup'])}
  </div>
  <div class="status">{status}</div>
</section>"""

def friend(h):
    return f"""<section class="lk fr m-iron-well">
  <div class="top">{fig(h['sprite'])}
    <div class="idc">
      <div class="nm"><span class="m-medallion">{h['level']}</span><b>{h['name']}</b><span class="lead tag friend">Friend</span></div>
      <div class="role"><span class="t-label">{h['role']}</span><span class="t-meta">Online</span></div>
      <div class="m-bar"><i class="hp" style="width:100%"></i><span class="t">{h['hp']}</span></div>
      <div class="m-bar thin"><i class="mp" style="width:100%"></i></div>
    </div>
  </div>
  <div class="note">
    <p class="t-body">{h['name']}'s player sets this hero's setup, fighting style and supplies.</p>
    <p class="t-row">{h['risk']}</p>
    <p class="t-meta">{h['blessing']}</p>
  </div>
  <div class="note">
    <span class="t-label">Seen by the party</span>
    <div class="kv"><span class="t-label">Damage</span><span class="t-row num">{h['dps']}</span><span class="t-label">Joined</span><span class="t-row">{h['joined']}</span></div>
  </div>
  <div class="acts"><button class="m-btn sm">Inspect</button><button class="m-btn sm">Hand the lead</button><button class="m-btn sm">Remove</button></div>
  <div class="status"><span class="ok">Ready</span><span class="t-meta">Their supplies are their own.</span></div>
</section>"""

def march(m):
    risks = [('Careful', "Can't die,", 'shallow'), ('Steady', "Can't die,", 'deeper'), ('Bold', 'Can die,', 'deepest')]
    rk = ''.join(f'<button class="m-btn{" is-down" if r == m["risk"] else ""}">{r}<small>{a} {b}</small></button>' for r, a, b in risks)
    gauge = ''.join(f'<i class="{"h" if i < m["depth"] else ""}"></i>' for i in range(20))
    return f"""<aside class="march">
  <div class="blk">
    <span class="t-section">Next hunt</span>
    <div class="ground">{socket(Hd + m['head'] + '.png')}
      <div class="gn"><span class="t-title">{m['ground']}</span><span class="t-meta">{m['band']}</span><span class="t-row"><span class="m-link">Change in Hunts</span> <span class="m-key">H</span></span></div></div>
    <p class="t-meta">{m['est']}</p>
  </div>
  <div class="blk">
    <div class="lab2"><span class="t-section">Risk</span><span class="t-meta">{m['riskwho']}</span></div>
    <div class="risk">{rk}</div>
    <p class="t-meta">{m['riskline']}</p>
  </div>
  <div class="blk">
    <div class="lab2"><span class="t-section">Depth</span><span class="m-link t-meta">How Depth works</span></div>
    <div class="depthline"><span class="t-row">Last held</span><span class="t-num-big">Depth {m['depth']}</span><span class="t-meta">of 20</span></div>
    <div class="gauge">{gauge}</div>
    <div class="gscale t-label"><span>1</span><span>5</span><span>10</span><span>15</span><span>20</span></div>
    <p class="t-meta">The party goes deeper by itself while fights go well, and backs off when one gets too close.</p>
  </div>
  <div class="blk rules">
    <span class="t-section">Party rules</span>
    <span class="t-label">Out of stamina or supplies</span>{seg(['The rest hunt on', 'All come home'], m['rule'], 'wide')}
    <span class="t-label">Who holds the pack</span>{seg(['Take turns', 'One tank holds'], m['hold'], 'wide')}
    <p class="t-meta">{m['holdline']}</p>
    <p class="t-row">{m['leadline']} <span class="m-link">Let the front lead</span></p>
  </div>
  <div class="blk">
    {m.get('aside','')}
    <div class="foot"><button class="m-btn sm">Invite a player</button><button class="m-btn sm">Leave party</button><button class="m-btn sm">Disband</button></div>
    <p class="t-meta">Each hero pays for their own supplies.</p>
  </div>
</aside>"""

def window(st):
    tabs = f'<div class="r-tabs"><span class="on">Your party</span><span>Invites{st.get("invites","")}</span></div>'
    return f"""<section class="win m-window m-steel-frame">
  <div class="r-head"><h2 class="t-title">Party</h2><span class="r-key">Y</span>{tabs}<div class="r-chips"><span class="r-help">?</span><span class="r-esc">Esc</span></div></div>
  <div class="m-rule"></div>
  <div class="r-line"><p class="t-headline">{st['headline']}</p><button class="m-btn">Hunt prep <span class="m-key">P</span></button><button class="m-btn primary">Enter with party</button></div>
  <div class="body">
    {march(st['march'])}
    <div class="right">
      <div class="order"><span class="t-label">Front of the march</span><i class="arrow"></i><span class="line"></span><span class="t-label">Back</span></div>
      <div class="lockers">{''.join(locker(h) for h in st['heroes'])}</div>
    </div>
  </div>
</section>"""

# ------------------------------------------------------------------ content
def early_heroes():
    return [
     dict(name='Brannoc', sprite='knight', level=6, role='Melee (shield)', tagline='Holds the pack', hp='236 / 236', lead=True,
          setup='Thicket shield', style='Balanced', target='Nearest', chase=True, dist='1 tile',
          setupline='Keeps 1,000 gp.',
          sup=[dict(icon=I+'cooked_trout.png', n=40, name='Cooked Trout', then='then Salted Trout, 8 gp each', lasts='lasts about 3 h'),
               dict(icon=I+'turnip_juice.png', n=30, name='Turnip Juice', then='then Thin Turnip Juice, 6 gp', lasts='lasts about 4 h'),
               dict(icon=I+'chalked_fire_rune.png', n=120, name='Chalked Fire Rune', then='for Flame Strike', lasts='lasts about 2 h 40 m')]),
     dict(name='Aldric', sprite='berserker', level=6, role='Melee', tagline='Two hatchets', hp='214 / 214',
          setup='Thicket axes', style='Offensive', target='Follow the leader', chase=True, dist='1 tile',
          setupline='Keeps 1,000 gp.',
          sup=[dict(icon=I+'cooked_trout.png', n=36, name='Cooked Trout', then='then Salted Trout, 8 gp each', lasts='lasts about 2 h 50 m'),
               dict(icon=I+'turnip_juice.png', n=24, name='Turnip Juice', then='then Thin Turnip Juice, 6 gp', lasts='lasts about 3 h 30 m'),
               dict(icon=I+'chalked_rupture_rune.png', n=150, name='Chalked Rupture Rune', then='for Rend', lasts='lasts about 3 h')]),
     dict(name='Tamsin', sprite='ranger', level=6, role='Ranger', tagline='Shortbow', hp='196 / 196',
          setup='Thicket bow', style='Balanced', target='Follow the leader', chase=True, dist='3 tiles',
          setupline='Keeps 1,000 gp.',
          sup=[dict(icon=I+'cooked_trout.png', n=28, name='Cooked Trout', then='then Salted Trout, 8 gp each', lasts='lasts about 2 h 40 m'),
               dict(icon=I+'turnip_juice.png', n=20, name='Turnip Juice', then='then Thin Turnip Juice, 6 gp', lasts='lasts about 3 h'),
               dict(icon=I+'bronze_arrows.png', n='', name='Bronze Arrows', then='never run out', lasts='free with every bow'),
               dict(icon=I+'chalked_fire_rune.png', n=90, name='Chalked Fire Rune', then='for Flame Volley', lasts='lasts about 2 h 20 m')]),
     dict(name='Maela', sprite='druid', level=6, role='Healer', tagline='Apprentice Staff', hp='188 / 188', view=True,
          setup='Thicket healer', style='Balanced', target='Follow the leader', chase=True, dist='5 tiles',
          setupline='Keeps 1,000 gp.',
          sup=[dict(icon=I+'cooked_trout.png', n=22, name='Cooked Trout', then='then Salted Trout, 8 gp each', lasts='lasts about 2 h 30 m'),
               dict(icon=I+'turnip_juice.png', n=60, name='Turnip Juice', then='then Thin Turnip Juice, 6 gp', lasts='lasts about 2 h 10 m'),
               dict(icon=I+'chalked_water_rune.png', n=200, name='Chalked Water Rune', then='for Greater Mend', lasts='lasts about 2 h 50 m')]),
    ]

EARLY = dict(
  headline='Your party is ready for Meadowbrook Thicket.',
  march=dict(ground='Meadowbrook Thicket', head='gray_wolf', band='Levels 5–15. Your party is Level 6.',
             est='On Steady, about 110,000 Level XP and 10,000 gp an hour each, before supplies.',
             risk='Steady', riskwho='Brannoc picks', riskline='Changes apply from the next hunt.', depth=4,
             rule='All come home', hold='One tank holds', holdline='Brannoc holds every lap.',
             leadline='Brannoc leads. The leader walks in front and picks the hunt.'),
  heroes=early_heroes())

def supply_heroes():
    hs = early_heroes()
    b, a, t, m = hs
    b['sup'][0] = dict(icon=S+'salted_shrimp.png', n=40, name='Salted Shrimp', warn='Heals only 72 of 236 HP. Use Salted Trout.')
    b['status'] = '<span class="t-warn">Weak food</span><button class="m-btn sm">Open Hunt prep</button>'
    a['sup'][2] = dict(icon=I+'chalked_rupture_rune.png', n=12, name='Chalked Rupture Rune', then='for Rend', warn='Lasts about 9 m, then Aldric comes home.')
    a['empty'] = 'Come home'
    a['status'] = '<span class="t-warn">Runes for 9 m</span><button class="m-btn sm">Withdraw 180</button>'
    m['sup'][1] = dict(icon=I+'turnip_juice.png', n=0, name='Turnip Juice', empty=True, then='140 in Storage', warn='Store juice from the start, 6 gp each.')
    m['status'] = '<span class="t-warn">No own drink</span><button class="m-btn sm">Withdraw 140</button>'
    return hs

SUPPLY = dict(EARLY)
SUPPLY.update(headline='Aldric has runes for about 9 minutes. Then the whole party comes home.', heroes=supply_heroes())

ADV = dict(
  headline='Your party is ready for the Muster Barrows on Bold.',
  invites='<span class="cnt">1</span>',
  march=dict(ground='The Muster Barrows', head='barrow_pikeman', band='Levels 55–75. Your party is Level 60 to 62.',
             est='On Bold, about 230,000 Level XP and 16,000 gp an hour each, before supplies.',
             risk='Bold', riskwho='Brannoc picks', riskline='A death costs 6% of a hero\'s Level XP, half with a Blessing.', depth=11,
             rule='The rest hunt on', hold='One tank holds', holdline='Brannoc holds every lap. A tank under 25% health is skipped.',
             leadline='Brannoc leads. The leader walks in front and picks the hunt.',
             aside='<div class="aside"><span class="face" style="background-image:url(img/hero-berserker.png)"></span><span class="t-meta">Aldric stepped out to make room for Hale.</span></div>'),
  heroes=[
     dict(name='Brannoc', sprite='knight', level=61, role='Melee (shield)', tagline='Holds the pack', hp='812 / 812', lead=True,
          setup='Barrows shield', style='Defensive', target='Nearest', chase=True, dist='1 tile',
          setupline='Keeps 20,000 gp. Blessed.',
          sup=[dict(icon=I+'cooked_swordfish.png', n=260, name='Cooked Swordfish', then='then Salted Swordfish, 20 gp', lasts='lasts about 5 h'),
               dict(icon=I+'pumpkin_cider.png', n=180, name='Pumpkin Cider', then='then Thin Pumpkin Cider, 45 gp', lasts='lasts about 6 h'),
               dict(icon=I+'carved_ice_rune.png', n=640, name='Carved Ice Rune', then='for Frost Slam', lasts='lasts about 7 h'),
               dict(icon=I+'carved_earth_rune.png', n=300, name='Carved Earth Rune', then='for Shelter', lasts='lasts about 9 h')]),
     dict(friend=True, name='Hale', sprite='sweeps_coat', level=62, role='Mage', hp='701 / 701', dps='1,240 a second', joined='Today at 18:05',
          risk='You picked Bold, so Hale can die here.', blessing='Hale has no Blessing.'),
     dict(name='Tamsin', sprite='ranger', level=61, role='Ranger', tagline='Maple Bow', hp='705 / 705',
          setup='Barrows bow', style='Offensive', target='Lowest HP', chase=False, dist='5 tiles',
          setupline='Keeps 20,000 gp. No Blessing.',
          sup=[dict(icon=I+'cooked_swordfish.png', n=180, name='Cooked Swordfish', then='then Salted Swordfish, 20 gp', lasts='lasts about 4 h'),
               dict(icon=I+'pumpkin_cider.png', n=150, name='Pumpkin Cider', then='then Thin Pumpkin Cider, 45 gp', lasts='lasts about 5 h'),
               dict(icon=I+'mithril_arrows.png', n='3,800', name='Mithril Arrows', then='then the store, 2 gp for 2', lasts='lasts about 1 h 20 m'),
               dict(icon=I+'carved_fire_rune.png', n=500, name='Carved Fire Rune', then='for Flame Volley', lasts='lasts about 6 h')],
          status='<span class="t-warn">Can die, no Blessing</span><button class="m-btn sm">Bless 16,365 gp</button>'),
     dict(name='Maela', sprite='druid', level=60, role='Healer', tagline='Maple Staff', hp='690 / 690', view=True,
          setup='Barrows healer', style='Balanced', target='Follow the leader', chase=True, dist='5 tiles',
          setupline='Keeps 20,000 gp. Blessed.',
          sup=[dict(icon=I+'cooked_swordfish.png', n=200, name='Cooked Swordfish', then='then Salted Swordfish, 20 gp', lasts='lasts about 6 h'),
               dict(icon=I+'goldenroot_tea.png', n=400, name='Goldenroot Tea', then='then Thin Goldenroot Tea, 78 gp', lasts='lasts about 3 h 40 m'),
               dict(icon=I+'carved_water_rune.png', n=900, name='Carved Water Rune', then='for Greater Mend and Spring Tide', lasts='lasts about 5 h'),
               dict(icon=I+'carved_earth_rune.png', n=300, name='Carved Earth Rune', then='for Protective Ward', lasts='lasts about 8 h')]),
  ])

STATES = {'early': EARLY, 'advanced': ADV, 'supply': SUPPLY}
for k, st in STATES.items():
    body = shell(active='social', place='Havora', sub='At the gate', left='10 h' if k != 'advanced' else '11 h 40 m', purse='5,200' if k != 'advanced' else '1,284,600', plate='none') + window(st)
    open(OUT + f'R-party-{k}.html', 'w').write(page('Hearth Ironwork, refinement: Party (' + k + ')', 'r-party-bg', CSS, body))
print('ok')
