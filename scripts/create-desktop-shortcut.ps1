$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$AssetsDir = Join-Path $ProjectRoot 'assets'
$TauriIconsDir = Join-Path $ProjectRoot 'src-tauri\icons'
New-Item -ItemType Directory -Force -Path $AssetsDir | Out-Null
New-Item -ItemType Directory -Force -Path $TauriIconsDir | Out-Null

function New-RoundedRectPath {
    param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Render-DryPenBitmap {
    param([int]$Size)
    $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Transparent)

    $s = $Size / 256.0

    # Deep matte chalkboard rounded tile
    $bgRect = New-Object System.Drawing.RectangleF((10 * $s), (10 * $s), (236 * $s), (236 * $s))
    $bgPath = New-RoundedRectPath -x (10 * $s) -y (10 * $s) -w (236 * $s) -h (236 * $s) -r (54 * $s)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $bgRect,
        [System.Drawing.Color]::FromArgb(255, 38, 42, 50),
        [System.Drawing.Color]::FromArgb(255, 17, 19, 24),
        45.0
    )
    $g.FillPath($bgBrush, $bgPath)

    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 62, 69, 82), [Math]::Max(1.0, 6 * $s))
    $g.DrawPath($borderPen, $bgPath)

    # Electric Cyan freehand chalk flourish underneath
    $cyanPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(235, 69, 196, 232), [Math]::Max(1.5, 11 * $s))
    $cyanPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $cyanPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $curvePts = @(
        (New-Object System.Drawing.PointF((48 * $s), (194 * $s))),
        (New-Object System.Drawing.PointF((102 * $s), (170 * $s))),
        (New-Object System.Drawing.PointF((154 * $s), (186 * $s))),
        (New-Object System.Drawing.PointF((208 * $s), (168 * $s)))
    )
    $g.DrawCurve($cyanPen, $curvePts, 0.5)

    # Hustle Gold signature badge
    $goldRect = New-Object System.Drawing.RectangleF((64 * $s), (46 * $s), (128 * $s), (106 * $s))
    $goldPath = New-RoundedRectPath -x (64 * $s) -y (46 * $s) -w (128 * $s) -h (106 * $s) -r (26 * $s)
    $goldBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $goldRect,
        [System.Drawing.Color]::FromArgb(255, 252, 211, 106),
        [System.Drawing.Color]::FromArgb(255, 235, 164, 38),
        45.0
    )
    $g.FillPath($goldBrush, $goldPath)

    # Crisp dark chalk-pen nib / arrow mark inside the Hustle Gold badge
    $nibPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 20, 22, 26), [Math]::Max(2.0, 16 * $s))
    $nibPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $nibPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $nibPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $g.DrawLine($nibPen, (100 * $s), (124 * $s), (150 * $s), (74 * $s))
    $g.DrawLines($nibPen, @(
        (New-Object System.Drawing.PointF((122 * $s), (74 * $s))),
        (New-Object System.Drawing.PointF((152 * $s), (74 * $s))),
        (New-Object System.Drawing.PointF((152 * $s), (104 * $s)))
    ))

    $nibPen.Dispose(); $goldBrush.Dispose(); $goldPath.Dispose()
    $cyanPen.Dispose(); $borderPen.Dispose(); $bgBrush.Dispose(); $bgPath.Dispose()
    $g.Dispose()
    return $bmp
}

function Save-MultiSizeIco {
    param([string]$OutPath, [int[]]$Sizes)
    $pngBlobs = @()
    foreach ($sz in $Sizes) {
        $bmp = Render-DryPenBitmap -Size $sz
        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $pngBlobs += ,($sz, $ms.ToArray())
        $ms.Dispose()
        $bmp.Dispose()
    }

    $fs = [System.IO.File]::Open($OutPath, [System.IO.FileMode]::Create)
    $bw = New-Object System.IO.BinaryWriter($fs)

    # ICONDIR header: reserved (0), type (1 = ICO), count
    $bw.Write([UInt16]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]$pngBlobs.Count)

    $offset = 6 + (16 * $pngBlobs.Count)
    foreach ($entry in $pngBlobs) {
        $sz = $entry[0]
        $bytes = $entry[1]
        $dimByte = if ($sz -ge 256) { [byte]0 } else { [byte]$sz }
        $bw.Write($dimByte)              # width
        $bw.Write($dimByte)              # height
        $bw.Write([byte]0)               # color palette
        $bw.Write([byte]0)               # reserved
        $bw.Write([UInt16]1)             # color planes
        $bw.Write([UInt16]32)            # bits per pixel
        $bw.Write([UInt32]$bytes.Length) # image size
        $bw.Write([UInt32]$offset)       # offset
        $offset += $bytes.Length
    }

    foreach ($entry in $pngBlobs) {
        $bw.Write($entry[1])
    }

    $bw.Flush()
    $bw.Dispose()
    $fs.Dispose()
}

$IcoPath = Join-Path $AssetsDir 'dry-pen.ico'
Save-MultiSizeIco -OutPath $IcoPath -Sizes @(256, 64, 48, 32, 16)
Copy-Item -Force $IcoPath (Join-Path $TauriIconsDir 'icon.ico')

# Also save 512px PNG icon for Tauri / preview
$png512 = Render-DryPenBitmap -Size 512
$png512.Save((Join-Path $AssetsDir 'dry-pen-512.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$png512.Save((Join-Path $TauriIconsDir 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$png512.Dispose()

# Create Windows Desktop Shortcut (.lnk)
$DesktopDir = [Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $DesktopDir 'Dry-Pen.lnk'
$VbsPath = Join-Path $ProjectRoot 'scripts\launch-drypen.vbs'

$wsh = New-Object -ComObject WScript.Shell
$sc = $wsh.CreateShortcut($ShortcutPath)
$sc.TargetPath = "$env:SystemRoot\System32\wscript.exe"
$sc.Arguments = "//nologo `"$VbsPath`""
$sc.WorkingDirectory = $ProjectRoot
$sc.IconLocation = "$IcoPath,0"
$sc.Description = 'Dry-Pen (Hustle Craft) — Chalkboard Teaching Whiteboard'
$sc.Save()

Write-Output "Created Icon: $IcoPath"
Write-Output "Created Desktop Shortcut: $ShortcutPath"
