# Generate app icon PNGs (Windows PowerShell 5.1 + System.Drawing)
# Run: powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
# Design (D): maze board, hero face badge at the start, pink rabbit badge at the goal.
# Uses the character art in assets/characters/src (transparent PNG).
Add-Type -AssemblyName System.Drawing

$root = Join-Path $PSScriptRoot '..'
$out = Join-Path $root 'assets\icons'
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
function Img($rel) { [System.Drawing.Image]::FromFile((Resolve-Path (Join-Path $root $rel)).Path) }

# draw a square crop (sx, sy, side) of an image clipped into a ringed circle
function Badge($g, $img, $sx, $sy, $side, $cx, $cy, $r, $ring, $fill) {
  $g.FillEllipse((Brush $ring), $cx - $r, $cy - $r, 2 * $r, 2 * $r)
  $ri = $r - 9
  $g.FillEllipse((Brush $fill), $cx - $ri, $cy - $ri, 2 * $ri, 2 * $ri)
  $clip = New-Object System.Drawing.Drawing2D.GraphicsPath
  $clip.AddEllipse([float]($cx - $ri), [float]($cy - $ri), [float](2 * $ri), [float](2 * $ri))
  $state = $g.Save()
  $g.SetClip($clip)
  $w = 2 * $ri * 1.02
  $dst = New-Object System.Drawing.RectangleF ([float]($cx - $w / 2)), ([float]($cy + $ri * 0.08 - $w / 2)), ([float]$w), ([float]$w)
  $src = New-Object System.Drawing.RectangleF ([float]$sx), ([float]$sy), ([float]$side), ([float]$side)
  $g.DrawImage($img, $dst, $src, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Restore($state)
}

$girl = Img 'assets\characters\src\girl-full.png'
$rabbit = Img 'assets\characters\src\rabbit.png'

function Draw($size, $file) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.PixelOffsetMode = 'HighQuality'
  $g.ScaleTransform($size / 512, $size / 512)

  # sky and hills
  $g.Clear((Hex '#bfe6ff'))
  $g.FillEllipse((Brush '#8fd98a'), -160, 390, 560, 300)
  $g.FillEllipse((Brush '#6cc56f'), 170, 420, 560, 300)

  # maze board: bush frame + cream path
  $g.FillPath((Brush '#3f9a4c'), (RoundRect 46 60 420 420 60))
  $g.FillPath((Brush '#6cc56f'), (RoundRect 46 46 420 420 60))
  $g.FillPath((Brush '#fff7e0'), (RoundRect 74 74 364 364 40))

  # inner walls
  $wall = Pen '#6cc56f' 28
  $g.DrawLine($wall, 74, 196, 300, 196)
  $g.DrawLine($wall, 300, 196, 300, 304)
  $g.DrawLine($wall, 196, 304, 438, 304)
  $g.DrawLine($wall, 196, 304, 196, 372)

  # footprints
  $foot = Brush '#ffb3c0'
  foreach ($p in @(@(244, 135), @(300, 135), @(372, 135), @(372, 196), @(372, 250), @(250, 250))) {
    $g.FillEllipse($foot, $p[0] - 11, $p[1] - 14, 22, 28)
  }

  # hero face at the start, rabbit at the goal
  Badge $g $girl 60 70 880 140 138 78 '#ff6f86' '#bfe6ff'
  Badge $g $rabbit 60 90 880 366 366 78 '#ff6f86' '#fff1c2'

  $g.Dispose()
  $bmp.Save((Join-Path $out $file), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

Draw 180 'apple-touch-icon.png'
Draw 192 'icon-192.png'
Draw 512 'icon-512.png'
$girl.Dispose(); $rabbit.Dispose()
Write-Output "icons written to $out"
