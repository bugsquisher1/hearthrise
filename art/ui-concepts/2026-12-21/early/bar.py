"""Writes early/bar.js and early/bar.css: the approved action bar (version A, Refined), copied unchanged from the action bar thread's branch.
Only three things differ: names already used by this page get a trailing _b, its heroes keep this page's party rules, and a lock reads the skill when this page gives one (the first hunt ends at Level 5 with Melee 4)."""
import os, re, base64, subprocess
here = os.path.dirname(os.path.abspath(__file__)); REF = '7b8690350'; D = 'art/ui-concepts/2026-12-21/action-bar/'
if os.path.exists(os.path.join(here, 'bar.js')) and subprocess.run(['git', 'cat-file', '-e', REF], cwd=here, capture_output=True).returncode: pass
else:
    rd = lambda f: subprocess.run(['git', 'show', REF + ':' + D + f], cwd=here, capture_output=True, check=True).stdout
    icons = '{' + ','.join("%s:'data:image/png;base64,%s'" % (n, base64.b64encode(rd('icons/' + n + '.png')).decode()) for n in ('challenge', 'parry', 'greater_mend', 'precision_shot', 'hunters_mark')) + '}'
    js = rd('bar-data.js').decode() + 'const NEW_ICON=' + icons + ';\n' + rd('bar.js').decode() + rd('extras.js').decode() + rd('early.js').decode()
    names = lambda t: set(re.findall(r'^(?:let|const|function)\s+(\w+)', t, re.M)) | set(re.findall(r'[;,}]\s*(?:let|const)\s+(\w+0)=', t))
    mine = ''.join(open(os.path.join(here, f)).read() for f in ('early.js', 'more.js', 'town.js'))
    for n in sorted(names(js)):
        if re.search(r'(?:^|[;{}\s])(?:let|const|function)\s+%s\b' % n, mine) or re.search(r'(?:let|const) [^;=]*=[^;]*,%s=' % n, mine): js = re.sub(r'(?<![\w.\'])%s\b(?!:)' % n, n + '_b', js); print('renamed', n)
    a = 'applyParty=function(){SC.awayH=[];SC.recruits=false};'; assert a in js; js = js.replace(a, 'const applyParty_b=applyParty;applyParty=function(){SC.awayH=[];applyParty_b()};')
    a = 'n[1]>h.lv?'; assert a in js; js = js.replace(a, 'n[1]>(h.sk||h.lv)?')
    for a, b in (('left=n-h.lv', 'left=n-(h.sk||h.lv)'), ("' Level',h.lv)", "' Level',h.sk||h.lv)"),
        # attacks follow the role, so a recruit given another weapon fights with it
        ("if(h.k==='tamsin'){if(r&&", "if(h.role==='Ranger'){if(r&&"), ("else if(h.k==='maela'){fx.push({k:'bolt'", "else if(/Healer|Mage/.test(h.role)){fx.push({k:'bolt'")): assert a in js; js = js.replace(a, b)
    open(os.path.join(here, 'bar.js'), 'w').write('/* Made by bar.py from ' + D + ' at ' + REF + ' (the approved bar, version A). Do not edit. */\n' + js)
    open(os.path.join(here, 'bar.css'), 'w').write(rd('bar.css').decode() + rd('early.css').decode())
