Add-Type -AssemblyName System.Drawing
Set-Location $PSScriptRoot
$b=New-Object Drawing.Bitmap 1500,1330;$g=[Drawing.Graphics]::FromImage($b);$g.Clear([Drawing.ColorTranslator]::FromHtml('#14161a'))
$g.InterpolationMode='NearestNeighbor';$g.PixelOffsetMode='Half';$g.TextRenderingHint='AntiAliasGridFit'
$f=New-Object Drawing.Font 'Segoe UI',11;$h=New-Object Drawing.Font 'Segoe UI',15,([Drawing.FontStyle]::Bold);$iv=New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#e2d9c5'));$br=New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#b59658'))
function Put($p,$x,$y,$s,$t){$i=[Drawing.Image]::FromFile((Join-Path $PSScriptRoot $p));$g.DrawImage($i,(New-Object Drawing.Rectangle $x,$y,($i.Width*$s),($i.Height*$s)));if($t){$g.DrawString($t,$f,$iv,$x,($y+$i.Height*$s+4))};$i.Dispose()}
$g.DrawString('Picks',$h,$br,20,12)
Put 'picks/medallion-96.png' 24 50 4 'Medallion 96x96'
Put 'picks/socket-rest-22.png' 450 50 6 'Supply socket, rest'; Put 'picks/socket-low-22.png' 620 50 6 'Supply socket, low'; Put 'picks/coin-12.png' 800 50 6 'Coin 12x12'
Put 'picks/coal-left-48x24.png' 450 260 6 'Coals, left corner'; Put 'picks/coal-mid-32x24.png' 770 260 6 'Coals, middle'; Put 'picks/coal-right-48x24.png' 990 260 6 'Coals, right corner'
$g.DrawString('At 2x, the size they show in the game',$h,$br,20,480)
Put 'picks/medallion-96.png' 24 516 2 $null; for($k=0;$k -lt 4;$k++){$n=if($k -eq 1){'low'}else{'rest'};Put "picks/socket-$n-22.png" (240+$k*50) 590 2 $null}; Put 'picks/coin-12.png' 414 610 2 $null; Put 'coal-strip-preview.png' 500 640 2 'Coal strip: left corner, five middle pieces, right corner'
$g.DrawString('All takes',$h,$br,20,730)
Put 'medallion/medallion-01.png' 24 766 2 'medallion 01'; Put 'medallion/medallion-02-snapped.png' 240 766 2 '02 (pick)'; Put 'medallion/medallion-03.png' 456 766 2 '03'; Put 'medallion/medallion-04-snapped.png' 672 766 2 '04'
$x=900;foreach($n in '01','02','03','04','05'){Put "socket-rest/socket-rest-$n.png" $x 766 4 "socket $n";$x+=116}
$x=900;foreach($n in '04','05'){Put "socket-low/socket-low-$n.png" $x 890 4 "low $n";$x+=116};foreach($n in '01','02','03'){Put "coin/coin-$n.png" $x 890 4 "coin $n";$x+=90}
$y=1020;foreach($a in 'coal-left','coal-right'){$x=24;foreach($n in '01','02','03'){Put "$a/$a-$n.png" $x $y 4 "$a $n";$x+=220};$y+=140}
$x=720;foreach($n in '01','02','03'){Put "coal-mid/coal-mid-$n.png" $x 1020 4 "coal-mid $n";$x+=150}
$b.Save((Join-Path $PSScriptRoot 'contact-sheet.png'));$g.Dispose();$b.Dispose()
