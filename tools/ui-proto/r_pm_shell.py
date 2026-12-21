# Shared shell for R-party, R-return and R-map: page head, the world, the place banner and the labelled menu.
# Every size is a whole number of art px (--ap) or a type role from materials.css. Palette colors only (materials.css vars).
A = '../../../assets/icons-bundle/pixel/'

SHELL_CSS = r"""
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%;overflow:hidden;background:var(--void);-webkit-font-smoothing:antialiased;font-family:var(--sans);color:var(--bone0)}
img{image-rendering:pixelated}
button{font:inherit;background:none;border:0;color:inherit}
.world{position:absolute;inset:0;background:url(img/%BG%-1920.png) 0 0/1920px 1080px;image-rendering:pixelated}
@media (min-width:2400px){.world{background-image:url(img/%BG%-2560.png);background-size:2560px 1440px}}
.num{font-variant-numeric:lining-nums tabular-nums}
/* the place banner, menu, purse, plate and chat come from shell.js (shell pass, Dec 21) */
/* window anatomy */
.win{position:absolute;left:var(--sh-left);right:var(--sh-right);top:var(--sh-top);bottom:var(--sh-bottom);display:flex;flex-direction:column;padding:calc(3*var(--ap)) calc(7*var(--ap)) calc(4*var(--ap))}
.wline{display:flex;align-items:center;gap:calc(6*var(--ap));padding:calc(3*var(--ap)) 0}
.wline .t-headline{flex:1}
/* an iron select: a recessed field with a cut caret */
.sel{display:flex;align-items:center;justify-content:space-between;gap:calc(3*var(--ap));border:calc(2*var(--ap)) solid transparent;border-image:url(img/m-input.png) 4 fill / calc(2*var(--ap)) stretch;
  padding:calc(1*var(--ap)) calc(3*var(--ap)) calc(1*var(--ap)) calc(4*var(--ap));font:600 var(--t-row)/1.25 var(--sans);color:var(--bone1);white-space:nowrap;min-width:0}
.sel::after{content:"";flex:none;width:0;height:0;border-left:calc(3*var(--ap)) solid transparent;border-right:calc(3*var(--ap)) solid transparent;border-top:calc(3*var(--ap)) solid var(--stone4)}
.step{display:inline-flex;align-items:center;border:calc(2*var(--ap)) solid transparent;border-image:url(img/m-input.png) 4 fill / calc(2*var(--ap)) stretch}
.step i{font:700 var(--t-row)/1 var(--sans);font-style:normal;color:var(--stone4);padding:calc(1*var(--ap)) calc(3*var(--ap))}
.step b{font:700 var(--t-row)/1.25 var(--sans);color:var(--bone1);padding:0 calc(2*var(--ap));font-variant-numeric:lining-nums tabular-nums;white-space:nowrap}
.m-btn.sm{padding:calc(2*var(--ap)) calc(5*var(--ap)) calc(3*var(--ap));font-size:var(--t-label)}
.annot{position:absolute;z-index:20;background:var(--torch1);color:var(--void);font:700 var(--t-meta)/1.3 var(--sans);padding:calc(2*var(--ap)) calc(4*var(--ap));
  box-shadow:0 0 0 var(--ap) var(--void),calc(2*var(--ap)) calc(2*var(--ap)) 0 var(--void);max-width:calc(190*var(--ap))}
.annot b{font-weight:800;letter-spacing:.04em}
"""

MENU = [('ic-map', 'Hunts'), ('ic-party', 'Party'), ('ic-bag', 'Inventory'), ('ic-hero', 'Character'), ('ic-work', 'Work'),
        ('ic-town', 'Town'), ('ic-book', 'Social'), ('ic-menu', 'Menu')]

def page(title, bg, css, body, script=''):
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>{title}</title>
<link rel="stylesheet" href="materials.css">
<link rel="stylesheet" href="shell.css">
<style>{SHELL_CSS.replace('%BG%', bg)}
{css}</style></head>
<body>
<div class="world"></div>
{body}
{script}
</body></html>"""

def shell(**a):
    """The one shell (docs/design/ui-overhaul/shell.js): top menu, place banner, purse, party plate, chat."""
    attrs = ' '.join(f'data-{k}="{v}"' for k, v in a.items())
    return f'<script src="shell.js" {attrs}></script>'

def socket(icon, cls='', n=None, alt=''):
    nn = f'<span class="n">{n}</span>' if n is not None else ''
    im = f'<img src="{A}{icon}" alt="{alt}">' if icon else ''
    return f'<div class="m-socket {cls}">{im}{nn}</div>'

def seg(opts, on, cls=''):
    return f'<span class="r-seg {cls}">' + ''.join(f'<span class="{"on" if o == on else ""}">{o}</span>' for o in opts) + '</span>'
