$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$lib=(Join-Path $PSScriptRoot '..\免安装版')
if(!(Test-Path -LiteralPath 'bin')){New-Item -ItemType Directory -Path 'bin' | Out-Null}
foreach($p in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll')){
 $f=Join-Path $lib $p
 $sig=Get-AuthenticodeSignature -LiteralPath $f
 if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation'){throw "Unexpected SDK signature $p"}
 Copy-Item -LiteralPath $f -Destination 'bin' -Force
}
$cs='C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$extra=@()
if(Test-Path -LiteralPath 'logo.ico'){$extra=@('/win32icon:logo.ico')}
& $cs /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ /out:bin\Gouxing.exe /resource:next.html,ui /r:System.Net.Http.dll /r:System.Web.Extensions.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:bin\Microsoft.Web.WebView2.Core.dll /r:bin\Microsoft.Web.WebView2.WinForms.dll @extra App.cs AI.cs Performance.cs
if($LASTEXITCODE){throw "Compilation failed"}
Get-ChildItem -LiteralPath bin -File | Select-Object Name,Length
$exe=(Resolve-Path -LiteralPath 'bin\Gouxing.exe').Path
if(Test-Path -LiteralPath 'bin\test-result.txt'){Remove-Item -LiteralPath 'bin\test-result.txt'}
$run=Start-Process -FilePath $exe -WorkingDirectory (Split-Path $exe) -ArgumentList '--self-test' -WindowStyle Hidden -PassThru
if(!$run.WaitForExit(50000)){throw 'Test time limit'}
$run.ExitCode
$result=Get-Content 'bin\test-result.txt' -Encoding UTF8 -Raw
$result
if($run.ExitCode -ne 0 -or !$result.StartsWith('PASS')){throw 'App test failed'}
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$cs='C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$extra=@()
if(Test-Path -LiteralPath 'logo.ico'){$extra=@('/win32icon:logo.ico')}
foreach($f in @('Gouxing.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll')){
 if(!(Test-Path -LiteralPath (Join-Path 'bin' $f))){throw "Missing $f"}
 $extra+="/resource:bin\$f,$f"
}
& $cs /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ /out:GouxingSetup.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.CSharp.dll @extra Setup.cs
if($LASTEXITCODE){throw "Failed to compile setup"}
$exe=(Resolve-Path -LiteralPath 'GouxingSetup.exe').Path
$run=Start-Process -FilePath $exe -WorkingDirectory (Split-Path $exe) -ArgumentList '--verify' -WindowStyle Hidden -PassThru
if(!$run.WaitForExit(60000)){throw 'Verification timed out'}
$run.ExitCode
Get-Content 'verification.txt' -Encoding UTF8
if ($run.ExitCode -ne 0){throw 'Self-test failed'}
Get-FileHash -LiteralPath $exe | Format-List