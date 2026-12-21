# R-map: Hunts (H). A surveyor's chart of the region set in an iron mat: ink seals for grounds, a sounding of 20 Depth
# ticks under each ground the party has held, and a count of the heroes standing there now. States: early, advanced, locked.
import sys; sys.path.insert(0, '/home/user/hearthrise/tools/ui-proto')
from r_pm_shell import page, shell, socket, seg, A
import r_map_chart as C
OUT = '/home/user/hearthrise/docs/design/ui-overhaul/'
I = 'items/'; Hd = 'heads/'

CSS = r"""
/* palette gaps materials.css does not carry: the chart inks, same values as v2.css */
:root{--earth1:#3d2a1d;--earth2:#553a26;--earth3:#6e4c30;--cloth1:#5e1a1f;--leaf2:#557a3e}
.r-tabs.sm{margin-left:0;padding-bottom:calc(2*var(--ap))} .r-tabs .t-meta{margin-left:auto;padding:0 0 calc(3*var(--ap))}
.body{flex:1;min-height:0;display:grid;grid-template-columns:1fr calc(252*var(--ap));gap:calc(6*var(--ap))}
.matw{position:relative;min-height:0;display:flex;flex-direction:column;gap:calc(3*var(--ap))}
.matw .m-mat{flex:1;display:flex;min-height:0}
.sheet{position:relative;flex:1;overflow:hidden;min-height:0}
.chart{position:absolute;left:50%;width:calc(520*var(--cs));height:calc(430*var(--cs));transform:translateX(-50%)}
/* the chart is a drawn document at its own whole scale: 2 px a chart unit at both sizes, so at 2560 the whole country fits
   the sheet with no ground cut at an edge. Its lettering still follows the 2560 type table (x4/3). */
:root{--cs:2px}
.chart image{image-rendering:pixelated}
.chart text{font-family:var(--sans);fill:var(--earth1)}
.chart .t-name{font:700 8.5px var(--head);letter-spacing:.02em}
.chart .t-lv{font:600 7.5px var(--sans);fill:var(--earth2)}
.chart .t-town{font:700 10px var(--head)}
.chart .t-sm{font:600 7.5px var(--sans);fill:var(--earth3)}
.chart .t-it{font:700 7.5px var(--sans);fill:var(--water1);letter-spacing:.12em}
.chart .t-here{font:700 7.5px var(--sans);fill:var(--earth1)}
.chart .halo{stroke:var(--bone0);stroke-width:3px;paint-order:stroke;stroke-linejoin:round}
.chart .g-far{opacity:.62}
.chart .g-out{opacity:.75}
.chart .g-pick .t-name{fill:var(--cloth1);font-size:9.5px}
.chart.k2 .t-name{font-size:11.3px}.chart.k2 .t-lv,.chart.k2 .t-sm,.chart.k2 .t-it,.chart.k2 .t-here{font-size:10px}.chart.k2 .t-town{font-size:13.3px}
.chart.k2 .g-pick .t-name{font-size:12.6px}.chart.k2 .halo{stroke-width:4px}
/* two copies of the chart, each laid out for its own lettering size; the page shows the one that matches the screen */
.chart.k2{display:none} @media (min-width:2400px){.chart.k1{display:none}.chart.k2{display:block}}
/* cartouche and legend, drawn on the parchment */
.cart{position:absolute;display:flex;flex-direction:column;gap:var(--ap);padding:calc(3*var(--ap)) calc(5*var(--ap));background:var(--bone1);box-shadow:0 0 0 var(--ap) var(--earth3),0 0 0 calc(3*var(--ap)) var(--bone1),0 0 0 calc(4*var(--ap)) var(--earth3)}
.cart .t-title{color:var(--earth1)}
.cart .t-meta{color:var(--earth2);font-weight:600;letter-spacing:.03em}
.legend{display:flex;align-items:center;gap:calc(8*var(--ap));padding:0 calc(4*var(--ap))}
.legend .fold{margin-left:auto}
.legend span{font:500 var(--t-meta)/1.25 var(--sans);color:var(--stone4);display:flex;align-items:center;gap:calc(3*var(--ap))}
.legend i{display:inline-block;width:calc(14*var(--ap));height:calc(5*var(--ap))}
.legend i.tk{background:var(--bone1) url(img/r-map-legend-ticks.png) 0 0/calc(14*var(--ap)) calc(5*var(--ap));image-rendering:pixelated}
.legend i.st{height:calc(5*var(--ap));background:var(--bone1) url(img/r-map-legend-strike.png) 0 0/calc(14*var(--ap)) calc(5*var(--ap));image-rendering:pixelated}
.legend i.fa{height:calc(5*var(--ap));background:var(--bone1);box-shadow:inset 0 0 0 var(--ap) var(--earth5);opacity:.62}
.legend .fold{color:var(--bone0)}
.fold u{text-decoration-thickness:var(--ap);text-underline-offset:calc(1*var(--ap))}
/* the ground ledger: charcoal side panel */
.side{display:flex;flex-direction:column;gap:calc(4*var(--ap));min-height:0;overflow:hidden}
.side .blk{display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.gtitle{display:flex;flex-direction:column;gap:var(--ap)}
.gtitle .t-title{font-size:var(--t-headline);letter-spacing:.03em}
.who{display:grid;grid-template-columns:auto 1fr auto;gap:var(--ap) calc(3*var(--ap));align-items:center}
.face{width:calc(18*var(--ap));height:calc(17*var(--ap));background-repeat:no-repeat;background-size:calc(64*var(--ap)) calc(64*var(--ap));background-position:calc(-23*var(--ap)) calc(-20*var(--ap))}
.ok{color:var(--leaf5)}.warn{color:var(--torch1)}.bad{color:var(--blood1)}
.foes{display:flex;gap:calc(3*var(--ap))}
.foe{display:flex;flex-direction:column;align-items:center;gap:var(--ap);width:calc(38*var(--ap))}
.foe img{width:calc(32*var(--ap));height:calc(32*var(--ap));image-rendering:pixelated}
.foe .t-label{text-align:center;line-height:1.1}
.rares{display:flex;flex-direction:column;gap:calc(2*var(--ap))}
.rr{display:flex;align-items:center;gap:calc(3*var(--ap))}
.rr .m-socket{width:calc(22*var(--ap));height:calc(22*var(--ap));flex:none}
.rr .m-socket img{width:calc(16*var(--ap));height:calc(16*var(--ap))}
.rr div{display:flex;flex-direction:column}
.gauge{display:grid;grid-template-columns:repeat(20,1fr);gap:var(--ap);height:calc(8*var(--ap));border:calc(2*var(--ap)) solid transparent;border-image:url(img/m-bar-track.png) 3 fill / calc(2*var(--ap)) stretch;padding:var(--ap)}
.gauge i{background:var(--iron0);box-shadow:inset 0 var(--ap) 0 var(--iron1)}
.gauge i.h{background:var(--br2);box-shadow:inset 0 var(--ap) 0 var(--br3),inset 0 calc(-1*var(--ap)) 0 var(--br1)}
.lockline{padding:calc(3*var(--ap)) calc(4*var(--ap));box-shadow:inset var(--ap) 0 0 var(--blood1);background:var(--raised)}
.sfoot{margin-top:auto;display:flex;flex-direction:column;gap:calc(2*var(--ap))}
"""

SCRIPT = """<script>
// pan the chart so the picked ground sits in the sheet, clamped to the chart's edges, then nudged so no ground pin is cut by the sheet edge
// size each label slip to the lettering it carries (measured, so it fits both type sizes)
function slips(){for(const p of document.querySelectorAll('rect.plate')){const g=p.parentNode;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const t of g.querySelectorAll('text.t-name,text.t-lv')){const b=t.getBBox();x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height);}
  for(const r of g.querySelectorAll('rect[height="3"]')){const b=r.getBBox();y1=Math.max(y1,b.y+b.height);}
  p.setAttribute('x',Math.floor(x0-3));p.setAttribute('y',Math.floor(y0));p.setAttribute('width',Math.ceil(x1-x0+6));p.setAttribute('height',Math.ceil(y1-y0+2));}}
function pan(){slips();const s=document.querySelector('.sheet'),c=[...document.querySelectorAll('.chart')].find((e)=>getComputedStyle(e).display!=='none');
const ap=2,pins=[...c.querySelectorAll('g[class^=g-]')].map((g)=>{const b=g.getBBox();return [b.y*ap,(b.y+b.height)*ap,b.x*ap,(b.x+b.width)*ap];});
const fit=(lo,len,size,want,i0,i1)=>{if(size<len)return Math.round((len-size)/4)*2;let best=null;
  let bs=0;for(let t=0;t>=len-size;t-=2){if(pins.some((p)=>p[i0]+t<0&&p[i1]+t>0||p[i0]+t<len&&p[i1]+t>len))continue;
    const sc=pins.filter((p)=>p[i1]+t<=0||p[i0]+t>=len).length*1e5+Math.abs(t-want);if(best===null||sc<bs){best=t;bs=sc;}}
  return best===null?Math.round(Math.min(0,Math.max(len-size,want))/2)*2:best;};
const h=s.clientHeight,w=s.clientWidth;
c.style.top=fit(0,h,430*ap,h/2-PICKY*ap,0,1)+'px';
c.style.left=fit(0,w,520*ap,w/2-PICKX*ap,2,3)+'px';c.style.transform='none';}
pan();addEventListener('load',pan);document.fonts.ready.then(pan);
</script>"""

def face(s): return f'<span class="face" style="background-image:url(img/hero-{s}.png)"></span>'
def gauge(d): return '<div class="gauge">' + ''.join(f'<i class="{"h" if i < d else ""}"></i>' for i in range(20)) + '</div>'
def foes(lst): return '<div class="foes">' + ''.join(f'<div class="foe"><img src="{A}{Hd}{h}.png" alt=""><span class="t-label">{n}<br>{lv}</span></div>' for h, n, lv in lst) + '</div>'
def rares(lst): return '<div class="rares">' + ''.join(f'<div class="rr">{socket(I+ic, "r-rare")}<span class="t-row">{n} <span class="t-meta">{w}</span></span></div>' for ic, n, w in lst) + '</div>'

def cart(svg, title, sub):
    w = max(len(title) * 6.2, len(sub) * 4.4) + 16
    c = (f'<g><rect x="4" y="4" width="{w:.0f}" height="31" fill="var(--bone1)" stroke="var(--earth3)" stroke-width="1"/>'
         f'<rect x="6" y="6" width="{w-4:.0f}" height="27" fill="none" stroke="var(--earth3)" stroke-width="1"/>'
         f'<text x="11" y="18" class="t-town">{title}</text><text x="11" y="29" class="t-it" style="fill:var(--earth2)">{sub}</text></g>')
    return svg.replace('</svg>', c + '</svg>')

def window(st):
    tabs = ''.join(f'<span class="{"on" if t == st["region"] else ""}">{t}</span>' for t in ['Greenhaven', 'The Barrow March', 'The Morrow Hills'])
    return f"""<section class="win m-window m-steel-frame">
  <div class="r-head"><h2 class="t-title">Hunts</h2><span class="r-key">H</span><div class="r-chips"><span class="r-help">?</span><span class="r-esc">Esc</span></div></div>
  <div class="r-tabs sm">{tabs}<span class="t-meta">{st['tabnote']}</span></div>
  <div class="r-line"><p class="t-headline">{st['headline']}</p>{st['press']}</div>
  <div class="body">
    <div class="matw"><div class="m-mat"><div class="m-parchment sheet">{st['svg']}
      <div class="cart" style="{st.get('cartpos','left:calc(6*var(--ap));top:calc(6*var(--ap))')}"><span class="t-title">{st['cart'][0]}</span><span class="t-meta">{st['cart'][1]}</span></div>
    </div></div>
    <div class="legend"><span><i class="tk"></i>Depth your party last held</span><span><i class="fa"></i>Above your Levels</span><span><i class="st"></i>Outgrown</span><span class="fold m-link">{st['fold']}</span></div></div>
    <aside class="side">{st['side']}</aside>
  </div>
</section>"""

PARTY_EARLY = [('knight', 'Brannoc', 'Level 6'), ('berserker', 'Aldric', 'Level 6'), ('ranger', 'Tamsin', 'Level 6'), ('druid', 'Maela', 'Level 6')]
def party_rows(rows):
    return '<div class="who">' + ''.join(f'{face(s)}<span class="t-row"><b>{n}</b> <span class="t-meta">{lv}</span></span><span class="t-meta {c}">{r}</span>' for s, n, lv, r, c in rows) + '</div>'

RISK = lambda on: seg(['Careful', 'Steady', 'Bold'], on, 'wide')

# ------------------------------------------------------------------ early
EARLY_SIDE = f"""
<div class="gtitle"><span class="t-title">Meadowbrook Thicket</span><span class="t-meta">Levels 5 to 15. Gray wolves den in the thicket along the brook.</span></div>
<div class="blk"><span class="t-section">Your party</span>
{party_rows([(s, n, lv, 'Ready', 'ok') for s, n, lv in PARTY_EARLY])}
<span class="t-meta">Food and runes for about 5 h at this ground.</span></div>
<div class="blk"><span class="t-section">Risk and Depth</span>
<div class="lines">{RISK('Steady')}</div>
{gauge(4)}<span class="t-row">Last held Depth <b class="num">4</b> of 20. It climbs by itself while the party wins. <span class="m-link">How Depth works</span></span></div>
<div class="blk"><span class="t-section">Who lives here</span>
{foes([('gray_whelp', 'Pup', 'Lv 5'), ('gray_wolf', 'Gray Wolf', 'Lv 8'), ('briarcoat_wolf', 'Briarcoat', 'Lv 10'), ('dire_gray', 'Dire Gray', 'Lv 13'), ('grayjaw', 'Grayjaw', 'Lv 15')])}
<span class="t-meta">Six packs of two or three. A pack comes back 60 s after it falls.</span></div>
<div class="blk"><span class="t-section">Rare finds, about one in</span>
{rares([('graypelt_cloak.png', 'Graypelt Cloak', 'every 32 h'), ('den_knot.png', 'Den Knot', 'every 63 h'), ('grayjaws_ruff.png', "Grayjaw's Ruff", 'every 171 h')])}</div>
<div class="sfoot"><span class="t-row"><b class="num">14</b> heroes are hunting here now.</span></div>"""

EARLY = dict(region='Greenhaven', tabnote='Levels 1 to 168',
  headline='Meadowbrook Thicket suits your party best: about 110,000 Level XP and 10,000 gp an hour each.',
  press='<button class="m-btn primary">Enter with party</button>', svg=C.greenhaven('thicket') + C.greenhaven('thicket', k=4/3), picky=160, pickx=304,
  cart=('Greenhaven', 'The country round Havora'), fold='<u>1 more ground from Level 157</u>', side=EARLY_SIDE)

# ------------------------------------------------------------------ locked: the Mill Cellar, outgrown
LOCK_SIDE = f"""
<div class="gtitle"><span class="t-title">Mill Cellar</span><span class="t-meta">Levels 1 to 4. Rats, slimes and wasps live in the damp cellar under the mill.</span></div>
<p class="t-row lockline">This ground ends at Level 5, and your whole party outgrew it.</p>
<div class="blk"><span class="t-section">Your party</span>
{party_rows([(s, n, lv, 'Outgrown', 'bad') for s, n, lv in PARTY_EARLY])}</div>
<div class="blk"><span class="t-section">Who lived here</span>
{foes([('rat', 'Rat', 'Lv 1'), ('slime', 'Slime', 'Lv 2'), ('barn_wasp', 'Barn Wasp', 'Lv 3')])}
<span class="t-meta">Two packs. You held Depth 9 before you left.</span></div>
<div class="blk"><span class="t-section">Pick a harder one</span>
<span class="t-row">Meadowbrook Thicket and the Sewer start at Level 5.</span>
<div class="lines" style="display:flex;gap:calc(3*var(--ap))"><button class="m-btn sm">Show Meadowbrook Thicket</button><button class="m-btn sm">Show the Sewer</button></div></div>
<div class="sfoot"><span class="t-meta">New heroes start here. Nothing else ever closes a ground.</span></div>"""

LOCKED = dict(region='Greenhaven', tabnote='Levels 1 to 168',
  headline='You outgrew this ground at Level 5. Pick a harder one.',
  press='<button class="m-btn primary is-off" disabled>Enter with party</button>', svg=C.greenhaven('cellar') + C.greenhaven('cellar', k=4/3), picky=318, pickx=110, cartpos='right:calc(8*var(--ap));bottom:calc(8*var(--ap))',
  cart=('Greenhaven', 'The country round Havora'), fold='<u>1 more ground from Level 157</u>', side=LOCK_SIDE)

# ------------------------------------------------------------------ advanced: the Barrow March, the Muster Barrows
ADV_SIDE = f"""
<div class="gtitle"><span class="t-title">The Muster Barrows</span><span class="t-meta">Levels 55 to 75. Lord Krell buried Hask's officers here, then buried Hask with them.</span></div>
<div class="blk"><span class="t-section">Your party</span>
{party_rows([('knight', 'Brannoc', 'Level 61', 'Blessed', 'ok'), ('sweeps_coat', 'Hale', 'Level 62', 'No Blessing', 'warn'),
             ('ranger', 'Tamsin', 'Level 61', 'No Blessing', 'warn'), ('druid', 'Maela', 'Level 60', 'Blessed', 'ok')])}
<span class="t-meta">Hale is a friend's hero. On Bold he and Tamsin can die here.</span></div>
<div class="blk"><span class="t-section">Risk and Depth</span>
<div class="lines">{RISK('Bold')}</div>
{gauge(11)}<span class="t-row">Last held Depth <b class="num">11</b> of 20 on Bold. <span class="m-link">How Depth works</span></span></div>
<div class="blk"><span class="t-section">Who lives here</span>
{foes([('barrow_pikeman', 'Pikeman', 'Lv 57'), ('cairn_wight', 'Cairn Wight', 'Lv 60'), ('barrow_knight', 'Knight', 'Lv 66'), ('captain_hask', 'Hask', 'Lv 75')])}
<span class="t-meta">Seven packs of three. Captain Hask waits in the inner barrow.</span></div>
<div class="blk"><span class="t-section">Rare finds, about one in</span>
{rares([('mithril_faced_shield.png', 'Mithril-Faced Shield', 'every 16 h'), ('maple_spellbook.png', 'Maple Spellbook', 'every 10 h'), ('mithril_hatchets.png', 'Mithril Hatchets', 'every 10 h')])}</div>
<div class="sfoot"><span class="t-row"><b class="num">21</b> heroes are hunting here now. Tamsin's best here is 268,000 Level XP an hour.</span></div>"""

ADV = dict(region='The Barrow March', tabnote='Levels 40 to 127',
  headline='The Muster Barrows suits your party best: about 230,000 Level XP and 16,000 gp an hour each.',
  press='<button class="m-btn primary">Enter with party</button>', svg=C.barrow('muster') + C.barrow('muster', k=4/3), picky=242, pickx=128,
  cart=('The Barrow March', "Lord Krell's country"), cartpos='left:calc(8*var(--ap));bottom:calc(8*var(--ap))', fold='<u>Hide 6 grounds from Level 85</u>', side=ADV_SIDE)

STATES = {'early': (EARLY, '5,200', '10 h', 'Havora', 'At the town gate'),
          'locked': (LOCKED, '5,200', '10 h', 'Havora', 'At the town gate'),
          'advanced': (ADV, '1,284,600', '11 h 40 m', 'Havora', 'At the town gate')}
for k, (st, purse, left, place, sub) in STATES.items():
    body = shell(active='hunts', place=place, sub=sub, left=left, purse=purse, plate='rail', roster='advanced' if k == 'advanced' else 'early') + window(st)
    open(OUT + f'R-map-{k}.html', 'w').write(page('Hearth Ironwork, refinement: Hunts map (' + k + ')', 'r-map-bg', CSS, body, SCRIPT.replace('PICKY', str(st['picky'])).replace('PICKX', str(st['pickx']))))
print('ok')
