# powershell -File sheet.ps1 : raw/*.png at 4x on parchment with their names, and size and transparency facts
Add-Type -AssemblyName System.Drawing
$raw = Join-Path $PSScriptRoot 'raw'
$fs = @(Get-ChildItem $raw -Filter *.png | Where-Object { $_.Name -ne 'sheet.png' } | Sort-Object Name)
$C = 6; $W = 240; $H = 256
$s = New-Object Drawing.Bitmap ($C * $W), ([int][Math]::Ceiling($fs.Count / $C) * $H)
$g = [Drawing.Graphics]::FromImage($s); $g.Clear([Drawing.ColorTranslator]::FromHtml('#cdb88d'))
$g.InterpolationMode = 'NearestNeighbor'; $g.PixelOffsetMode = 'Half'
$font = New-Object Drawing.Font 'Segoe UI', 11; $ink = New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#2c180d'))
for ($i = 0; $i -lt $fs.Count; $i++) {
  $m = New-Object Drawing.Bitmap $fs[$i].FullName; $x = ($i % $C) * $W; $y = [Math]::Floor($i / $C) * $H
  $clear = 0; $half = 0
  for ($a = 0; $a -lt $m.Width; $a++) { for ($b = 0; $b -lt $m.Height; $b++) { $p = $m.GetPixel($a, $b).A; if ($p -eq 0) { $clear++ } elseif ($p -lt 255) { $half++ } } }
  $g.DrawImage($m, (New-Object Drawing.Rectangle ($x + 8), ($y + 4), ($m.Width * 4), ($m.Height * 4)))
  $g.DrawString($fs[$i].BaseName, $font, $ink, ($x + 8), ($y + 230))
  '{0} {1}x{2} clear {3}% half {4}' -f $fs[$i].BaseName, $m.Width, $m.Height, [int](100 * $clear / ($m.Width * $m.Height)), $half
  $m.Dispose()
}
$s.Save((Join-Path $raw 'sheet.png')); $g.Dispose(); $s.Dispose()
