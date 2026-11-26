# Cut a character "parts sheet" PNG into separate transparent PNG files.
# - Background: transparent pixels, or near-white pixels connected to the image border (flood fill).
#   Enclosed white areas (eye highlights, polka dots) are kept.
# - Edge pixels are cleaned against the outline color so no white halo remains.
# - Each separate blob (connected component) becomes one part, in reading order (top->bottom, left->right).
#
# Usage:
#   powershell -File tools/cut-parts.ps1 -In assets/characters/src/girl-parts.png -OutDir out -Names a,b,c -Outline 23406e -Scale 0.6
#   (without -Names it only prints the blobs it found)
#   -Hole name:x,y  makes the skin-colored region around (x,y) of part "name" transparent (photo window), saved as name-frame.png
param(
  [string]$In,
  [string]$OutDir = '.',
  [string]$Names = '',
  [string]$Outline = '23406e',
  [double]$Scale = 1.0,
  [int]$MinArea = 3000,
  [string]$Hole = ''
)
$ErrorActionPreference = 'Stop'
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class PartCutter {
  public int W, H;
  public byte[] Px;            // BGRA
  public int[] Label;          // 0 = background, >0 component id
  public List<int[]> Boxes = new List<int[]>(); // x0,y0,x1,y1,area,id
  public bool HadAlpha;

  public PartCutter(string path) {
    using (var src = new Bitmap(path)) {
      W = src.Width; H = src.Height;
      using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb)) {
        using (var g = Graphics.FromImage(bmp)) { g.DrawImage(src, 0, 0, W, H); }
        var d = bmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        Px = new byte[W * H * 4];
        Marshal.Copy(d.Scan0, Px, 0, Px.Length);
        bmp.UnlockBits(d);
      }
    }
  }

  bool NearWhite(int i) {
    int b = Px[i * 4], g = Px[i * 4 + 1], r = Px[i * 4 + 2];
    return Math.Min(r, Math.Min(g, b)) > 232 && Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b)) < 18;
  }

  public void RemoveBackground(int oR, int oG, int oB) {
    int n = W * H;
    var bg = new bool[n];
    int transparentCorners = 0;
    int[] corners = { 0, W - 1, (H - 1) * W, n - 1 };
    foreach (int c in corners) if (Px[c * 4 + 3] < 16) transparentCorners++;
    HadAlpha = transparentCorners >= 3;
    if (HadAlpha) {
      for (int i = 0; i < n; i++) bg[i] = Px[i * 4 + 3] < 16;
    } else {
      var q = new Queue<int>();
      for (int x = 0; x < W; x++) { q.Enqueue(x); q.Enqueue((H - 1) * W + x); }
      for (int y = 0; y < H; y++) { q.Enqueue(y * W); q.Enqueue(y * W + W - 1); }
      while (q.Count > 0) {
        int i = q.Dequeue();
        if (bg[i] || !NearWhite(i)) continue;
        bg[i] = true;
        int x = i % W, y = i / W;
        if (x > 0) q.Enqueue(i - 1);
        if (x < W - 1) q.Enqueue(i + 1);
        if (y > 0) q.Enqueue(i - W);
        if (y < H - 1) q.Enqueue(i + W);
      }
      // clean the anti-aliased edge band (within 3px of background) against the outline color
      var dist = new int[n];
      for (int i = 0; i < n; i++) dist[i] = bg[i] ? 0 : 99;
      for (int pass = 0; pass < 3; pass++) {
        var next = (int[])dist.Clone();
        for (int i = 0; i < n; i++) {
          if (dist[i] != 99) continue;
          int x = i % W, y = i / W;
          if ((x > 0 && dist[i - 1] == pass) || (x < W - 1 && dist[i + 1] == pass) ||
              (y > 0 && dist[i - W] == pass) || (y < H - 1 && dist[i + W] == pass)) next[i] = pass + 1;
        }
        dist = next;
      }
      int[] oc = { oB, oG, oR };
      for (int i = 0; i < n; i++) {
        if (bg[i]) { Px[i * 4 + 3] = 0; continue; }
        if (dist[i] > 3) continue;
        double a = 0;
        for (int c = 0; c < 3; c++) {
          double span = 255 - oc[c];
          if (span < 60) continue;
          a = Math.Max(a, (255 - Px[i * 4 + c]) / span);
        }
        if (a >= 1) continue;
        Px[i * 4] = (byte)oB; Px[i * 4 + 1] = (byte)oG; Px[i * 4 + 2] = (byte)oR;
        Px[i * 4 + 3] = (byte)Math.Round(255 * Math.Max(0, a));
      }
    }
  }

  public void FindParts(int minArea) {
    int n = W * H;
    Label = new int[n];
    int id = 0;
    var st = new Stack<int>();
    for (int s = 0; s < n; s++) {
      if (Label[s] != 0 || Px[s * 4 + 3] < 40) continue;
      id++;
      int x0 = W, y0 = H, x1 = 0, y1 = 0, area = 0;
      st.Push(s); Label[s] = id;
      while (st.Count > 0) {
        int i = st.Pop();
        int x = i % W, y = i / W;
        area++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
          int nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          int j = ny * W + nx;
          if (Label[j] != 0 || Px[j * 4 + 3] < 40) continue;
          Label[j] = id; st.Push(j);
        }
      }
      if (area >= minArea) Boxes.Add(new int[] { x0, y0, x1, y1, area, id });
    }
    // reading order: rows by vertical overlap, then left to right
    Boxes.Sort((a, b) => {
      bool sameRow = a[1] < b[3] && b[1] < a[3];
      if (sameRow) return a[0].CompareTo(b[0]);
      return a[1].CompareTo(b[1]);
    });
  }

  // make the region of light skin-like pixels reachable from (sx,sy) transparent (photo window)
  public void Hole(int sx, int sy) {
    int n = W * H;
    int s = sy * W + sx;
    int r0 = Px[s * 4 + 2], g0 = Px[s * 4 + 1], b0 = Px[s * 4];
    var seen = new bool[n];
    var q = new Queue<int>();
    q.Enqueue(s);
    while (q.Count > 0) {
      int i = q.Dequeue();
      if (seen[i]) continue;
      int dr = Px[i * 4 + 2] - r0, dg = Px[i * 4 + 1] - g0, db = Px[i * 4] - b0;
      if (Px[i * 4 + 3] < 200 || dr * dr + dg * dg + db * db > 40 * 40) continue;
      seen[i] = true;
      Px[i * 4 + 3] = 0;
      int x = i % W, y = i / W;
      if (x > 0) q.Enqueue(i - 1);
      if (x < W - 1) q.Enqueue(i + 1);
      if (y > 0) q.Enqueue(i - W);
      if (y < H - 1) q.Enqueue(i + W);
    }
  }

  public void Save(int[] box, string path, double scale, int pad) {
    int x0 = Math.Max(0, box[0] - pad), y0 = Math.Max(0, box[1] - pad);
    int x1 = Math.Min(W - 1, box[2] + pad), y1 = Math.Min(H - 1, box[3] + pad);
    int w = x1 - x0 + 1, h = y1 - y0 + 1;
    using (var crop = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
      var d = crop.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
      var buf = new byte[w * h * 4];
      for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
        int si = (y0 + y) * W + (x0 + x), di = (y * w + x) * 4;
        bool mine = Label[si] == box[5] || Px[si * 4 + 3] < 40;
        if (!mine) continue;
        for (int c = 0; c < 4; c++) buf[di + c] = Px[si * 4 + c];
      }
      Marshal.Copy(buf, 0, d.Scan0, buf.Length);
      crop.UnlockBits(d);
      int sw = Math.Max(1, (int)Math.Round(w * scale)), sh = Math.Max(1, (int)Math.Round(h * scale));
      using (var outBmp = new Bitmap(sw, sh, PixelFormat.Format32bppArgb)) {
        using (var g = Graphics.FromImage(outBmp)) {
          g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
          g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
          g.CompositingMode = System.Drawing.Drawing2D.CompositingMode.SourceCopy;
          using (var ia = new ImageAttributes()) {
            ia.SetWrapMode(System.Drawing.Drawing2D.WrapMode.TileFlipXY);
            g.DrawImage(crop, new Rectangle(0, 0, sw, sh), 0, 0, w, h, GraphicsUnit.Pixel, ia);
          }
        }
        outBmp.Save(path, ImageFormat.Png);
      }
    }
  }
}
'@

$List = @($Names.Split(",") | Where-Object { $_ -ne "" })
$inPath = (Resolve-Path $In).Path
$oR = [Convert]::ToInt32($Outline.Substring(0, 2), 16)
$oG = [Convert]::ToInt32($Outline.Substring(2, 2), 16)
$oB = [Convert]::ToInt32($Outline.Substring(4, 2), 16)
$pc = New-Object PartCutter $inPath
$pc.RemoveBackground($oR, $oG, $oB)
$pc.FindParts($MinArea)
Write-Output ("image {0}x{1}  transparent-input={2}  parts={3}" -f $pc.W, $pc.H, $pc.HadAlpha, $pc.Boxes.Count)
$pad = 2
for ($k = 0; $k -lt $pc.Boxes.Count; $k++) {
  $b = $pc.Boxes[$k]
  $name = if ($k -lt $List.Count) { $List[$k] } else { '' }
  Write-Output ("  [{0}] {1,-14} x={2}..{3} y={4}..{5} area={6}" -f $k, $name, $b[0], $b[2], $b[1], $b[3], $b[4])
}
if ($List.Count -gt 0) {
  if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Force $OutDir | Out-Null }
  $outAbs = (Resolve-Path $OutDir).Path
  for ($k = 0; $k -lt [Math]::Min($List.Count, $pc.Boxes.Count); $k++) {
    if ($List[$k] -eq '-' ) { continue }
    $pc.Save($pc.Boxes[$k], (Join-Path $outAbs ($List[$k] + '.png')), $Scale, $pad)
  }
  if ($Hole -ne '') {
    $hn, $hxy = $Hole.Split(':')
    $hx, $hy = $hxy.Split(',')
    $idx = [Array]::IndexOf($List, $hn)
    $pc.Hole([int]$hx, [int]$hy)
    $pc.Save($pc.Boxes[$idx], (Join-Path $outAbs ($hn + '-frame.png')), $Scale, $pad)
  }
  Write-Output "saved to $outAbs"
}
