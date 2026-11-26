# Generate app icon PNGs (Windows PowerShell 5.1 + System.Drawing)
# Run: powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot '..\assets\icons'
New-Item -ItemType Directory -Force $out | Out-Null

function Hex($h) { [System.Drawing.ColorTranslator]::FromHtml($h) }
function Brush($h) { New-Object System.Drawing.SolidBrush (Hex $h) }
function Pen($h, $w) {
  $p = New-Object System.Drawing.Pen (Hex $h), $w
  $p.StartCap = 'Round'; $p.EndCap = 'Round'; $p.LineJoin = 'Round'
  return $p
}
function RoundRect($x, $y, $w, $h, $r) {
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $gp.AddArc($x, $y, $d, $d, 180, 90)
  $gp.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $gp.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $gp.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $gp.CloseFigure()
  return $gp
}
function StarPoints($cx, $cy, $outerR, $innerR) {
  $pts = @()
  for ($i = 0; $i -lt 10; $i++) {
    $a = (-90 + $i * 36) * [Math]::PI / 180
    $rr = if ($i % 2) { $innerR } else { $outerR }
    $pts += New-Object System.Drawing.PointF ([float]($cx + $rr * [Math]::Cos($a))), ([float]($cy + $rr * [Math]::Sin($a)))
  }
  return ,$pts
}

function Draw($size, $file) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.ScaleTransform($size / 512, $size / 512)

  # sky and hills
  $g.Clear((Hex '#bfe6ff'))
  $g.FillEllipse((Brush '#8fd98a'), -160, 380, 560, 300)
  $g.FillEllipse((Brush '#6cc56f'), 170, 410, 560, 300)

  # maze board: bush frame + cream path
  $g.FillPath((Brush '#3f9a4c'), (RoundRect 74 86 364 364 56))
  $g.FillPath((Brush '#6cc56f'), (RoundRect 74 74 364 364 56))
  $g.FillPath((Brush '#fff7e0'), (RoundRect 100 100 312 312 36))

  # inner walls
  $wall = Pen '#6cc56f' 26
  $g.DrawLine($wall, 100, 204, 300, 204)
  $g.DrawLine($wall, 300, 204, 300, 300)
  $g.DrawLine($wall, 204, 300, 412, 300)
  $g.DrawLine($wall, 204, 300, 204, 360)

  # footprints
  $foot = Brush '#ffb3c0'
  foreach ($p in @(@(200, 152), @(250, 152), @(356, 152), @(356, 210), @(356, 252), @(250, 252))) {
    $g.FillEllipse($foot, $p[0] - 10, $p[1] - 13, 20, 26)
  }

  # hero face (coral border)
  $g.FillEllipse((Brush '#ff6f86'), 104, 100, 104, 104)
  $g.FillEllipse((Brush '#ffdcc4'), 114, 110, 84, 84)
  $g.FillPie((Brush '#5b3a29'), 114, 110, 84, 84, 180, 180)
  $g.FillEllipse((Brush '#ffdcc4'), 120, 140, 72, 52)
  $g.FillEllipse((Brush '#3a2a2a'), 138, 152, 9, 12)
  $g.FillEllipse((Brush '#3a2a2a'), 165, 152, 9, 12)
  $g.DrawArc((Pen '#e5576f' 5), 142, 160, 28, 18, 20, 140)

  # goal star
  $g.FillPolygon((Brush '#ffc93c'), (StarPoints 358 360 44 20))

  $g.Dispose()
  $bmp.Save((Join-Path $out $file), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

Draw 180 'apple-touch-icon.png'
Draw 192 'icon-192.png'
Draw 512 'icon-512.png'
Write-Output "icons written to $out"
