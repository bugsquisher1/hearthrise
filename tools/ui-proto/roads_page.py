# tools/ui-proto/roads_page.py -- writes the R-roads pages (one HTML a state) from the live data and the drawn map.
# Run after roads_data.mjs and roads_art.py:  node tools/ui-proto/roads_data.mjs && python3 tools/ui-proto/roads_art.py && python3 tools/ui-proto/roads_page.py
# Every name, tip, number, state and route on the page comes from /tmp/rroads/state-*.json (the live modules' own answers).
import json, math, html, sys
sys.path.insert(0, '/home/user/hearthrise/tools/ui-proto')
import roads_art as RA
DOC = '/home/user/hearthrise/docs/design/ui-overhaul/'
E = html.escape
MOVES = {'mend': 'Mend', 'greater_mend': 'Greater Mend', 'circle_of_renewal': 'Circle of Renewal', 'spring_tide': 'Spring Tide',
         'green_sickness': 'Green Sickness', 'protective_ward': 'Protective Ward', 'challenge': 'Challenge', 'frost_slam': 'Frost Slam',
         'shelter': 'Shelter', 'power_strike': 'Power Strike', 'flame_strike': 'Flame Strike', 'parry': 'Parry', 'turning_cut': 'Turning Blow'}
INK = {'restoration': '#2c4a2c', 'shield': '#3a4652', 'sword': '#3e1216', 'hearth': '#2a1c14', 'destruction': '#2e4a52', 'club': '#3d2a1d',
       'dual_axe': '#4a2e18', 'ranged': '#4a5a2a'}
NAMES = {'restoration': 'Restoration', 'shield': 'Shield', 'sword': 'Sword', 'destruction': 'Destruction', 'club': 'Club', 'dual_axe': 'Dual Axe', 'ranged': 'Ranged'}
# the move's own cooldown and mana (src/data/abilities.js, via content-pack.json), for the numbers the card computes
BASE = {'protective_ward': dict(cd=12, mana=25), 'greater_mend': dict(cd=2, mana=25), 'circle_of_renewal': dict(cd=12, mana=50), 'spring_tide': dict(cd=60, mana=120),
        'green_sickness': dict(cd=10, mana=20), 'mend': dict(cd=6, mana=15), 'challenge': dict(cd=8, mana=0), 'frost_slam': dict(cd=6, mana=6),
        'shelter': dict(cd=30, mana=25), 'power_strike': dict(cd=6, mana=6), 'flame_strike': dict(cd=8, mana=10)}

def ap(v): return 'calc(%s*var(--ap))' % (round(v, 1))

def load(st):
    d = json.load(open('/tmp/rroads/state-%s.json' % st)); g = json.load(open('/tmp/rroads/geo-%s.json' % st))
    d['by'] = {n['id']: n for n in d['nodes']}
    return d, g

def img(src, w, h, extra=''):
    return '<img src="img/%s" style="width:%s;height:%s" alt=""%s>' % (src, ap(w), ap(h), extra)

def sprite_for(n, vis):
    k = n['kind']; st = vis
    if st == 'dim': st = 'locked'
    kind = {'rank': 'rank', 'crossroads': 'crossroads', 'waystone': 'waystone', 'open': 'open', 'vow': 'vow', 'border': 'border', 'hybrid': 'hybrid'}.get(k, 'rank')
    c = n['country'] or 'hearth'
    if kind == 'hybrid': return 'r-roads-key-hybrid-%s.png' % st, 18, 18
    size = {'rank': (10, 10), 'crossroads': (18, 18), 'waystone': (18, 18), 'open': (14, 14), 'vow': (26, 26), 'border': (26, 26)}[kind]
    if st == 'owned' and c in ('shield', 'sword') and kind in ('crossroads', 'waystone', 'vow', 'rank'):
        return 'r-roads-key-%s-owned-%s.png' % (kind, c), size[0], size[1]
    return 'r-roads-key-%s-%s.png' % (kind, st), size[0], size[1]

def pick_of(n):
    for o in n.get('options') or []:
        if o['id'] == n['owned']: return o
    return None

def label_for(n, d, vis):
    """(text html, css class) for a node's label on the chart, or None."""
    k, v = n['kind'], vis
    if v == 'dim': return None
    if k == 'crossroads' or k == 'hybrid':
        o = pick_of(n)
        num = '2' if n['id'].endswith('.x2') else '1'
        if o: return E(o['n']), 'pk'
        planned = [p for p in d['plan'] if p['id'] == n['id']]
        if planned:
            on = [x for x in n['options'] if x['id'] == planned[0]['pick']][0]
            return E(on['n']) + '<small>planned</small>', 'pk'
        if k == 'hybrid': return 'Choice for two weapons', 'pk ghost' if v == 'locked' else 'pk'
        if v == 'locked': return None
        return 'Choice ' + num, 'pk'
    if k == 'waystone':
        if v == 'locked': return None
        return E(n['n']), 'ws' if v == 'owned' else 'ws ghost'
    if k == 'vow':
        return E(n['n']), 'vw' + ('' if v == 'owned' else ' ghost')
    if k == 'open':
        if isinstance(n['owned'], int) and n['owned'] > 0: return 'Spare points +%d' % n['owned'], 'ws'
        return None
    if k == 'border':
        o = pick_of(n)
        return ('Border town' + ('<small>%s</small>' % E(o['n']) if o else '')), 'vw' + ('' if v == 'owned' else ' ghost')
    return None

def place_labels(d, g, vis, overrides):
    pos = g['pos']; out = []
    for n in d['nodes']:
        i = n['id']
        if i not in pos: continue
        lab = label_for(n, d, vis[i])
        if not lab: continue
        x, y = pos[i]
        k = n['kind']
        dx, dy, an = {'crossroads': (9, -7, 'l'), 'hybrid': (9, -7, 'l'), 'waystone': (8, -6, 'l'), 'vow': (0, -24, 'cb'), 'open': (8, 0, 'l'),
                      'border': (0, 9, 'ct')}.get(k, (8, 0, 'l'))
        if i in overrides:
            o = overrides[i]
            if o is None: continue
            dx, dy, an = o
        out.append((x + dx, y + dy, an, lab))
    return out

def plan_rows(d, vis):
    rows = []
    for i, p in enumerate(d['plan']):
        n = d['by'][p['id']]
        spr, w, h = sprite_for(n, 'plan')
        if n['kind'] in ('crossroads', 'hybrid'):
            o = [x for x in n['options'] if x['id'] == p['pick']][0]
            name = '%s, choice %s' % (MOVES.get(n['move'], 'Two weapons'), '2' if n['id'].endswith('x2') else '1') if n['move'] else 'Choice for two weapons'
            desc = '<b style="display:inline;color:var(--bone0)">%s.</b> %s' % (E(o['n']), E(o['say'] or o['now']))
        elif n['kind'] == 'rank':
            name = MOVES[n['move']] + ' step'; desc = 'Leads to the next choice.'
        elif n['kind'] == 'vow':
            name = 'Vow: ' + E(n['n']); desc = E(n['tipNow'])
        else:
            name = E(n['n']); desc = E(n['tipNow'] or '')
        rows.append('<div class="pr"><span class="wm"><img src="img/r-roads-wm.png" alt=""><b>%d</b></span><span class="sp">%s</span>'
                    '<div><b>%s</b><span>%s</span></div><span class="c">1 point</span></div>' % (i + 1, img(spr, w, h), name, desc))
    return '\n'.join(rows)

def page(st, cfg):
    d, g = load(st)
    vis = g['vis']; pos = g['pos']; x0, y0 = g['world'][0], g['world'][1]
    W, H = g['world'][2] - x0, g['world'][3] - y0
    fx, fy = cfg['center']; FX, FY = fx - x0, fy - y0
    P = lambda x, y: (x - x0, y - y0)
    parts = []
    # country names with their marks and owned counts
    V = RA.VIEW[st]; cfg['center'] = V['center']; fx, fy = cfg['center']; FX, FY = fx - x0, fy - y0
    for c, (cx, cy) in V['countries'].items():
        nodes = [n for n in d['nodes'] if n['country'] == c]
        owned = sum(1 for n in nodes if n['owned'] not in (None, False))
        px, py = P(cx, cy)
        parts.append('<div class="ctry" style="left:%s;top:%s">%s<div><b style="color:%s">%s</b><span>%d of %d owned</span></div></div>'
                     % (ap(px), ap(py), img('r-roads-mark-%s.png' % c, 16, 16), INK[c], NAMES[c], owned, len(nodes)))
    # places
    for (x, y, an, txt) in V['places']:
        px, py = P(x, y); parts.append('<div class="lb pl %s" style="left:%s;top:%s">%s</div>' % (an, ap(px), ap(py), txt))
    for L in g['labels']:
        px, py = P(L['x'], L['y'])
        sub = '<small>%s</small>' % E(L['sub']) if L.get('sub') else ''
        style = ''
        if L['cls'] == 'mv': style = ';color:%s' % (INK.get(L['country'], '#2a1c14') if L['st'] == 'owned' else '#553a26')
        parts.append('<div class="lb %s %s" style="left:%s;top:%s%s">%s%s</div>' % (L['cls'], L['an'], ap(px), ap(py), style, E(L['text']), sub))
    # the focused stone's ring
    if cfg.get('ring'):
        x, y = pos[cfg['ring']]; px, py = P(x, y)
        parts.append('<span class="focus" style="left:%s;top:%s"><img src="img/r-roads-focus.png" alt=""></span>' % (ap(px), ap(py + cfg.get('ring_dy', 0))))
    # the plan's numbered waymarks
    for i, p in enumerate(d['plan']):
        x, y = pos[p['id']]; px, py = P(x, y)
        k = d['by'][p['id']]['kind']
        off = cfg.get('wm_off', {}).get(p['id'], (0, -6) if k == 'rank' else (-13, -14))
        parts.append('<span class="wm" style="left:%s;top:%s"><img src="img/r-roads-wm.png" alt=""><b>%d</b></span>' % (ap(px + off[0]), ap(py + off[1]), i + 1))
    # the card
    if cfg.get('card'):
        tx, ty = cfg['card_at']; px, py = P(tx, ty)
        parts.append('<div class="tip m-window m-steel-plate" style="left:%s;top:%s">%s</div>' % (ap(px), ap(py), cfg['card']))
    if cfg.get('taken'):
        tx, ty = cfg['taken_at']; px, py = P(tx, ty)
        parts.append('<div class="taken m-window m-steel-plate" style="left:%s;top:%s">%s</div>' % (ap(px), ap(py), cfg['taken']))
    sheet = ('<div class="sheet" style="width:%s;height:%s;left:calc(50%% - %s);top:calc(50%% - %s)">'
             '<img class="ink" src="img/r-roads-map-%s.png" alt="">%s</div>') % (ap(W), ap(H), ap(FX), ap(FY), st, '\n'.join(parts))
    lc = g['locator']
    loc = ('<div class="loc%s"><div class="lm" data-cx="%s" data-cy="%s" data-sc="%s" data-fx="%s" data-fy="%s"><img src="img/r-roads-locator.png" alt="">'
           '<span class="vp"></span></div><p>All weapons</p></div>') % (' l' if cfg.get('loc_left') else '', lc[0], lc[1], lc[2], fx, fy)
    key = cfg.get('key_html', '')
    # the one shell (shell.js): top menu, place banner, purse and the party rail. The Roads is a wide window, so the plate is the rail.
    adv = cfg['gold'].count(',') > 1
    if cfg['place_sub'].startswith('Depth'):
        attrs = 'data-mode="hunt" data-place="%s" data-depth="%s" data-left="9 h 12 m"' % (cfg['place'], cfg['place_sub'].split(',')[0].split()[1] + ',' + cfg['place_sub'].split(',')[0].split()[1])
    else:
        attrs = 'data-place="%s" data-sub="%s" data-left="%s"' % (cfg['place'], cfg['place_sub'], '11 h 40 m' if adv else '10 h')
    hud = '<script src="shell.js" %s data-purse="%s" data-active="character" data-plate="rail" data-roster="%s" data-view="%s"></script>' % (
        attrs, cfg['gold'], 'advanced' if adv else 'early', cfg['hero'].lower())
    heroes = ''.join('<div class="hero%s">%s<b>%s</b><span>%s</span>%s</div>' % (' on' if h == cfg['hero'] else '', img('r-roads-face-%s.png' % h.lower(), 20, 20),
             h, lv, ('<span class="pts">%d</span>' % pt) if pt else '') for (h, lv, pt) in cfg['heroes'])
    ctl = ('<div class="ctl"><span class="t-label">Show</span><span class="r-seg"><span class="on">%s\'s skills</span><span>All weapons</span></span>'
           '<span class="t-label" style="margin-left:calc(4*var(--ap))">Zoom</span><span class="r-seg"><span>Country</span><span class="on">Road</span><span>Stone</span></span>'
           '<span class="m-btn">Recenter</span><span class="m-input find"><span class="ph">Find a talent or a skill</span></span></div>') % cfg['hero']
    primary = cfg.get('primary')
    body = '''<!doctype html><html><head><meta charset="utf-8"><title>R-roads %s: the Roads, %s</title>
<link rel="stylesheet" href="materials.css"><link rel="stylesheet" href="R-roads.css"><link rel="stylesheet" href="shell.css"></head><body>
<div class="world" style="background-image:url(img/%s)"></div><div class="dim"></div>
%s
<div class="win m-window m-steel-frame">
 <div class="whd"><h1 class="t-title">The Roads</h1><div class="heroes">%s</div><div class="r-chips"><span class="r-help">?</span><span class="r-esc">Esc</span></div></div>
 <div class="m-rule"></div>
 <div class="wl"><p class="t-headline">%s</p>%s</div>
 <div class="wb">
  <div class="mapcol"><div class="mat m-mat"><div class="pane m-parchment">%s%s%s</div></div>%s</div>
  <div class="side">%s</div>
 </div>
</div>
<script>
/* the locator's box: the part of the whole map the pane shows (measured, so 1920 and 2560 each box their own view) */
(function(){var lm=document.querySelector('.lm'),pane=document.querySelector('.pane'),vp=document.querySelector('.vp');
var a=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ap'));var u=lm.clientWidth/72;
var sc=+lm.dataset.sc,cx=+lm.dataset.cx,cy=+lm.dataset.cy,fx=+lm.dataset.fx,fy=+lm.dataset.fy;
var w=pane.clientWidth/a*sc,h=pane.clientHeight/a*sc;
vp.style.left=((cx+fx*sc-w/2)*u)+'px';vp.style.top=((cy+fy*sc-h/2)*u)+'px';vp.style.width=(w*u)+'px';vp.style.height=(h*u)+'px';})();
/* a map never prints half a name: labels the pane edge would cut are left off until the chart is moved */
/* the card stays whole inside the chart at every size: it slides in from the pane edge it would cross */
(function(){var P=document.querySelector('.pane').getBoundingClientRect(),A=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ap')),m=10*A;
document.querySelectorAll('.tip,.taken').forEach(function(c){var b=c.getBoundingClientRect(),dx=0,dy=0;
var L=document.querySelector('.loc'),R=P.right;if(L){var l=L.getBoundingClientRect();if(b.top<l.bottom&&!L.classList.contains('l'))R=l.left;}
if(b.right>R-m)dx=R-m-b.right;if(b.left+dx<P.left+m)dx=P.left+m-b.left;
if(b.bottom>P.bottom-m)dy=P.bottom-m-b.bottom;if(b.top+dy<P.top+m)dy=P.top+m-b.top;
c.style.left=(parseFloat(getComputedStyle(c).left)+dx)+'px';c.style.top=(parseFloat(getComputedStyle(c).top)+dy)+'px';
var K=document.querySelector('.key');if(K){var k=K.getBoundingClientRect(),n=c.getBoundingClientRect();
if(n.left<k.right&&n.top<k.bottom){K.style.display='none';document.querySelector('.keybtn').style.display='';}}});})();
(function(){var cov=[].map.call(document.querySelectorAll('.loc,.key,.keybtn,.tip,.taken'),function(e){return e.getBoundingClientRect();});
var hit=function(b){return cov.some(function(c){return b.right>c.left&&b.left<c.right&&b.bottom>c.top&&b.top<c.bottom;});};
var r=document.querySelector('.pane').getBoundingClientRect(),m=12*parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ap'));
document.querySelectorAll('.lb,.ctry').forEach(function(e){var b=e.getBoundingClientRect();
if(hit(b)||b.left<r.left+m||b.right>r.right-m||b.top<r.top+m||b.bottom>r.bottom-m)e.style.visibility='hidden';});})();
(function(){var l=document.querySelector('.rl');if(l&&l.scrollHeight>l.clientHeight+2)l.classList.add('more');})();
</script>
</body></html>''' % (st, cfg['hero'], cfg['bg'], hud, heroes, cfg['headline'], ('<span class="m-btn primary">%s</span>' % primary) if primary else '',
                     sheet, loc, key, ctl, cfg['side'])
    body = body.replace(' \u00b7 ', ', ')  # live tips join facts with a dot; the standard says never
    open(DOC + 'R-roads-%s.html' % st, 'w').write(body)
    print('wrote R-roads-%s.html' % st)

# ---------------------------------------------------------------------------------------------------------- shared pieces
def key_html(full):
    if not full:
        return '<span class="keybtn m-btn">What the shapes mean</span>'
    rows = [('r-roads-key-rank-owned.png', 10, 10, 'Step, costs 1 point'), ('r-roads-key-crossroads-owned.png', 18, 18, 'Choice, pick 1 of 3'),
            ('r-roads-key-waystone-owned.png', 18, 18, 'Bonus, a small extra'), ('r-roads-key-open-owned.png', 14, 14, 'Spare points'),
            ('r-roads-key-vow-owned.png', 26, 26, 'Vow, strong with a cost'), ('r-roads-key-border-owned.png', 26, 26, 'Border town, borrow a skill')]
    st = [('r-roads-key-crossroads-owned.png', 'Yours, in your weapon\'s ink'), ('r-roads-key-crossroads-open.png', 'White edge, you can take it'),
          ('r-roads-key-crossroads-plan.png', 'Dark gold, on your plan'), ('r-roads-key-crossroads-locked.png', 'Faint, not reached yet')]
    h = '<span class="keybtn m-btn" style="display:none">What the shapes mean</span><div class="key" style="grid-template-columns:repeat(3,auto)"><h5>What the shapes mean</h5>'
    for (s, w, hh, t) in rows:
        h += '<p><span class="sp">%s</span>%s</p>' % (img(s, w, hh, ' style="max-height:calc(14*var(--ap));width:auto"'), t)
    for (s, t) in st:
        h += '<p><span class="sp">%s</span>%s</p>' % (img(s, 18, 18, ' style="width:calc(14*var(--ap));height:calc(14*var(--ap))"'), t)
    h += '<p><span class="ln" style="background:#2c4a2c"></span>Your road</p><p><span class="ln" style="background:repeating-linear-gradient(90deg,#7a4f26 0 calc(4*var(--ap)),transparent 0 calc(6*var(--ap)))"></span>Your plan</p>'
    return h + '</div>'

def nums(now_lv, now, full, far=True):
    return ('<div class="nums"><span>Level %d</span><em class="now">%s</em>%s</div>' % (now_lv, E(now), ('<span>Level 200</span><em>%s</em>' % E(full)) if far else ''))

def road_rows(d, moves, fresh=None, changed=None, detail=False):
    out = []
    for m in moves:
        nodes = [n for n in d['nodes'] if n['move'] == m]
        ranks = sum(1 for n in nodes if n['kind'] == 'rank' and n['owned'])
        spare = sum(n['owned'] for n in nodes if n['kind'] == 'open' and isinstance(n['owned'], int))
        picks = [(n, pick_of(n)) for n in nodes if n['kind'] == 'crossroads' and n['owned']]
        ways = [n for n in nodes if n['kind'] == 'waystone' and n['owned']]
        steps = '%d of 5 steps' % ranks + (', %d spare' % spare if spare else '')
        lines = []
        if picks:
            first = picks[0][1]
            lines.append('<p>%s%s</p>' % (', '.join('<em>%s</em>' % E(o['n']) for _, o in picks), (', %d bonus%s' % (len(ways), 'es' if len(ways) > 1 else '')) if ways else ''))
            if detail: lines.append('<p>%s</p>' % E(first['now']))
        if not picks and not ways:
            nx = 3 - ranks if ranks < 3 else 0
            lines.append('<p>%s</p>' % ('%d more step%s to its first choice' % (nx, '' if nx == 1 else 's') if ranks < 3 else 'Its first choice is next'))
        if changed and m in changed: lines.append(changed[m])
        out.append('<div class="rr%s">%s<div><b>%s</b>%s</div><span class="k">%s</span></div>' % (' fresh' if m == fresh else '', img('r-roads-plaque-%s.png' % m, 16, 16), MOVES[m], ''.join(lines), steps))
    return '\n'.join(out)

# ---------------------------------------------------------------------------------------------------------- state 1: EARLY
def early():
    d, g = load('early')
    x1 = d['by']['greater_mend.x1']
    ops = ''
    for o in x1['options']:
        tag = ''
        if o['suggested'] is True or o['suggested'] == 'party': tag += '<i>Recommended</i>'
        if o['id'] == 'split_mending': tag += '<i class="pl">On your plan</i>'
        ops += '<div class="op%s"><div class="nm"><b>%s</b>%s</div><p>%s</p>%s</div>' % (' on' if o['id'] == 'split_mending' else '', E(o['n']), tag, E(o['say']), nums(6, o['now'], o['full'], o['id'] == 'split_mending'))
    r = d['focusRoute']
    card = ('<div class="tk"><span class="t-label">Choice</span><span class="t-label">Greater Mend</span></div><h4>Greater Mend, choice 1</h4>'
            '<p class="say">Choose 1 of 3 ways to change Greater Mend.</p>%s'
            '<div class="rt"><span>Cost</span><b>%d points</b><span>You have</span><b>%d points</b><span>You get there at</span><b>Level %d</b>'
            '<span>On the way</span><b>1 step</b></div>'
            '<div class="act"><span class="m-btn is-off">Take</span><span class="t-meta">Take the step before it first.</span><span class="m-link">Remove from plan</span></div>'
            ) % (ops, r['cost'], d['points']['left'], r['reachAt'])
    side = '''
<div class="band"><div class="st"><span class="t-label">Points</span><b>3 <small>to spend</small></b></div>
 <div class="st"><span class="t-label">Vows</span><b>0 <small>first at Level 30</small></b></div>
 <div class="sw"><span class="t-label">Auto-pick</span><span class="r-seg"><span>On</span><span class="on">Off</span></span></div></div>
<p class="note">Maela is hunting. A saved change counts after about half a minute.</p>
<h3 class="sec t-section">Your plan</h3>
%s
<div class="tot"><span>Points after <b>0</b></span><span class="links"><span class="m-link">Clear plan</span><span class="m-link">Share plan</span></span></div>
<h3 class="sec t-section">Your road so far</h3>
<div class="rl">%s</div>
<div class="str"><span class="note">Your picks work at <b>3%%</b> of full strength. They grow every Level up to 200.</span><span class="t-label">Level 6</span>
<div class="m-bar thin"><i class="xp" style="width:3%%"></i></div></div>
<p class="note">Nothing taken yet changes a number. Steps lead to choices, and a choice changes how a skill works.</p>
<h3 class="sec t-section">Gates ahead</h3>
<div class="gates"><span>Next point</span><b>Level 7, about 6 to 8 min</b><span>Unspent points</span><b>3, about 0.35%% weaker</b>
<span>Vows</span><b>Level 30, 50, 200</b><span>Borrowed skills</span><b>0 of 2</b></div>
<div class="foot"><span class="m-link">Reset, free today</span><span class="m-link">How the Roads work</span></div>
''' % (plan_rows(d, g['vis']), road_rows(d, ['greater_mend', 'mend']))
    cfg = dict(center=(212, -52), hero='Maela', bg='bg-party.png', place='Meadowbrook Thicket', place_sub='Depth 3, the party is hunting', gold='5,200',
               heroes=[('Aldric', 'Level 6', 3), ('Brannoc', 'Level 6', 3), ('Maela', 'Level 6', 3), ('Tamsin', 'Level 6', 3)],
               headline='Maela has 3 points. The plan spends them on the way to Split Mending.', primary='Spend on plan, 3 points',
               countries={'restoration': (330, -170), 'shield': (-70, -200), 'destruction': (250, 110), 'sword': (-150, -96)},
               places=[(0, 18, 'ct', 'The Great Hearth'), (-33, 76, 'ct', 'The Havora crossing')],
               ring='greater_mend.x1', ring_dy=-4, card=card, card_at=(222, -236), key_html=key_html(True), side=side,
               overrides={'greater_mend.x1': (-10, 6, 'r')})
    page('early', cfg)

def adv_side(d, taken=False):
    if taken:
        plan = '<p class="note">No plan. Every point is spent. The next comes at <b>Level 61</b>.</p>'
    else:
        plan = plan_rows(d, None) + '<div class="tot"><span>Points after <b>0</b></span><span class="links"><span class="m-link">Clear plan</span><span class="m-link">Share plan</span></span></div>'
    changed = None
    if taken:
        changed = {'protective_ward': '<p><em>Quick Ward</em> <span class="ch">%s</span></p>' % E(d['by']['protective_ward.x2']['options'][0]['now'])}
    rows = road_rows(d, ['greater_mend', 'circle_of_renewal', 'spring_tide', 'green_sickness', 'protective_ward', 'mend'], fresh='protective_ward' if taken else None, changed=changed)
    lif = d['by']['vow.lifeline']
    return '''
<div class="band"><div class="st"><span class="t-label">Points</span><b>%d <small>to spend</small></b></div>
 <div class="st"><span class="t-label">Vows</span><b>1 <small>of 2, third at Level 200</small></b></div>
 <div class="sw"><span class="t-label">Auto-pick</span><span class="r-seg"><span>On</span><span class="on">Off</span></span></div></div>
<h3 class="sec t-section">Your plan</h3>
%s
<h3 class="sec t-section">Your road so far</h3>
<div class="rl">
<div class="rr">%s<div><b>Vow: Lifeline</b><p>%s</p></div><span class="k">vow 1 of 2</span></div>
<div class="rr">%s<div><b>Borrowed: Shelter</b><p>Shield town, full power</p></div><span class="k">1 of 2</span></div>
%s</div>
<div class="str"><span class="note">Picks work at <b>30%%</b> of full strength, growing to Level 200.</span>
<div class="m-bar thin"><i class="xp" style="width:30%%"></i></div></div>
<div class="gates"><span>Next point</span><b>Level 61, about 8 to 10 h</b></div>
<div class="foot"><span class="m-link">Reset, free today</span><span class="m-link">Saved builds</span><span class="m-link">How the Roads work</span></div>
''' % (d['points']['left'], plan, img('r-roads-key-vow-owned.png', 16, 16, ' style="width:calc(16*var(--ap));height:calc(16*var(--ap))"'), 'A low ally\'s next heal is instant and free',
       img('r-roads-plaque-shelter.png', 16, 16), rows)

ADV_OVR = {'greater_mend.x1': (-10, 7, 'r'), 'border.shield_restoration.town': (0, 9, 'ct')}

def advanced():
    d, g = load('advanced')
    x2 = d['by']['protective_ward.x2']
    ops = ''
    for o in x2['options']:
        tag = ''
        if o['suggested'] is True: tag += '<i>Recommended</i>'
        if o['id'] == 'quick_ward': tag += '<i class="pl">On your plan</i>'
        ops += '<div class="op%s"><div class="nm"><b>%s</b>%s</div><p>%s</p>%s</div>' % (' on' if o['id'] == 'quick_ward' else '', E(o['n']), tag, E(o['say']), nums(60, o['now'], o['full'], o['id'] == 'quick_ward'))
    card = ('<div class="tk"><span class="t-label">Choice</span><span class="t-label">Protective Ward</span></div><h4>Protective Ward, choice 2</h4>'
            '<p class="say">Choose 1 of 3 ways to change Protective Ward.</p>%s'
            '<div class="rt"><span>Cost</span><b>1 point</b><span>You have</span><b>1 point</b><span>Opens next</span><b>Tank\'s Ward, spare points</b></div>'
            '<div class="act"><span class="m-btn">Take Quick Ward</span><span class="m-link">Remove from plan</span></div>') % ops
    cfg = dict(center=(250, -58), hero='Maela', bg='bg-hearth.png', place='Havora', place_sub='In town, the party is resting', gold='1,284,600',
               heroes=[('Aldric', 'Level 60', 0), ('Brannoc', 'Level 60', 2), ('Maela', 'Level 60', 1), ('Tamsin', 'Level 60', 0)],
               headline='Maela has 1 point. Protective Ward\'s second choice is open.', primary='Spend on plan, 1 point',
               countries={'restoration': (300, -178), 'shield': (-70, -200), 'destruction': (250, 110), 'sword': (-150, -96)},
               places=[(0, 18, 'ct', 'The Great Hearth'), (-33, 76, 'ct', 'The Havora crossing')],
               ring='protective_ward.x2', ring_dy=-4, card=card, card_at=(553, -252), loc_left=True, key_html=key_html(False), side=adv_side(d),
               overrides=ADV_OVR, wm_off={'protective_ward.x2': (-9, -9)})
    page('advanced', cfg)

def taken():
    d, g = load('taken')
    b = d['before']['mods']['protective_ward']; a = d['grants']['mods']['protective_ward']
    cd0 = BASE['protective_ward']['cd'] * (1 + b.get('cdPm', 0) / 1000); cd1 = BASE['protective_ward']['cd'] * (1 + a.get('cdPm', 0) / 1000)
    sh0 = b.get('outPm', 0) / 10; sh1 = a.get('outPm', 0) / 10
    tk = ('<div class="tk"><span class="t-label">Taken just now</span><span class="t-label">1 point</span></div><h4>Quick Ward</h4>'
          '<p class="say">Protective Ward is ready again sooner, but the shield is weaker.</p>'
          '<div class="ba"><span>Ready again in</span><s>%.1f s</s><i>to</i><b>%.1f s</b><span>Shield on your tank</span><s>+%.1f%%</s><i>to</i><b class="lo">+%.1f%%</b>'
          '<span>Mana</span><s>25</s><i>to</i><b class="eq">25</b></div>'
          '<p class="new">New on the map: <b>Tank\'s Ward</b>, a bonus, and Protective Ward\'s <b>spare points</b>. Both take your next point at Level 61.</p>'
          '<div class="act"><span class="m-link">Undo is a reset, free today</span></div>') % (cd0, cd1, sh0, sh1)
    cfg = dict(center=(250, -58), hero='Maela', bg='bg-hearth.png', place='Havora', place_sub='In town, the party is resting', gold='1,284,600',
               heroes=[('Aldric', 'Level 60', 0), ('Brannoc', 'Level 60', 2), ('Maela', 'Level 60', 0), ('Tamsin', 'Level 60', 0)],
               headline='Quick Ward is Maela\'s. Protective Ward is ready %.1f s sooner.' % (cd0 - cd1), primary=None,
               countries={'restoration': (300, -178), 'shield': (-70, -200), 'destruction': (250, 110), 'sword': (-150, -96)},
               places=[(0, 18, 'ct', 'The Great Hearth'), (-33, 76, 'ct', 'The Havora crossing')],
               ring='protective_ward.x2', ring_dy=-4, taken=tk, taken_at=(553, -200), loc_left=True, key_html=key_html(False), side=adv_side(d, taken=True),
               overrides=ADV_OVR)
    page('taken', cfg)

def brannoc():
    d, g = load('brannoc')
    v = d['by']['border.sword_shield.vow']
    card = ('<div class="tk"><span class="t-label">Vow for two weapons</span><span class="t-label">Sword and Shield</span></div><h4>Off Tank</h4>'
            '<p class="say">A Vow gives you something strong and takes a little away. This one needs a choice in both Sword and Shield.</p>'
            '<div class="op on"><div class="nm"><b>What it does</b><i class="pl">On your plan</i></div><p>While enemies are taunted, you take less damage. In return, you deal a little less.</p>%s</div>'
            '<div class="rt"><span>Cost</span><b>1 point</b><span>Vow slot</span><b>2 of 2, open since Level 50</b><span>Needs</span><b style="grid-column:2/-1">a choice in Sword and in Shield. Brannoc has both.</b></div>'
            '<div class="act"><span class="m-btn">Swear Off Tank</span><span class="m-link">Remove from plan</span></div>') % nums(60, v['tipNow'], v['tipFull'])
    town = d['by']['border.sword_shield.town']
    side = '''
<div class="band"><div class="st"><span class="t-label">Points</span><b>2 <small>to spend</small></b></div>
 <div class="st"><span class="t-label">Vows</span><b>1 <small>of 2, third at Level 200</small></b></div>
 <div class="sw"><span class="t-label">Auto-pick</span><span class="r-seg"><span>On</span><span class="on">Off</span></span></div></div>
<h3 class="sec t-section">Your plan</h3>
%s
<div class="tot"><span>Points after <b>0</b></span><span class="links"><span class="m-link">Clear plan</span><span class="m-link">Share plan</span></span></div>
<h3 class="sec t-section">Your road so far</h3>
<div class="rl">
<div class="rr">%s<div><b>Vow: Last Stand</b><p>%s</p></div><span class="k">vow 1 of 2</span></div>
<div class="rr">%s<div><b>Borrowed: Turning Blow</b><p>Works from <em>Level 80</em>, at half power</p></div><span class="k">0 of 2</span></div>
<div class="rr">%s<div><b>Pressing Guard</b><p>%s</p></div><span class="k">two weapons</span></div>
%s</div>
<div class="str"><span class="note">Picks work at <b>30%%</b> of full strength, growing to Level 200.</span>
<div class="m-bar thin"><i class="xp" style="width:30%%"></i></div></div>
<div class="gates"><span>Next point</span><b>Level 61, about 8 to 10 h</b></div>
<div class="foot"><span class="m-link">Reset, free today</span><span class="m-link">Saved builds</span><span class="m-link">How the Roads work</span></div>
''' % (plan_rows(d, None),
       img('r-roads-key-vow-owned-shield.png', 16, 16, ' style="width:calc(16*var(--ap));height:calc(16*var(--ap))"'), 'Low on health, you take less damage',
       img('r-roads-plaque-turning_cut.png', 16, 16), img('r-roads-key-hybrid-owned.png', 16, 16, ' style="width:calc(16*var(--ap));height:calc(16*var(--ap))"'),
       'Sword and Shield together', road_rows(d, ['challenge', 'frost_slam', 'shelter', 'power_strike', 'flame_strike', 'mend']))
    cfg = dict(center=(-128, -150), hero='Brannoc', bg='bg-hearth.png', place='Havora', place_sub='In town, the party is resting', gold='1,284,600',
               heroes=[('Aldric', 'Level 60', 0), ('Brannoc', 'Level 60', 2), ('Maela', 'Level 60', 1), ('Tamsin', 'Level 60', 0)],
               headline='Brannoc has 2 points. The plan swears Off Tank, a second vow.', primary='Spend on plan, 2 points',
               countries={'shield': (70, -150), 'sword': (-250, -30), 'restoration': (170, -12)},
               places=[],
               ring='border.sword_shield.vow', ring_dy=-8, card=card, card_at=(45, -300), loc_left=True, key_html=key_html(False), side=side,
               overrides={}, wm_off={})
    page('brannoc', cfg)

if __name__ == '__main__':
    early(); advanced(); taken(); brannoc()
