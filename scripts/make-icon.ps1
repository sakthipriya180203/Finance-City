# Generates app-icon.png (1024x1024) in the project root.
# Run from the project root:
#   powershell -ExecutionPolicy Bypass -File .\scripts\make-icon.ps1

Add-Type -AssemblyName System.Drawing

$size = 1024
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.Clear([System.Drawing.Color]::Transparent)

function New-RoundedRect([int]$x, [int]$y, [int]$w, [int]$h, [int]$r) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Get-Color([string]$hex) {
    return [System.Drawing.ColorTranslator]::FromHtml($hex)
}

# Wooden gradient background tile
$rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush -ArgumentList $rect, (Get-Color "#C98B3E"), (Get-Color "#5A3A1C"), ([System.Drawing.Drawing2D.LinearGradientMode]::Vertical)
$tile = New-RoundedRect 40 40 944 944 190
$g.FillPath($bg, $tile)

$cream = New-Object System.Drawing.SolidBrush (Get-Color "#F7ECD6")
$roof = New-Object System.Drawing.SolidBrush (Get-Color "#B5382F")
$gold = New-Object System.Drawing.SolidBrush (Get-Color "#E8B84A")

# Roof (triangle)
$pts = [System.Drawing.Point[]]@(
    (New-Object System.Drawing.Point 512, 190),
    (New-Object System.Drawing.Point 860, 430),
    (New-Object System.Drawing.Point 164, 430)
)
$g.FillPolygon($roof, $pts)

# Coin in the pediment
$g.FillEllipse($gold, 462, 290, 100, 100)

# Four columns
$colX = @(225, 395, 565, 735)
foreach ($x in $colX) {
    $g.FillRectangle($cream, $x, 470, 64, 300)
}

# Base steps
$g.FillRectangle($cream, 164, 790, 696, 50)
$g.FillRectangle($cream, 124, 850, 776, 50)

$out = Join-Path (Split-Path $PSScriptRoot -Parent) "app-icon.png"
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)

$g.Dispose()
$bmp.Dispose()
Write-Host "Created $out"