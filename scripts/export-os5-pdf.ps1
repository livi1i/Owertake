param([Parameter(Mandatory=$true)][string]$Directory)
$ErrorActionPreference = 'Stop'
$word = $null
$noSave = 0
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $word.AutomationSecurity = 3
    foreach ($file in Get-ChildItem -LiteralPath $Directory -Filter '*.docx' -File) {
        $doc = $null
        try {
            $doc = $word.Documents.Open($file.FullName, $false, $true, $false)
            $doc.ExportAsFixedFormat([IO.Path]::ChangeExtension($file.FullName, '.pdf'), 17)
        } finally {
            if ($doc) { $doc.Close([ref]$noSave) }
        }
    }
} finally {
    if ($word) { $word.Quit([ref]$noSave) }
}
