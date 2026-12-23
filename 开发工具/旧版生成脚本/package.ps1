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