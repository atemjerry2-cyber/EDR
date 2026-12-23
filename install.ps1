#requires -Version 5.1
<#
.SYNOPSIS
    构形 · 两视图三维重建 —— Windows PowerShell 安装 / 卸载 / 便携部署脚本。

.DESCRIPTION
    从 GitHub Release 下载构形桌面版，校验 SHA-256 后安装到当前用户目录，
    创建开始菜单与桌面快捷方式，并注册到 Windows“已安装的应用”。
    不需要管理员权限，也不安装 Windows 服务。

.EXAMPLE
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    iwr https://raw.githubusercontent.com/atemjerry2-cyber/EDR/main/install.ps1 -OutFile install.ps1
    powershell -ExecutionPolicy Bypass -File .\install.ps1
    下载并安装默认版本。

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\install.ps1 -NoDesktopShortcut -NoLaunch
    安装但不创建桌面快捷方式、安装后不启动。

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\install.ps1 -Portable -PortableDir D:\Apps\Gouxing
    部署免安装版到指定目录。

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\install.ps1 -Uninstall
    卸载构形（保留图纸与导出文件）。
#>

[CmdletBinding(DefaultParameterSetName = 'Install')]
param(
    # 要安装的版本号（不含 v 前缀），或 latest。
    [string]$Version = '1.0.0',

    # 安装目录，默认为当前用户的 %LOCALAPPDATA%\Programs\Gouxing。
    [string]$InstallDir = '',

    # 以免安装（便携）方式部署：不写注册表、不创建快捷方式。
    [switch]$Portable,

    # 便携版解压目录，默认为当前目录下的 Gouxing。
    [string]$PortableDir = '',

    # 不创建桌面快捷方式（开始菜单快捷方式仍会创建）。
    [switch]$NoDesktopShortcut,

    # 安装完成后不自动启动应用。
    [switch]$NoLaunch,

    # 卸载已安装的构形。
    [switch]$Uninstall,

    # 使用本地便携版 zip，跳过下载（可配合 -SetupPath 离线安装）。
    [string]$PackagePath = '',

    # 使用本地 GouxingSetup.exe 作为卸载程序，跳过下载。
    [string]$SetupPath = '',

    # 无法获得校验值时仍继续安装（不推荐）。
    [switch]$SkipHashCheck,

    # 下载使用的 HTTP 代理，例如 http://127.0.0.1:7890；默认读取 HTTPS_PROXY/HTTP_PROXY。
    [string]$Proxy = ''
)

$ErrorActionPreference = 'Stop'
$ProgressPreference    = 'SilentlyContinue'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}

# 显式代理：参数优先，其次环境变量；都没有时由 PowerShell 使用系统代理。
if (-not $Proxy) {
    if ($env:HTTPS_PROXY) { $Proxy = $env:HTTPS_PROXY }
    elseif ($env:HTTP_PROXY) { $Proxy = $env:HTTP_PROXY }
}
$script:WebCommon = @{ UseBasicParsing = $true; TimeoutSec = 600 }
if ($Proxy) { $script:WebCommon['Proxy'] = $Proxy }

# ===== 常量 =====
$script:Repo        = 'atemjerry2-cyber/EDR'
$script:AppName     = '构形 · 两视图三维重建'
$script:ExeName     = 'Gouxing.exe'
$script:SetupName   = 'GouxingSetup.exe'
$script:ShortcutName = '构形 · 两视图三维重建.lnk'
$script:RegKey      = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\GouxingDesktop'
$script:AppFiles    = @(
    'Gouxing.exe',
    'Microsoft.Web.WebView2.Core.dll',
    'Microsoft.Web.WebView2.WinForms.dll',
    'WebView2Loader.dll'
)

# 已发布版本的固定 SHA-256（与 Release 中的 SHA256SUMS.txt 一致）。
$script:PinnedHashes = @{
    '1.0.0' = @{
        'Gouxing-1.0.0-win-x64.zip'     = '3ead872bf539ed0bf7e48277c0f0c6a0aca57811854a010039d3e85b4c08cf23'
        'GouxingSetup-1.0.0.exe'        = '8382526444cc37b0a2bf264de7ed40638cc668f298c0faf93919ec336e7a3f7e'
    }
}

# ===== 输出辅助 =====
function Write-Step([string]$Message) { Write-Host "==> $Message" -ForegroundColor Cyan }
function Write-Ok([string]$Message)   { Write-Host "    [OK] $Message" -ForegroundColor Green }
function Write-Tip([string]$Message)  { Write-Host "    [!]  $Message" -ForegroundColor Yellow }
function Write-Err([string]$Message)  { Write-Host "    [X]  $Message" -ForegroundColor Red }

function Test-WindowsX64 {
    if ($env:OS -ne 'Windows_NT') {
        throw '本安装脚本仅支持 Windows。'
    }
    if (-not [Environment]::Is64BitOperatingSystem) {
        throw '构形桌面版仅提供 Windows x64 版本。'
    }
}

function Get-Sha256([string]$Path) {
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Test-WebView2Runtime {
    $paths = @(
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
        'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
        'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    )
    foreach ($p in $paths) {
        if (Test-Path $p) { return $true }
    }
    if (Get-Command msedge.exe -ErrorAction SilentlyContinue) { return $true }
    return $false
}

function Stop-GouxingProcess {
    $procs = Get-Process -Name 'Gouxing' -ErrorAction SilentlyContinue
    if (-not $procs) { return }
    Write-Step '正在关闭正在运行的构形…'
    foreach ($proc in $procs) {
        try { [void]$proc.CloseMainWindow() } catch {}
    }
    Start-Sleep -Seconds 3
    Get-Process -Name 'Gouxing' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 500
}

function Resolve-Version([string]$Requested) {
    if ($Requested -and $Requested -ne 'latest') {
        return ($Requested -replace '^v', '')
    }
    Write-Step '正在查询最新 Release 版本…'
    try {
        $apiParam = @{
            Uri         = "https://api.github.com/repos/$script:Repo/releases/latest"
            Headers     = @{ 'User-Agent' = 'gouxing-installer' }
            TimeoutSec  = 30
        }
        if ($Proxy) { $apiParam['Proxy'] = $Proxy }
        $rel = Invoke-RestMethod @apiParam
        $ver = ($rel.tag_name -replace '^v', '')
        if (-not $ver) { throw '未获取到版本号' }
        Write-Ok "最新版本为 $ver"
        return $ver
    } catch {
        throw "无法获取最新版本号，请使用 -Version 指定版本（例如 -Version 1.0.0）。$($_.Exception.Message)"
    }
}

function Get-ReleaseAsset([string]$Tag, [string]$AssetName, [string]$Destination, [int]$MinimumBytes = 1024) {
    $url = "https://github.com/$script:Repo/releases/download/$Tag/$AssetName"
    Write-Step "下载 $AssetName"

    $maxAttempts = 3
    $lastError = ''
    for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
        if (Test-Path -LiteralPath $Destination) {
            Remove-Item -LiteralPath $Destination -Force -ErrorAction SilentlyContinue
        }
        try {
            if ($attempt -gt 1) { Write-Tip "第 $attempt 次重试下载 $AssetName …" }
            Invoke-WebRequest -Uri $url -OutFile $Destination @script:WebCommon
            if ((Test-Path -LiteralPath $Destination) -and (Get-Item -LiteralPath $Destination).Length -ge $MinimumBytes) {
                return
            }
            $lastError = '下载文件不完整。'
        } catch {
            $lastError = $_.Exception.Message
        }
        if ($attempt -lt $maxAttempts) { Start-Sleep -Seconds (2 * $attempt) }
    }

    throw "下载失败（已重试 $maxAttempts 次）：$url`n$lastError`n可配置代理后重试（-Proxy http://127.0.0.1:7890），或从 Release 页面手动下载后使用 -PackagePath / -SetupPath 离线安装。"
}

function Read-ChecksumFile([string]$Path) {
    $map = @{}
    if (-not $Path -or -not (Test-Path -LiteralPath $Path)) { return $map }
    foreach ($line in Get-Content -LiteralPath $Path -Encoding UTF8) {
        if ($line -match '^\s*([0-9a-fA-F]{64})\s+\*?(.+?)\s*$') {
            $name = [IO.Path]::GetFileName($Matches[2].Trim())
            $map[$name] = $Matches[1].ToLowerInvariant()
        }
    }
    return $map
}

function Confirm-Hash {
    param(
        [string]$FilePath,
        [string]$AssetName,
        [string]$Version,
        [hashtable]$Checksums
    )
    $actual = Get-Sha256 $FilePath
    $expected = $null
    if ($Checksums -and $Checksums.ContainsKey($AssetName)) {
        $expected = $Checksums[$AssetName]
    } elseif ($script:PinnedHashes.ContainsKey($Version) -and $script:PinnedHashes[$Version].ContainsKey($AssetName)) {
        $expected = $script:PinnedHashes[$Version][$AssetName]
    }

    if ($expected) {
        if ($actual -ne $expected) {
            throw "SHA-256 校验失败：$AssetName`n期望 $expected`n实际 $actual`n文件可能已损坏或被篡改，请重新下载。"
        }
        Write-Ok "校验通过 $AssetName ($($actual.Substring(0,12))…)"
    } else {
        $msg = "没有 $AssetName 的官方校验值，实际哈希为 $actual"
        if ($SkipHashCheck) {
            Write-Tip "$msg（已指定 -SkipHashCheck，继续）"
        } else {
            throw "$msg。如确认文件来源可靠，可加 -SkipHashCheck 继续。"
        }
    }
}

function Expand-Package([string]$ZipPath, [string]$Destination) {
    if (Test-Path -LiteralPath $Destination) {
        Remove-Item -LiteralPath $Destination -Recurse -Force
    }
    New-Item -ItemType Directory -Force -Path $Destination | Out-Null
    Expand-Archive -LiteralPath $ZipPath -DestinationPath $Destination -Force

    # 兼容压缩包内多套了一层同名目录的情况。
    $exe = Get-ChildItem -LiteralPath $Destination -Recurse -Filter $script:ExeName -File |
        Where-Object { $_.DirectoryName -notmatch 'GouxingData' } |
        Select-Object -First 1
    if (-not $exe) {
        throw '压缩包中未找到 Gouxing.exe，安装包可能已损坏。'
    }
    return $exe.DirectoryName
}

function New-AppShortcut {
    param([string]$LnkPath, [string]$TargetExe, [string]$WorkDir)

    $shell = New-Object -ComObject WScript.Shell
    if (Test-Path -LiteralPath $LnkPath) {
        try {
            $old = $shell.CreateShortcut($LnkPath)
            if ($old.TargetPath -and
                -not [string]::Equals($old.TargetPath, $TargetExe, [StringComparison]::OrdinalIgnoreCase)) {
                Write-Tip "已存在指向其他位置的快捷方式，跳过：$LnkPath"
                return
            }
        } catch {}
    }
    $sc = $shell.CreateShortcut($LnkPath)
    $sc.TargetPath       = $TargetExe
    $sc.WorkingDirectory = $WorkDir
    $sc.IconLocation     = "$TargetExe,0"
    $sc.Description      = $script:AppName
    $sc.Save()
    Write-Ok "快捷方式：$LnkPath"
}

function Remove-AppShortcutIfOwned([string]$LnkPath, [string]$TargetExe) {
    if (-not (Test-Path -LiteralPath $LnkPath)) { return }
    try {
        $shell = New-Object -ComObject WScript.Shell
        $sc = $shell.CreateShortcut($LnkPath)
        if (-not $sc.TargetPath -or
            [string]::Equals($sc.TargetPath, $TargetExe, [StringComparison]::OrdinalIgnoreCase)) {
            Remove-Item -LiteralPath $LnkPath -Force
            Write-Ok "已删除快捷方式：$LnkPath"
        } else {
            Write-Tip "保留指向其他程序的快捷方式：$LnkPath"
        }
    } catch {
        Write-Tip "无法处理快捷方式：$LnkPath（$($_.Exception.Message)）"
    }
}

function Register-UninstallEntry {
    param([string]$TargetDir, [string]$UninstallerPath, [string]$Version)

    New-Item -Path $script:RegKey -Force | Out-Null
    $exePath = Join-Path $TargetDir $script:ExeName
    $sizeKb = 0
    Get-ChildItem -LiteralPath $TargetDir -File -ErrorAction SilentlyContinue |
        ForEach-Object { $sizeKb += [int]($_.Length / 1KB) }

    Set-ItemProperty -Path $script:RegKey -Name DisplayName     -Value $script:AppName
    Set-ItemProperty -Path $script:RegKey -Name DisplayVersion  -Value $Version
    Set-ItemProperty -Path $script:RegKey -Name Publisher       -Value 'atemjerry2-cyber'
    Set-ItemProperty -Path $script:RegKey -Name DisplayIcon     -Value $exePath
    Set-ItemProperty -Path $script:RegKey -Name InstallLocation -Value $TargetDir
    Set-ItemProperty -Path $script:RegKey -Name UninstallString -Value "`"$UninstallerPath`" /remove"
    Set-ItemProperty -Path $script:RegKey -Name NoModify        -Value 1 -Type DWord
    Set-ItemProperty -Path $script:RegKey -Name NoRepair        -Value 1 -Type DWord
    if ($sizeKb -gt 0) {
        Set-ItemProperty -Path $script:RegKey -Name EstimatedSize -Value $sizeKb -Type DWord
    }
    Write-Ok '已注册到“设置 → 应用 → 已安装的应用”'
}

function Install-ForCurrentUser {
    param([string]$Version, [string]$TargetDir, [string]$PackageFile, [string]$SetupFile, [bool]$Desktop)

    Test-WindowsX64
    if (-not (Test-WebView2Runtime)) {
        Write-Tip '未检测到 Microsoft Edge WebView2 Runtime。应用首次启动时会提示下载，也可提前安装：'
        Write-Tip 'https://developer.microsoft.com/microsoft-edge/webview2/'
    }

    $work = Join-Path $env:TEMP ("gouxing-install-" + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $work | Out-Null
    try {
        $checksums = @{}
        if (-not $PackagePath -or -not $SetupPath) {
            $tag = "v$Version"
            $sumPath = Join-Path $work 'SHA256SUMS.txt'
            try {
                Get-ReleaseAsset -Tag $tag -AssetName 'SHA256SUMS.txt' -Destination $sumPath -MinimumBytes 16
                $checksums = Read-ChecksumFile $sumPath
            } catch {
                Write-Tip "未能下载 SHA256SUMS.txt，将使用脚本内置校验值（如适用）。"
            }
        }

        # 便携包
        $zipName = "Gouxing-$Version-win-x64.zip"
        if ($PackageFile) {
            if (-not (Test-Path -LiteralPath $PackageFile)) { throw "找不到 -PackagePath：$PackageFile" }
            $zipLocal = $PackageFile
            Write-Step "使用本地安装包：$zipLocal"
        } else {
            $zipLocal = Join-Path $work $zipName
            Get-ReleaseAsset -Tag "v$Version" -AssetName $zipName -Destination $zipLocal
        }
        Confirm-Hash -FilePath $zipLocal -AssetName $zipName -Version $Version -Checksums $checksums

        # 卸载程序（同时作为已安装目录中的卸载器）
        $setupName = "GouxingSetup-$Version.exe"
        if ($SetupFile) {
            if (-not (Test-Path -LiteralPath $SetupFile)) { throw "找不到 -SetupPath：$SetupFile" }
            $setupLocal = $SetupFile
            Write-Step "使用本地安装器：$setupLocal"
        } else {
            $setupLocal = Join-Path $work $setupName
            Get-ReleaseAsset -Tag "v$Version" -AssetName $setupName -Destination $setupLocal
        }
        Confirm-Hash -FilePath $setupLocal -AssetName $setupName -Version $Version -Checksums $checksums

        $extractDir = Join-Path $work 'extract'
        $sourceDir = Expand-Package -ZipPath $zipLocal -Destination $extractDir

        Stop-GouxingProcess

        Write-Step "安装到 $TargetDir"
        New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
        foreach ($file in $script:AppFiles) {
            $src = Join-Path $sourceDir $file
            if (-not (Test-Path -LiteralPath $src)) { throw "安装包缺少文件：$file" }
            Copy-Item -LiteralPath $src -Destination (Join-Path $TargetDir $file) -Force
        }
        $uninstaller = Join-Path $TargetDir $script:SetupName
        Copy-Item -LiteralPath $setupLocal -Destination $uninstaller -Force
        Write-Ok '程序文件已复制'

        $exePath = Join-Path $TargetDir $script:ExeName
        $startMenu = [Environment]::GetFolderPath('Programs')
        New-AppShortcut -LnkPath (Join-Path $startMenu $script:ShortcutName) -TargetExe $exePath -WorkDir $TargetDir
        if ($Desktop) {
            $desktopDir = [Environment]::GetFolderPath('DesktopDirectory')
            New-AppShortcut -LnkPath (Join-Path $desktopDir $script:ShortcutName) -TargetExe $exePath -WorkDir $TargetDir
        }

        Register-UninstallEntry -TargetDir $TargetDir -UninstallerPath $uninstaller -Version $Version

        Write-Host ''
        Write-Ok "安装完成：$exePath"
        if (-not $NoLaunch) {
            Write-Step '启动构形…'
            Start-Process -FilePath $exePath -WorkingDirectory $TargetDir
        } else {
            Write-Tip '已指定 -NoLaunch，可从开始菜单手动启动。'
        }
    } finally {
        if (Test-Path -LiteralPath $work) {
            Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}

function Install-Portable {
    param([string]$Version, [string]$Dir, [string]$PackageFile)

    Test-WindowsX64
    if (-not $Dir) { $Dir = Join-Path (Get-Location).ProviderPath 'Gouxing' }

    $work = Join-Path $env:TEMP ("gouxing-portable-" + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $work | Out-Null
    try {
        $checksums = @{}
        $zipName = "Gouxing-$Version-win-x64.zip"
        if ($PackageFile) {
            if (-not (Test-Path -LiteralPath $PackageFile)) { throw "找不到 -PackagePath：$PackageFile" }
            $zipLocal = $PackageFile
        } else {
            $sumPath = Join-Path $work 'SHA256SUMS.txt'
            try {
                Get-ReleaseAsset -Tag "v$Version" -AssetName 'SHA256SUMS.txt' -Destination $sumPath -MinimumBytes 16
                $checksums = Read-ChecksumFile $sumPath
            } catch { Write-Tip '未能下载校验文件，将使用内置校验值（如适用）。' }
            $zipLocal = Join-Path $work $zipName
            Get-ReleaseAsset -Tag "v$Version" -AssetName $zipName -Destination $zipLocal
        }
        Confirm-Hash -FilePath $zipLocal -AssetName $zipName -Version $Version -Checksums $checksums

        Write-Step "解压便携版到 $Dir"
        New-Item -ItemType Directory -Force -Path $Dir | Out-Null
        Expand-Archive -LiteralPath $zipLocal -DestinationPath $Dir -Force
        $exe = Get-ChildItem -LiteralPath $Dir -Recurse -Filter $script:ExeName -File |
            Where-Object { $_.DirectoryName -notmatch 'GouxingData' } |
            Select-Object -First 1
        if (-not $exe) { throw '解压后未找到 Gouxing.exe。' }
        Write-Ok "便携版就绪：$($exe.FullName)"
        if (-not $NoLaunch) {
            Start-Process -FilePath $exe.FullName -WorkingDirectory $exe.DirectoryName
        }
    } finally {
        if (Test-Path -LiteralPath $work) {
            Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}

function Uninstall-CurrentUser {
    param([string]$TargetDir)

    if (-not $TargetDir) {
        $TargetDir = Join-Path $env:LOCALAPPDATA 'Programs\Gouxing'
    }
    Write-Step "卸载 $TargetDir"
    Stop-GouxingProcess

    $exePath = Join-Path $TargetDir $script:ExeName
    foreach ($name in ($script:AppFiles + @($script:SetupName))) {
        $f = Join-Path $TargetDir $name
        if (Test-Path -LiteralPath $f) {
            try {
                Remove-Item -LiteralPath $f -Force
                Write-Ok "已删除 $name"
            } catch {
                Write-Tip "无法删除 $name：$($_.Exception.Message)"
            }
        }
    }

    $startMenu = [Environment]::GetFolderPath('Programs')
    Remove-AppShortcutIfOwned -LnkPath (Join-Path $startMenu $script:ShortcutName) -TargetExe $exePath
    $desktopDir = [Environment]::GetFolderPath('DesktopDirectory')
    Remove-AppShortcutIfOwned -LnkPath (Join-Path $desktopDir $script:ShortcutName) -TargetExe $exePath

    if (Test-Path $script:RegKey) {
        Remove-Item -Path $script:RegKey -Recurse -Force
        Write-Ok '已移除卸载注册信息'
    }

    if (Test-Path -LiteralPath $TargetDir) {
        $remaining = Get-ChildItem -LiteralPath $TargetDir -Force -ErrorAction SilentlyContinue
        if (-not $remaining) {
            Remove-Item -LiteralPath $TargetDir -Force
            Write-Ok '已删除安装目录'
        } else {
            Write-Tip "安装目录仍有其他文件，已保留：$TargetDir"
        }
    }

    $dataDir = Join-Path $env:LOCALAPPDATA 'GouxingData'
    Write-Host ''
    Write-Ok '卸载完成。'
    Write-Tip "个人图纸、导出文件与数据目录已保留：$dataDir"
    Write-Tip '独立安装的 Ollama 与模型也未删除。'
}

# ===== 主流程 =====
try {
    if ($Uninstall) {
        Uninstall-CurrentUser -TargetDir $InstallDir
        return
    }

    $resolvedVersion = Resolve-Version $Version

    if ($Portable) {
        Install-Portable -Version $resolvedVersion -Dir $PortableDir -PackageFile $PackagePath
    } else {
        if (-not $InstallDir) {
            $InstallDir = Join-Path $env:LOCALAPPDATA 'Programs\Gouxing'
        }
        Install-ForCurrentUser -Version $resolvedVersion -TargetDir $InstallDir `
            -PackageFile $PackagePath -SetupFile $SetupPath -Desktop (-not $NoDesktopShortcut.IsPresent)
    }
} catch {
    Write-Host ''
    Write-Err $_.Exception.Message
    throw
}
