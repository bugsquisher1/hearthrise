# R-party: the Party window (Y). The party mustered at the town gate in marching order. The four heroes stand on a strip of the
# gate itself, front of the march on the left, and under each one is their stall: who they are, the kit they carry and how long it
# lasts, and their orders in one plain line. The orders are edited on ONE shared bench under the stalls (the selected hero's
# Setup, Style, Target, First target, Chase, Distance, If out and Keeps), opened by that hero's Orders button, so the window reads
# as a roster, not a form. The order of march (next hunt, Risk, Depth, party rules) stands on the left. States: early, advanced,
# supply. Art: img/r-party-gate.png from r_party_art.py.
import sys; sys.path.insert(0, '/home/user/hearthrise/tools/ui-proto')
from r_pm_shell import page, shell, socket, seg, A
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/'
S = 'supplies/'; I = 'items/'; Hd = 'heads/'

CSS = r"""
.body{flex:1;min-height:0;display:grid;grid-template-columns:calc(200*var(--ap)) minmax(0,1fr);gap:calc(8*var(--ap))}
/* the order of march: engraved charcoal, no well, sections divided by cut rules */
.march{display:flex;flex-direction:column;gap:calc(4*var(--ap));min-height:0;padding-right:calc(2*var(--ap));justify-content:space-between}
.march .blk{display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.ground{display:flex;gap:calc(4*var(--ap));align-items:center}
.ground .gn{display:flex;flex-direction:column;gap:calc(1*var(--ap))}
.ground .t-title{font-size:var(--t-headline);letter-spacing:.03em}
.risk{display:grid;grid-template-columns:repeat(3,1fr);gap:calc(2*var(--ap))}
.risk .m-btn{position:relative;flex-direction:column;gap:calc(1*var(--ap));padding:calc(2*var(--ap)) calc(2*var(--ap)) calc(3*var(--ap));white-space:normal}
.risk .m-btn small{font:500 var(--t-meta)/1.15 var(--sans);letter-spacing:0;color:var(--stone4);text-transform:none}
.risk .m-btn.is-down{border-image-source:url(img/m-btn-iron-down.png);transform:none;color:var(--bone1)}
.risk .m-btn.is-down::after{content:"";position:absolute;left:0;right:0;bottom:calc(-1*var(--ap));height:calc(2*var(--ap));background:var(--br2)}
.risk .m-btn.is-down small{color:var(--bone0)}
/* the Depth gauge: 20 cut notches, the held ones filled in brass */
.gauge{position:relative;display:grid;grid-template-columns:repeat(20,1fr);gap:var(--ap);height:calc(10*var(--ap));border:calc(2*var(--ap)) solid transparent;border-image:url(img/m-bar-track.png) 3 fill / calc(2*var(--ap)) stretch;padding:var(--ap)}
.gauge i{background:var(--iron0);box-shadow:inset 0 var(--ap) 0 var(--iron1)}
.gauge i.h{background:var(--br2);box-shadow:inset 0 var(--ap) 0 var(--br3),inset 0 calc(-1*var(--ap)) 0 var(--br1)}
.gscale{display:flex;justify-content:space-between}
.depthline{display:flex;align-items:baseline;gap:calc(3*var(--ap))}
.lab2{display:flex;justify-content:space-between;align-items:baseline}
.foot{display:flex;flex-wrap:wrap;gap:calc(3*var(--ap))}
.aside{display:flex;gap:calc(3*var(--ap));align-items:center}
.aside .face{width:calc(20*var(--ap));height:calc(20*var(--ap));background-repeat:no-repeat;background-size:calc(64*var(--ap)) calc(64*var(--ap));background-position:calc(-22*var(--ap)) calc(-20*var(--ap));box-shadow:inset 0 0 0 var(--ap) var(--iron0);flex:none;background-color:var(--void)}

/* ---- the muster: the gate strip, the stalls, the orders bench */
.right{display:flex;flex-direction:column;min-height:0;gap:0}
/* the gate strip: the town gate at world scale (1 art px a world px), the heroes standing in front of it in marching order */
.gate{position:relative;height:calc(52*var(--ap));flex:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:calc(4*var(--ap));
  background:var(--void) url(img/r-party-gate.png) 50% 100%/calc(720*var(--ap)) calc(71*var(--ap)) no-repeat;image-rendering:pixelated;
  box-shadow:inset 0 0 0 calc(2*var(--ap)) var(--void),inset 0 0 0 calc(3*var(--ap)) var(--iron1)}
.gate .spot{position:relative;display:flex;justify-content:center;align-items:flex-end}
.gate .sprite{width:calc(64*var(--ap));height:calc(64*var(--ap));margin-bottom:calc(-2*var(--ap));background-repeat:no-repeat;background-size:100% 100%;image-rendering:pixelated}
/* each spot's own floor shadow, a flat ellipse of soot under the feet */
.gate .spot::before{content:"";position:absolute;bottom:calc(3*var(--ap));left:50%;width:calc(22*var(--ap));height:calc(5*var(--ap));margin-left:calc(-11*var(--ap));background:var(--void);opacity:.45;border-radius:50%}
.gate .pen{position:absolute;top:calc(4*var(--ap));left:calc(4*var(--ap));display:flex;align-items:center;gap:calc(2*var(--ap));padding:calc(1*var(--ap)) calc(4*var(--ap)) calc(2*var(--ap));
  background:var(--iron0);box-shadow:inset 0 0 0 var(--ap) var(--void),inset 0 0 0 calc(2*var(--ap)) var(--iron2);font:700 var(--t-label)/1 var(--lab);color:var(--bone0);white-space:nowrap}
.gate .pen.lead{box-shadow:inset 0 0 0 var(--ap) var(--void),inset 0 0 0 calc(2*var(--ap)) var(--br1);color:var(--br3)}
.gate .pen.fr{color:var(--frost1)}
.gate .pen b{font:700 var(--t-label)/1 var(--sans);color:var(--stone4)}
.gate .front{position:absolute;right:calc(5*var(--ap));top:calc(5*var(--ap));font:700 var(--t-label)/1 var(--lab);color:var(--bone0);background:var(--iron0);
  padding:calc(1*var(--ap)) calc(4*var(--ap)) calc(2*var(--ap));box-shadow:inset 0 0 0 var(--ap) var(--void)}
.march-arrow{position:absolute;left:calc(-4*var(--ap));top:50%;margin-top:calc(-5*var(--ap));width:0;height:0;border-top:calc(5*var(--ap)) solid transparent;border-bottom:calc(5*var(--ap)) solid transparent;border-right:calc(5*var(--ap)) solid var(--br2)}

.lockers{flex:1;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:calc(4*var(--ap));margin-top:calc(3*var(--ap))}
.lk{display:flex;flex-direction:column;gap:calc(3*var(--ap));min-height:0;padding:calc(2*var(--ap)) calc(3*var(--ap)) calc(2*var(--ap));position:relative}
.lk.view{border-image-source:url(img/m-socket-selected.png)}
.idc{display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.nm{display:flex;align-items:center;gap:calc(3*var(--ap))}
.nm .m-medallion{width:calc(18*var(--ap));height:calc(18*var(--ap));font-size:var(--t-row)}
.nm b{font:700 var(--t-headline)/1 var(--sans);color:var(--bone1)}
.nm .rd{margin-left:auto;font:700 var(--t-label)/1 var(--lab);color:var(--leaf5);white-space:nowrap}
.nm .rd.warn{color:var(--torch0)}
.role{font:500 var(--t-meta)/1.25 var(--sans);color:var(--stone4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.role b{font:700 var(--t-label)/1 var(--lab);color:var(--bone0);margin-right:calc(2*var(--ap))}
.lk .m-bar{height:calc(4*var(--ap))}
.lk .m-bar.thin{height:calc(2*var(--ap))}
.lk .m-bar .t{font-size:var(--t-label)}
/* the kit: what the hero carries, in sockets, each with how long it lasts */
.kit{display:flex;flex-direction:column;gap:calc(1*var(--ap))}
.cell{display:flex;gap:calc(4*var(--ap));align-items:center}
.cell .tx{display:flex;flex-direction:column;min-width:0}
.cell .tx .t-row{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cell .tx .t-meta{line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cell.warn .m-socket{border-image-source:url(img/m-socket-selected.png)}
.cell.warn .t-warn{display:block;font-size:var(--t-meta);line-height:1.25}
.cell .m-socket.empty img{opacity:.35}
/* the orders: one plain line and the Orders press that opens the bench */
.ord{margin-top:auto;display:flex;flex-direction:column;gap:calc(2*var(--ap));padding-top:calc(3*var(--ap));box-shadow:inset 0 var(--ap) 0 var(--void),inset 0 calc(2*var(--ap)) 0 var(--iron0)}
.ord .oh{display:flex;align-items:center;gap:calc(3*var(--ap))}
.ord .oh .t-label{white-space:nowrap}
.ord .oh .st{font:700 var(--t-row)/1.2 var(--sans);color:var(--bone1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.ord .oh .m-btn{margin-left:auto;flex:none}
.ord .ol{font:500 var(--t-meta)/1.3 var(--sans);color:var(--stone4)}
.ord .ol b{color:var(--bone0);font-weight:700}
.m-btn.fold::after{content:"";width:0;height:0;border-left:calc(3*var(--ap)) solid transparent;border-right:calc(3*var(--ap)) solid transparent;border-top:calc(3*var(--ap)) solid var(--stone4)}
.m-btn.fold.is-down{transform:none;color:var(--bone1)}
.m-btn.fold.is-down::after{border-top:0;border-bottom:calc(3*var(--ap)) solid var(--br3)}
.fix{display:flex;align-items:center;gap:calc(3*var(--ap));font:700 var(--t-row)/1.2 var(--sans)}
.fix .m-btn{margin-left:auto}
/* a friend's stall */
.lk.fr .note{display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.lk.fr .acts{display:flex;flex-wrap:wrap;gap:calc(3*var(--ap));margin-top:auto}
.kv{display:grid;grid-template-columns:auto 1fr;gap:calc(1*var(--ap)) calc(4*var(--ap));align-items:baseline}
/* the orders bench: one shared editing strip for the hero whose Orders are open. A notch points up at that hero's stall. */
.bench{position:relative;flex:none;margin-top:calc(6*var(--ap));display:grid;grid-template-columns:calc(76*var(--ap)) minmax(0,1fr);gap:calc(5*var(--ap));align-items:center;
  padding:calc(3*var(--ap)) calc(5*var(--ap)) calc(4*var(--ap))}
.bench::before{content:"";position:absolute;top:calc(-8*var(--ap));left:var(--notch);width:0;height:0;margin-left:calc(-6*var(--ap));
  border-left:calc(6*var(--ap)) solid transparent;border-right:calc(6*var(--ap)) solid transparent;border-bottom:calc(6*var(--ap)) solid var(--br2)}
.bench .bt{display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.bench .bt .t-section{white-space:nowrap}
.bench .bt .t-meta{line-height:1.3}
.bench .ctl{display:grid;grid-template-columns:auto minmax(0,1fr) auto minmax(0,1.6fr) auto minmax(0,1fr) auto minmax(0,1fr);gap:calc(3*var(--ap)) calc(4*var(--ap));align-items:center}
.bench .ctl>.t-label{white-space:nowrap;text-align:right}
.bench .duo{display:flex;gap:calc(3*var(--ap));align-items:center}
.bench .gp{display:flex;align-items:center;gap:calc(2*var(--ap))}
.bench .gp .t-meta{white-space:nowrap}
@media (min-width:2400px){.lockers.tight .lk.full .ol{display:none}.gate{height:calc(44*var(--ap))}.kit{gap:0}.idc{gap:calc(1*var(--ap))}.lk{gap:calc(2*var(--ap))}.ord{padding-top:calc(2*var(--ap))}.bench{grid-template-columns:calc(64*var(--ap)) minmax(0,1fr)}}
"""

def sprite(name):
    return f'<div class="sprite" style="background-image:url(img/hero-{name}.png)"></div>'

def cell(c):
    cls = 'cell' + (' warn' if c.get('warn') else '')
    sock = socket(c['icon'], 'empty' if c.get('empty') else '')
    lines = f'<span class="t-row"><b class="num">{c["n"]}</b> {c["name"]}</span>'
    if c.get('then'): lines += f'<span class="t-meta">{c["then"]}</span>'
    if c.get('warn'): lines += f'<span class="t-warn">{c["warn"]}</span>'
    elif c.get('lasts'): lines += f'<span class="t-meta">{c["lasts"]}</span>'
    return f'<div class="{cls}">{sock}<div class="tx">{lines}</div></div>'

TGT = {'Nearest': 'goes for the nearest', 'Lowest HP': 'goes for the lowest HP', 'Follow the leader': 'follows the leader',
       'Highest HP %': 'goes for the highest HP %', 'Strongest': 'goes for the strongest'}

def orders_line(h):
    chase = f'chases up to {h["dist"]}' if h['chase'] else f'holds at {h["dist"]}'
    first = f', <b>{h["first"]}</b> first' if h.get('first') and h['first'] != 'None' else ''
    out = 'buys more when out' if h.get('empty', 'Buy more') == 'Buy more' else 'comes home when out'
    return f'<b>{h["style"]}</b>, {TGT[h["target"]]}{first}, {chase}, {out}.'

def locker(h, open_id):
    if h.get('friend'): return friend(h)
    hp = h['hp']
    rd = h.get('ready') or '<span class="rd">Ready</span>'
    is_open = h['name'] == open_id
    fix = f'<div class="fix">{h["fix"]}</div>' if h.get('fix') else ''
    return f"""<section class="lk m-iron-well{' view' if h.get('view') else ''}{' full' if len(h['sup']) >= 4 else ''}">
  <div class="idc">
    <div class="nm"><span class="m-medallion">{h['level']}</span><b>{h['name']}</b>{rd}</div>
    <div class="role"><b>{h['role']}</b>{h.get('tagline','')}</div>
    <div class="m-bar"><i class="hp" style="width:{h.get('hpPct',100)}%"></i><span class="t">{hp}</span></div>
    <div class="m-bar thin"><i class="mp" style="width:{h.get('mpPct',100)}%"></i></div>
  </div>
  <div class="kit">{''.join(cell(c) for c in h['sup'])}</div>
  {fix}
  <div class="ord">
    <div class="oh"><span class="t-label">Setup</span><span class="st">{h['setup']}</span><button class="m-btn sm fold{' is-down' if is_open else ''}">Orders</button></div>
    <p class="ol">{orders_line(h)}{'' if h.get('fix') else ' Keeps ' + h['keeps'] + ' gp.'}</p>
  </div>
</section>"""

def friend(h):
    return f"""<section class="lk fr m-iron-well">
  <div class="idc">
    <div class="nm"><span class="m-medallion">{h['level']}</span><b>{h['name']}</b><span class="rd">Ready</span></div>
    <div class="role"><b>{h['role']}</b>Online now</div>
    <div class="m-bar"><i class="hp" style="width:100%"></i><span class="t">{h['hp']}</span></div>
    <div class="m-bar thin"><i class="mp" style="width:100%"></i></div>
  </div>
  <div class="note">
    <p class="t-body">{h['name']}'s player sets this hero's setup, style and supplies.</p>
    <p class="t-row t-warn">{h['risk']}</p>
    <p class="t-meta">{h['blessing']}</p>
  </div>
  <div class="note">
    <span class="t-section">Seen by the party</span>
    <div class="kv"><span class="t-label">Damage</span><span class="t-row num">{h['dps']}</span><span class="t-label">Joined</span><span class="t-row">{h['joined']}</span><span class="t-label">Supplies</span><span class="t-row">Their own</span></div>
  </div>
  <div class="acts"><button class="m-btn sm">Inspect</button><button class="m-btn sm">Hand the lead</button><button class="m-btn sm">Remove</button></div>
</section>"""

def bench(h, idx):
    return f"""<section class="bench m-iron-well" style="--notch:calc({idx * 25 + 12.5}% )">
  <div class="bt"><span class="t-section">{h['name']}'s orders</span><span class="t-row"><span class="m-link">Hunt prep</span> <span class="m-key">P</span></span></div>
  <div class="ctl">
    <span class="t-label">Setup</span><span class="sel">{h['setup']}</span>
    <span class="t-label">Style</span>{seg(['Offensive', 'Balanced', 'Defensive'], h['style'], 'wide')}
    <span class="t-label">Target</span><span class="sel">{h['target']}</span>
    <span class="t-label">First target</span><span class="sel">{h.get('first', 'None')}</span>
    <span class="t-label">If out</span>{seg(['Buy more', 'Come home'], h.get('empty', 'Buy more'), 'wide')}
    <span class="t-label">Chase</span><span class="duo">{seg(['On', 'Off'], 'On' if h['chase'] else 'Off')}<span class="t-label">Distance</span><span class="step"><i>−</i><b>{h['dist']}</b><i>+</i></span></span>
    <span class="t-label">Keeps</span><span class="gp"><span class="step"><b>{h['keeps']}</b></span><span class="t-meta">gp in the bag</span></span>
    <span></span><span class="t-meta">Saved in this setup. The bar and gear are in Hunt prep.</span>
  </div>
</section>"""

def gate(heroes):
    pos = ['Front', '2nd', '3rd', 'Back']
    spots = []
    for i, h in enumerate(heroes):
        if h.get('lead'): pen = f'<span class="pen lead">{pos[i]}, leads</span>'
        elif h.get('friend'): pen = f'<span class="pen fr">{pos[i]}, friend</span>'
        else: pen = f'<span class="pen">{pos[i]}</span>'
        spots.append(f'<div class="spot">{pen}{sprite(h["sprite"])}</div>')
    return f'<div class="gate">{"".join(spots)}</div>'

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
    hs = st['heroes']
    op = st.get('open')
    bn = ''
    if op:
        idx = next(i for i, h in enumerate(hs) if h['name'] == op)
        bn = bench(hs[idx], idx)
    return f"""<section class="win m-window m-steel-frame">
  <div class="r-head"><h2 class="t-title">Party</h2><span class="r-key">Y</span>{tabs}<div class="r-chips"><span class="r-help">?</span><span class="r-esc">Esc</span></div></div>
  <div class="m-rule"></div>
  <div class="r-line"><p class="t-headline">{st['headline']}</p><button class="m-btn">Hunt prep <span class="m-key">P</span></button><button class="m-btn primary">Enter with party</button></div>
  <div class="body">
    {march(st['march'])}
    <div class="right">
      {gate(hs)}
      <div class="lockers{' tight' if op else ''}">{''.join(locker(h, op) for h in hs)}</div>
      {bn}
    </div>
  </div>
</section>"""

# ------------------------------------------------------------------ content
def early_heroes():
    return [
     dict(name='Brannoc', sprite='knight', level=6, role='Tank', tagline='Bronze Sword and Shield', hp='236 / 236', lead=True,
          setup='Thicket shield', style='Balanced', target='Nearest', first='Gray Wolf', chase=True, dist='1 tile', keeps='1,000',
          sup=[dict(icon=I+'cooked_trout.png', n=40, name='Cooked Trout', then='then Salted Trout, 8 gp each', lasts='lasts about 3 h'),
               dict(icon=I+'turnip_juice.png', n=30, name='Turnip Juice', then='then Thin Turnip Juice, 6 gp', lasts='lasts about 4 h'),
               dict(icon=I+'chalked_fire_rune.png', n=120, name='Chalked Fire Rune', then='for Flame Strike', lasts='lasts about 2 h 40 m')]),
     dict(name='Aldric', sprite='berserker', level=6, role='Melee', tagline='Practice Hatchets', hp='214 / 214',
          setup='Thicket axes', style='Offensive', target='Follow the leader', chase=True, dist='1 tile', keeps='1,000',
          sup=[dict(icon=I+'cooked_trout.png', n=36, name='Cooked Trout', then='then Salted Trout, 8 gp each', lasts='lasts about 2 h 50 m'),
               dict(icon=I+'turnip_juice.png', n=24, name='Turnip Juice', then='then Thin Turnip Juice, 6 gp', lasts='lasts about 3 h 30 m'),
               dict(icon=I+'chalked_rupture_rune.png', n=150, name='Chalked Rupture Rune', then='for Rend', lasts='lasts about 3 h')]),
     dict(name='Tamsin', sprite='ranger', level=6, role='Ranger', tagline='Shortbow', hp='196 / 196',
          setup='Thicket bow', style='Balanced', target='Follow the leader', chase=True, dist='3 tiles', keeps='1,000',
          sup=[dict(icon=I+'cooked_trout.png', n=28, name='Cooked Trout', then='then Salted Trout, 8 gp each', lasts='lasts about 2 h 40 m'),
               dict(icon=I+'turnip_juice.png', n=20, name='Turnip Juice', then='then Thin Turnip Juice, 6 gp', lasts='lasts about 3 h'),
               dict(icon=I+'bronze_arrows.png', n='', name='Bronze Arrows', then='never run out', lasts='free with every bow'),
               dict(icon=I+'chalked_fire_rune.png', n=90, name='Chalked Fire Rune', then='for Flame Volley', lasts='lasts about 2 h 20 m')]),
     dict(name='Maela', sprite='druid', level=6, role='Healer', tagline='Apprentice Staff', hp='188 / 188', view=True,
          setup='Thicket healer', style='Balanced', target='Follow the leader', first='None', chase=True, dist='5 tiles', keeps='1,000',
          sup=[dict(icon=I+'cooked_trout.png', n=22, name='Cooked Trout', then='then Salted Trout, 8 gp each', lasts='lasts about 2 h 30 m'),
               dict(icon=I+'turnip_juice.png', n=60, name='Turnip Juice', then='then Thin Turnip Juice, 6 gp', lasts='lasts about 2 h 10 m'),
               dict(icon=I+'chalked_water_rune.png', n=200, name='Chalked Water Rune', then='for Greater Mend', lasts='lasts about 2 h 50 m')]),
    ]

EARLY = dict(
  headline='Your party is ready for Meadowbrook Thicket.', open='Maela',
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
    b['ready'] = '<span class="rd warn">Weak food</span>'
    b['fix'] = '<span class="t-meta">Swap it on Hunt prep.</span><button class="m-btn sm">Open Hunt prep</button>'
    a['sup'][2] = dict(icon=I+'chalked_rupture_rune.png', n=12, name='Chalked Rupture Rune', then='for Rend', warn='Lasts about 9 m, then he comes home.')
    a['empty'] = 'Come home'
    a['ready'] = '<span class="rd warn">Runes for 9 m</span>'
    a['fix'] = '<span class="t-meta">180 in Storage.</span><button class="m-btn sm">Withdraw 180</button>'
    m['sup'][1] = dict(icon=I+'turnip_juice.png', n=0, name='Turnip Juice', empty=True, then='140 in Storage', warn='Store juice from the start, 6 gp each.')
    m['ready'] = '<span class="rd warn">No own drink</span>'
    m['fix'] = '<span class="t-meta">140 in Storage.</span><button class="m-btn sm">Withdraw 140</button>'
    return hs

SUPPLY = dict(EARLY)
SUPPLY.update(headline='Aldric has runes for about 9 minutes. Then the whole party comes home.', heroes=supply_heroes(), open='Aldric')

ADV = dict(
  headline='Your party is ready for the Muster Barrows on Bold.', open='Tamsin',
  invites='<span class="cnt">1</span>',
  march=dict(ground='The Muster Barrows', head='barrow_pikeman', band='Levels 55–75. Your party is Level 60 to 62.',
             est='On Bold, about 230,000 Level XP and 16,000 gp an hour each, before supplies.',
             risk='Bold', riskwho='Brannoc picks', riskline='A death costs 6% of a hero\'s Level XP, half with a Blessing.', depth=11,
             rule='The rest hunt on', hold='One tank holds', holdline='Brannoc holds every lap. A tank under 25% health is skipped.',
             leadline='Brannoc leads. The leader walks in front and picks the hunt.',
             aside='<div class="aside"><span class="face" style="background-image:url(img/hero-berserker.png)"></span><span class="t-meta">Aldric stepped out to make room for Hale.</span></div>'),
  heroes=[
     dict(name='Brannoc', sprite='knight', level=61, role='Tank', tagline='Mithril Sword and Shield', hp='812 / 812', lead=True,
          setup='Barrows shield', style='Defensive', target='Nearest', first='Barrow Pikeman', chase=True, dist='1 tile', keeps='20,000',
          sup=[dict(icon=I+'cooked_swordfish.png', n=260, name='Cooked Swordfish', then='then Salted Swordfish, 20 gp', lasts='lasts about 5 h'),
               dict(icon=I+'pumpkin_cider.png', n=180, name='Pumpkin Cider', then='then Thin Pumpkin Cider, 45 gp', lasts='lasts about 6 h'),
               dict(icon=I+'carved_ice_rune.png', n=640, name='Carved Ice Rune', then='for Frost Slam', lasts='lasts about 7 h'),
               dict(icon=I+'carved_earth_rune.png', n=300, name='Carved Earth Rune', then='for Shelter', lasts='lasts about 9 h')]),
     dict(friend=True, name='Hale', sprite='sweeps_coat', level=62, role='Mage', hp='701 / 701', dps='1,240 a second', joined='Today at 18:05',
          risk='You picked Bold, so Hale can die here.', blessing='Hale has no Blessing.'),
     dict(name='Tamsin', sprite='ranger', level=61, role='Ranger', tagline='Maple Bow', hp='705 / 705',
          setup='Barrows bow', style='Offensive', target='Lowest HP', first='Cairn Wight', chase=False, dist='5 tiles', keeps='20,000',
          ready='<span class="rd warn">No Blessing</span>',
          fix='<span class="t-meta">She can die on Bold.</span><button class="m-btn sm">Bless 16,365 gp</button>',
          sup=[dict(icon=I+'cooked_swordfish.png', n=180, name='Cooked Swordfish', then='then Salted Swordfish, 20 gp', lasts='lasts about 4 h'),
               dict(icon=I+'pumpkin_cider.png', n=150, name='Pumpkin Cider', then='then Thin Pumpkin Cider, 45 gp', lasts='lasts about 5 h'),
               dict(icon=I+'mithril_arrows.png', n='3,800', name='Mithril Arrows', then='then the store, 2 gp for 2', lasts='lasts about 1 h 20 m'),
               dict(icon=I+'carved_fire_rune.png', n=500, name='Carved Fire Rune', then='for Flame Volley', lasts='lasts about 6 h')]),
     dict(name='Maela', sprite='druid', level=60, role='Healer', tagline='Maple Staff', hp='690 / 690', view=True,
          setup='Barrows healer', style='Balanced', target='Follow the leader', chase=True, dist='5 tiles', keeps='20,000',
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
