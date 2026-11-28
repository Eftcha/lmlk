# Converts images the web image library (sharp) cannot read — BMP and WMF/EMF — to PNG,
# using Windows' own System.Drawing. Called by scripts/import-images.mjs with a JSON list:
#   [{ "src": "C:\...\x.wmf", "dst": "C:\...\x.png" }, ...]
# Vector drawings (WMF/EMF) are rendered on white, with the longest side at most 2400 px.
param([Parameter(Mandatory = $true)][string]$ListFile)
Add-Type -AssemblyName System.Drawing
$items = Get-Content -Raw -Encoding UTF8 $ListFile | ConvertFrom-Json
$ok = 0; $failed = 0
foreach ($it in $items) {
    if (Test-Path -LiteralPath $it.dst) { $ok++; continue }
    try {
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $it.dst) | Out-Null
        $img = [System.Drawing.Image]::FromFile($it.src)
        try {
            if ($img -is [System.Drawing.Imaging.Metafile]) {
                $w = [double]$img.Width; $h = [double]$img.Height
                if ($w -le 0 -or $h -le 0) { throw "empty drawing" }
                $scale = [Math]::Min(2400 / [Math]::Max($w, $h), 4.0)
                $bw = [int][Math]::Max(1, [Math]::Round($w * $scale)); $bh = [int][Math]::Max(1, [Math]::Round($h * $scale))
                $bmp = New-Object System.Drawing.Bitmap($bw, $bh)
                $g = [System.Drawing.Graphics]::FromImage($bmp)
                $g.Clear([System.Drawing.Color]::White)
                $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
                $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $g.DrawImage($img, 0, 0, $bw, $bh)
                $g.Dispose()
                $bmp.Save($it.dst, [System.Drawing.Imaging.ImageFormat]::Png)
                $bmp.Dispose()
            } else {
                $img.Save($it.dst, [System.Drawing.Imaging.ImageFormat]::Png)
            }
            $ok++
        } finally { $img.Dispose() }
    } catch {
        $failed++
        Write-Output ("FAILED`t{0}`t{1}" -f $it.src, $_.Exception.Message)
    }
}
Write-Output ("converted {0}, failed {1}" -f $ok, $failed)
