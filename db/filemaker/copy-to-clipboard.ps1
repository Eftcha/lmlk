# Puts the generated FileMaker script on the Windows clipboard in FileMaker's own formats,
# so it can be pasted into Script Workspace (Ctrl+V in the script list = whole script,
# Ctrl+V inside an empty script = its steps).
#   powershell -STA -ExecutionPolicy Bypass -File db\filemaker\copy-to-clipboard.ps1
Add-Type -AssemblyName System.Windows.Forms

function New-FmStream([string]$path) {
    # FileMaker on Windows: 4-byte little-endian length, then the UTF-8 XML.
    $bytes = [IO.File]::ReadAllBytes($path)
    $ms = New-Object IO.MemoryStream
    $ms.Write([BitConverter]::GetBytes([int]$bytes.Length), 0, 4)
    $ms.Write($bytes, 0, $bytes.Length)
    $ms.Position = 0
    return $ms
}

$data = New-Object Windows.Forms.DataObject
$data.SetData("Mac-XMSC", (New-FmStream (Join-Path $PSScriptRoot "export-images.script.xml")))
$data.SetData("Mac-XMSS", (New-FmStream (Join-Path $PSScriptRoot "export-images.steps.xml")))
[Windows.Forms.Clipboard]::SetDataObject($data, $true)
Write-Host "The FileMaker script is on the clipboard. Paste it into FileMaker's Script Workspace."
