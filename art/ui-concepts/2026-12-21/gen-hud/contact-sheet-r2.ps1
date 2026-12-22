Add-Type -AssemblyName System.Drawing
$r=$PSScriptRoot;$b=New-Object Drawing.Bitmap 1720,1960;$g=[Drawing.Graphics]::FromImage($b);$g.Clear([Drawing.ColorTranslator]::FromHtml('#14161a'))
$g.InterpolationMode='NearestNeighbor';$g.PixelOffsetMode='Half';$g.TextRenderingHint='AntiAliasGridFit'
$f=New-Object Drawing.Font 'Segoe UI',12;$h=New-Object Drawing.Font 'Segoe UI',16,([Drawing.FontStyle]::Bold);$iv=New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#e2d9c5'));$br=New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#b59658'))
function Put($p,$x,$y,$s,$t){$i=[Drawing.Image]::FromFile((Join-Path $r $p));$g.DrawImage($i,(New-Object Drawing.Rectangle $x,$y,($i.Width*$s),($i.Height*$s)));if($t){$g.DrawString($t,$f,$iv,$x,($y+$i.Height*$s+2))};$i.Dispose()}
function Lv($x,$y){$p=New-Object Drawing.Drawing2D.GraphicsPath;$sf=New-Object Drawing.StringFormat;$sf.Alignment='Center';$p.AddString('42',(New-Object Drawing.FontFamily 'Georgia'),1,32,(New-Object Drawing.PointF ($x+100),($y+62)),$sf);$g.SmoothingMode='AntiAlias';$g.DrawPath((New-Object Drawing.Pen ([Drawing.ColorTranslator]::FromHtml('#050607')),4),$p);$g.FillPath((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#ffe9b8'))),$p);$g.SmoothingMode='None'}
$g.DrawString('For comparison',$h,$br,20,10)
Put 'guide/medallion-script-100.png' 20 46 4 'Script-drawn medallion (the one you liked)';Put 'picks/medallion-96.png' 448 54 4 'Round one pick'
$g.DrawString('My two picks',$h,$br,860,10);Put 'medallion-r2/e1.png' 860 46 4 'Pick A: E1, big blaze in hammered steel';Put 'medallion-r2/c1.png' 1290 46 4 'Pick B: C1, heavy bronze'
$g.DrawString('All eight new takes',$h,$br,20,490)
$n=[ordered]@{a1='A1: steel, four clasps';a2='A2: steel, leaning fire';b1='B1: eight clasps and rivets';c1='C1: heavy bronze';d1='D1: stone, brick arch';d2='D2: stone, keystone arch';e1='E1: steel, big blaze';e2='E2: steel, tall flames'}
$k=0;foreach($e in $n.Keys){Put "medallion-r2/$e.png" (20+($k%4)*428) (526+[math]::Floor($k/4)*440) 4 $n[$e];$k++}
$g.DrawString('At game size with sample health, mana, experience and Level drawn on top',$h,$br,20,1416)
$k=0;foreach($e in $n.Keys){$x=20+($k%5)*340;$y=1454+[math]::Floor($k/5)*246;Put "medallion-r2/live-$e.png" $x $y 2 $e.ToUpper();Lv $x $y;$k++}
$x=20+3*340;$y=1454+246;Put 'guide/medallion-script-100.png' $x $y 2 'Script';Lv $x $y
$b.Save((Join-Path $r 'medallion-r2/contact-sheet.png'));$g.Dispose();$b.Dispose()
