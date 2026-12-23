$ErrorActionPreference='Stop'
$root=(Get-Location).Path
$work=Join-Path $root '.work'
$bundle=Join-Path $root '构形桌面版'
$zip=Join-Path $root '构形_桌面版_Windows_x64.zip'
if((Test-Path -LiteralPath $bundle) -or (Test-Path -LiteralPath $zip)){throw 'Already staged'}
$installer=Join-Path $work GouxingSetup.exe
if((Get-FileHash -LiteralPath $installer).Hash -ne '8382526444CC37B0A2BF264DE7ED40638CC668F298C0FAF93919EC336E7A3F7E'){throw 'Unexpected setup'}
if(!(Get-Content -LiteralPath .work/verification.txt -Raw -Encoding UTF8).StartsWith("PASS voxels=")){throw 'Unverified setup'}
$bom=[Text.UTF8Encoding]::new($true)
$portable=Join-Path $bundle '免安装版'
$src=Join-Path $bundle '源码'
New-Item -ItemType Directory -Path $bundle,$portable,$src|Out-Null
foreach($name in @('Gouxing.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll')){
 Copy-Item -LiteralPath (Join-Path "$work\bin" $name) -Destination $portable
}
Copy-Item -LiteralPath $installer -Destination $bundle
[IO.File]::WriteAllText((Join-Path $portable 'portable.ini'),'[Gouxing]'+[Environment]::NewLine+'Portable=1')
foreach($name in @('App.cs','AI.cs','Setup.cs','next.html','logo.ico')){
 Copy-Item -LiteralPath (Join-Path $work $name) -Destination $src
}
$compile=[IO.File]::ReadAllText((Join-Path $work 'compile.ps1'))
$compile=$compile.Replace("'C:\Program Files\Microsoft OfficePLUS\4.4.0.22563\addin'","(Join-Path $"+"PSScriptRoot '..\免安装版')").Replace('runtimes\win-x64\native\WebView2Loader.dll','WebView2Loader.dll')
if($compile.Contains('OfficePLUS')){throw 'Bad build path'}
$build=$compile+[Environment]::NewLine+[IO.File]::ReadAllText((Join-Path $work 'package.ps1'))
[IO.File]::WriteAllText((Join-Path $src 'build.ps1'),$build,$bom)
[IO.File]::WriteAllText((Join-Path $bundle '安装说明.txt'),[IO.File]::ReadAllText((Join-Path $work 'guide.txt')).Replace("`n",[Environment]::NewLine),$bom)
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($bundle,$zip,[IO.Compression.CompressionLevel]::Optimal,$false,[Text.Encoding]::UTF8)
$verify=Join-Path $work ('bundle-'+[guid]::NewGuid().ToString('N'))
[IO.Compression.ZipFile]::ExtractToDirectory($zip,$verify)
foreach($file in Get-ChildItem -LiteralPath $bundle -Recurse -File){
 $name=$file.FullName.Substring($bundle.Length+1)
 $target=Join-Path $verify $name
 if((Get-FileHash -LiteralPath $target).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash){throw $name}
 $name
}
Get-Item -LiteralPath $zip|Select-Object FullName,Length
Get-FileHash -LiteralPath $zip | Format-List
& (Join-Path $verify '源码\build.ps1')
