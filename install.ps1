param([switch]$VerifyOnly)

$ErrorActionPreference = 'Stop'
$version = '1.3.2'
$expected = 'FDC527D206D1228733CB8E2B3E003443CC9F771E40599BEDC99747D451539751'
$url = 'https://raw.githubusercontent.com/atemjerry2-cyber/EDR/main/%E6%9E%84%E5%BD%A2%E6%A1%8C%E9%9D%A2%E7%89%88/GouxingSetup.exe'

try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
} catch {}

$installer = Join-Path ([IO.Path]::GetTempPath()) ('GouxingSetup-' + $version + '-' + [guid]::NewGuid().ToString('N') + '.exe')
try {
    Write-Host ('Downloading Gouxing ' + $version + ' installer...')
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $installer

    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $installer).Hash.ToUpperInvariant()
    if ($actual -ne $expected) {
        throw ('SHA-256 verification failed. Expected ' + $expected + ', got ' + $actual)
    }
    Write-Host ('SHA-256 verified: ' + $actual)

    if ($VerifyOnly) {
        Write-Host 'Installer download verification passed.'
        return
    }

    Start-Process -FilePath $installer -Wait
} finally {
    if (Test-Path -LiteralPath $installer) {
        Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue
    }
}
