# Renders the MAXX Moto icon set used by index.html (favicon + apple-touch-icon).
# The artwork mirrors the header wordmark (.maxx-mark in src/styles.css):
# black rounded tile, heavy italic "MAX" in white, "X" in brand red, white
# underline, small red "///" accent bottom-right. The 16/32 px favicons use the
# simplified master (no underline/accent) because that detail turns to mush.
#
# Run: powershell -ExecutionPolicy Bypass -File scripts/make-brand-assets.ps1
Add-Type -AssemblyName System.Drawing

$root   = Split-Path -Parent $PSScriptRoot
$public = Join-Path $root 'public'
if (-not (Test-Path $public)) { New-Item -ItemType Directory -Path $public | Out-Null }

$BLACK = [System.Drawing.Color]::FromArgb(255, 5, 5, 5)
$RED   = [System.Drawing.Color]::FromArgb(255, 237, 16, 24)

# Parallelogram used for the underline and the "///" accent.
function Add-SkewedBar {
  param($Graphics, [double]$X, [double]$Y, [double]$W, [double]$H, [double]$Deg, $Brush)
  $dx = [Math]::Tan([Math]::PI * $Deg / 180) * $H
  $pts = @(
    [System.Drawing.PointF]::new([float]$X, [float]$Y),
    [System.Drawing.PointF]::new([float]($X + $W), [float]$Y),
    [System.Drawing.PointF]::new([float]($X + $W - $dx), [float]($Y + $H)),
    [System.Drawing.PointF]::new([float]($X - $dx), [float]($Y + $H))
  )
  $Graphics.FillPolygon($Brush, $pts)
}

# Draws the mark in a 512x512 design space, supersampled 4x (2048 px master).
# -Simple drops the underline + accent and enlarges the letters, which is what
# survives a 16-32 px favicon.
function New-MaxxMaster {
  param([switch]$Simple)

  $SS = 4.0
  $DS = 512.0
  $bmp = New-Object System.Drawing.Bitmap(($DS * $SS), ($DS * $SS), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.SmoothingMode     = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

  # 1. black rounded tile (full bleed; iOS/Android mask their own corners)
  $g.ScaleTransform($SS, $SS)
  $r = 96.0
  $d = $r * 2
  $tile = New-Object System.Drawing.Drawing2D.GraphicsPath
  $tile.AddArc(0, 0, $d, $d, 180, 90)
  $tile.AddArc($DS - $d, 0, $d, $d, 270, 90)
  $tile.AddArc($DS - $d, $DS - $d, $d, $d, 0, 90)
  $tile.AddArc(0, $DS - $d, $d, $d, 90, 90)
  $tile.CloseFigure()
  $g.FillPath((New-Object System.Drawing.SolidBrush $BLACK), $tile)

  # 2. world transform: uniform scale + skewX(-5deg), as the wordmark uses
  $g.ResetTransform()
  $world = New-Object System.Drawing.Drawing2D.Matrix
  $world.Scale($SS, $SS)
  $skew = New-Object System.Drawing.Drawing2D.Matrix
  $skew.Shear(-[Math]::Tan([Math]::PI * 5 / 180), 0)
  $world.Multiply($skew, [System.Drawing.Drawing2D.MatrixOrder]::Append)
  $g.Transform = $world

  $family = 'Arial Black'
  if (-not ([System.Drawing.FontFamily]::Families.Name -contains $family)) { $family = 'Arial' }
  # 3. auto-fit "MAXX" to the available width
  $fmt = [System.Drawing.StringFormat]::GenericTypographic
  $targetW = if ($Simple) { 416.0 } else { 400.0 }
  $probe = New-Object System.Drawing.Font($family, 100.0, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $w100 = $g.MeasureString('MAXX', $probe, [System.Drawing.PointF]::new(0, 0), $fmt).Width
  $fontSize = [Math]::Round(100.0 * $targetW / $w100, 2)
  $probe.Dispose()

  $font = New-Object System.Drawing.Font($family, $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $mMax = $g.MeasureString('MAX', $font, [System.Drawing.PointF]::new(0, 0), $fmt)
  $mX   = $g.MeasureString('X', $font, [System.Drawing.PointF]::new(0, 0), $fmt)

  # Cap-height centre: 236 with the underline beneath, 256 for the simple mark.
  $ascent = $font.FontFamily.GetCellAscent([System.Drawing.FontStyle]::Bold) * $fontSize / $font.FontFamily.GetEmHeight([System.Drawing.FontStyle]::Bold)
  $capH = 0.716 * $fontSize
  $capMid = if ($Simple) { 256.0 } else { 236.0 }
  $baseY = $capMid + $capH / 2.0
  $drawY = $baseY - $ascent

  $totalW = $mMax.Width + $mX.Width
  $startX = 256.0 - $totalW / 2.0 + 0.0875 * $baseY   # skew pushes the baseline left

  $whiteBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
  $redBrush = New-Object System.Drawing.SolidBrush $RED
  $g.DrawString('MAX', $font, $whiteBrush, [System.Drawing.PointF]::new($startX, $drawY), $fmt)
  $g.DrawString('X', $font, $redBrush, [System.Drawing.PointF]::new($startX + $mMax.Width, $drawY), $fmt)

  if (-not $Simple) {
    # 4. white underline (skewX(-25deg))
    $barY = $baseY + 34.0
    Add-SkewedBar -Graphics $g -X 96.0 -Y $barY -W 300.0 -H 14.0 -Deg 25 -Brush $whiteBrush

    # 5. red "///" accent, bottom-right
    $slashY = $barY + 26.0
    for ($i = 0; $i -lt 3; $i++) {
      Add-SkewedBar -Graphics $g -X (352.0 + $i * 26.0) -Y $slashY -W 9.0 -H 22.0 -Deg 25 -Brush $redBrush
    }
  }

  $g.Dispose()
  return $bmp
}

# Downscales a 2048 px master to the requested size with high-quality filtering.
function Save-Icon {
  param($Master, [int]$Size, [string]$File)
  $out = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $og = [System.Drawing.Graphics]::FromImage($out)
  $og.CompositingMode    = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
  $og.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $og.InterpolationMode  = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $og.PixelOffsetMode    = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $og.DrawImage($Master, (New-Object System.Drawing.Rectangle(0, 0, $Size, $Size)))
  $og.Dispose()
  $path = Join-Path $public $File
  $out.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $out.Dispose()
  Write-Output ("{0}  {1}x{1}  {2} bytes" -f $File, $Size, (Get-Item $path).Length)
}

$fullMaster   = New-MaxxMaster
$simpleMaster = New-MaxxMaster -Simple

Save-Icon -Master $fullMaster   -Size 512 -File 'maxx-logo.png'
Save-Icon -Master $fullMaster   -Size 192 -File 'favicon-192x192.png'
Save-Icon -Master $fullMaster   -Size 180 -File 'apple-touch-icon.png'
Save-Icon -Master $fullMaster   -Size 48  -File 'favicon-48x48.png'
Save-Icon -Master $simpleMaster -Size 32  -File 'favicon-32x32.png'
Save-Icon -Master $simpleMaster -Size 16  -File 'favicon-16x16.png'

$fullMaster.Dispose()
$simpleMaster.Dispose()
