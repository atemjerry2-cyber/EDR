# 构形 · 两视图三维重建

<p>
  <img alt="Platform" src="https://img.shields.io/badge/Windows-x64-0078D4">
  <img alt=".NET Framework 4.8" src="https://img.shields.io/badge/.NET%20Framework-4.8-512BD4">
  <img alt="Version" src="https://img.shields.io/badge/version-1.3.2-2EA043">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-blue">
</p>

根据工程制图中的**任意两个正投影视图**（主视图、俯视图、左视图）或包含三视图的整页图纸，在本机生成可旋转、可剖切、可导出的三维实体。面向工程制图课程练习，所有图纸默认只在本机处理。

![构形桌面版主界面](docs/images/app-main.png)

## 功能特性

- **两视图重建**：支持主视 / 俯视 / 左视中任意两种组合，也支持带矩形俯视图的整页图纸；可拖入、粘贴或框选校正。
- **常见形体与虚线特征**：覆盖球体开口、箱体空腔、叉形支座、开槽柱体、阶梯孔、相贯线与不可见虚线轮廓等课堂常见结构。
- **识别与校正**：可调整开口方向、深度、贯通 / 盲孔、方孔对角宽等参数，并沿任意方向剖切检查内部结构。
- **三种导出格式**：可旋转的交互式 HTML、二进制 STL 网格、当前视图 PNG。
- **Windows 桌面程序**：WinForms + WebView2 原生窗口，无需命令行或 Web 服务器；提供安装版与免安装版。
- **可选本地 AI 复核**：通过本机 Ollama 运行 Qwen3-VL 4B，对不确定的图纸给出候选形体、投影依据与核对建议。用户可决定是否在依据充分时自动修正实体，所有修改均可撤销。未安装 AI 时建模、剖切和导出功能完全可用。

> 重建结果用于学习核对，不能替代尺寸标注与人工投影分析；无尺寸标注时按相对比例建模。

## 效果展示

| 输入图纸（主视图 + 左视图） | 自动重建并剖切 |
| :---: | :---: |
| ![球体练习图纸](docs/images/sphere-drawing.png) | ![矩形开孔球体重建](docs/images/sphere-section.png) |

| 方孔叉形支座的孔、槽与剖切 | 空腔箱形支架 |
| :---: | :---: |
| ![方孔叉形支座](docs/images/fork-support.png) | ![空腔箱形支架](docs/images/housing.png) |

| 虚线（不可见轮廓）识别 | 开槽支座 |
| :---: | :---: |
| ![虚线轮廓重建](docs/images/hidden-lines.png) | ![开槽支座识别](docs/images/slotted-support.png) |

更多核验图与可交互 HTML 见 [`核验资料/`](核验资料/) 目录。

## 快速安装

本目录附带构形 1.3.2 的本地发布文件。直接运行 [`构形桌面版/GouxingSetup.exe`](构形桌面版/GouxingSetup.exe)，旧版用户选择“更新构形”；也可运行免安装版。升级内容见 [更新说明](构形桌面版/更新说明.txt)。

下面两种方式用于公开仓库发布，其中 `install.ps1` 当前只固定支持 1.0.0。

### 方式一：PowerShell 脚本安装（公开仓库 1.0.0）

在 Windows PowerShell 中逐行执行（无需管理员权限）：

```powershell
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$p = "$env:TEMP\install-gouxing.ps1"
iwr https://raw.githubusercontent.com/atemjerry2-cyber/EDR/main/install.ps1 -OutFile $p
powershell -ExecutionPolicy Bypass -File $p
```

脚本会从 GitHub Release 下载安装包、校验 SHA-256，安装到当前用户目录（**不需要管理员权限**），创建开始菜单与桌面快捷方式，并注册到 Windows“已安装的应用”。

如需参数（例如不创建桌面快捷方式、安装后不自动启动），先把脚本保存到本地再运行：

```powershell
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
iwr https://raw.githubusercontent.com/atemjerry2-cyber/EDR/main/install.ps1 -OutFile install.ps1

# 查看参数
Get-Help .\install.ps1 -Detailed

# 示例：安装但不创建桌面快捷方式、安装后不启动
powershell -ExecutionPolicy Bypass -File .\install.ps1 -NoDesktopShortcut -NoLaunch

# 网络访问 GitHub 不稳定时，可显式指定本地代理
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Proxy http://127.0.0.1:7890
```

脚本默认安装到当前用户目录，无需管理员权限；如下载受阻，也可从 [Releases 页面](https://github.com/atemjerry2-cyber/EDR/releases/tag/v1.0.0)手动下载 zip 与安装器，再用 `-PackagePath`、`-SetupPath` 离线安装。卸载可运行 `install.ps1 -Uninstall`，或使用“设置 → 应用 → 已安装的应用”。

| 参数 | 说明 |
| --- | --- |
| `-Version <版本号>` | 安装指定版本，默认 `1.0.0`；`-Version latest` 跟随最新 Release。 |
| `-InstallDir <目录>` | 自定义安装目录，默认为 `%LOCALAPPDATA%\Programs\Gouxing`。 |
| `-Portable` | 以免安装方式解压到目录，不写注册表和快捷方式。 |
| `-PortableDir <目录>` | 便携版解压位置，默认为当前目录下的 `Gouxing`。 |
| `-NoDesktopShortcut` | 不创建桌面快捷方式（开始菜单快捷方式仍会创建）。 |
| `-NoLaunch` | 安装完成后不自动启动。 |
| `-Uninstall` | 卸载脚本安装的程序与快捷方式（保留图纸和导出文件）。 |
| `-PackagePath` / `-SetupPath` | 使用本地 zip 与安装器，跳过下载（离线安装）。 |

卸载也可以通过 **设置 → 应用 → 已安装的应用 → 构形** 完成，或执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Uninstall
```

### 方式二：图形安装程序

前往 [Releases 页面](https://github.com/atemjerry2-cyber/EDR/releases/latest) 下载 `GouxingSetup-*.exe`，双击后按提示安装。安装包未做代码签名，若出现 SmartScreen 提示，选择“更多信息 → 仍要运行”。

### 方式三：免安装版

下载 Release 中的 `Gouxing-*-win-x64.zip`，完整解压后运行 `Gouxing.exe`。请保留同目录的三个 DLL 与 `portable.ini`；便携模式的缓存保存在程序旁的 `GouxingData` 目录。

### 运行环境

- Windows 10 / 11 x64
- [.NET Framework 4.8](https://dotnet.microsoft.com/download/dotnet-framework/net48)（Windows 10/11 通常已自带）
- [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)（缺失时应用会提示下载）

## 使用说明

1. 启动后可直接查看内置的球体练习示例，也可以把图纸图片拖入左侧导入区，或直接粘贴截图。
2. 选择主视图、俯视图或左视图；识别不准时使用“框选”重新指定视图区域。
3. 在“识别与校正”中调整开口深度、方向、贯通 / 盲孔等参数，使用“剖切”检查内部结构。
4. 通过“导出模型”保存 HTML、STL 或 PNG。剖切状态下导出的 HTML 与 STL 仍为完整实体。
5. 可选：点击右上角“本地 AI”部署本地模型（约 3.3 GB，首次需联网下载）。识图请求只发送到本机 `127.0.0.1:11434` 的 Ollama 服务。

完整说明见 [安装与使用说明](构形桌面版/安装说明.txt) 和 [docs/使用说明.md](docs/使用说明.md)。

## 从源码构建

应用主体是单页前端 [`next.html`](构形桌面版/源码/next.html)，由 C# WinForms + WebView2 宿主加载，使用 Windows 自带的 .NET Framework 编译器构建，**不需要 Node.js**。

```powershell
# 在仓库根目录执行；脚本会校验 WebView2 组件签名、编译并运行自检
powershell.exe -NoProfile -File .\构形桌面版\源码\build.ps1
```

构建产物：

- `构形桌面版\源码\bin\Gouxing.exe`：新编译的程序及依赖。
- `构形桌面版\源码\GouxingSetup.exe`：自解压安装程序（构建脚本生成，不入库）。

几何识别的 Node.js 回归测试为可选项。进入 `构形桌面版\源码` 后可运行当前版本的验证脚本：

```powershell
Set-Location .\构形桌面版\源码
node verify-chords.cjs
node verify-ramps.cjs
node verify-structure.cjs
node verify-axial.cjs
node verify-repairs.cjs
```

## 仓库结构

```
.
├─ install.ps1                  # PowerShell 一键安装 / 卸载 / 便携部署脚本
├─ README.md
├─ CHANGELOG.md
├─ LICENSE
├─ docs/                        # 使用文档与展示截图
├─ 构形桌面版/
│  ├─ GouxingSetup.exe           # 图形安装程序（也作为卸载程序）
│  ├─ 安装说明.txt
│  ├─ 免安装版/                  # 便携版程序与 WebView2 组件
│  └─ 源码/                      # C# 宿主、安装器、本地 AI 与前端源码、构建脚本
├─ 构形_两视图三维重建_优化版.html # 可直接双击打开的独立浏览器版本
├─ 核验资料/                     # 回归图纸、核验截图与可交互 HTML
└─ 开发工具/                     # 可选的 Node.js 测试与辅助脚本
```

## 隐私与数据

- 图纸、缓存与导出文件均保存在本机；安装版数据位于 `%LOCALAPPDATA%\GouxingData`，便携版位于程序目录下的 `GouxingData`。
- 启用本地 AI 后，图片仅提交给本机 Ollama 服务，不经过任何云端接口。
- 卸载程序会保留个人图纸、导出文件、程序缓存以及独立安装的 Ollama 和模型。

## 已知限制

- 安装程序与可执行文件未购买代码签名证书，首次运行可能出现 SmartScreen 提示。
- 目前仅提供 Windows x64 版本。
- 无尺寸标注的图纸按相对尺寸建模；复杂相贯线、模糊照片或严重断线可能需要手动框选与校正。
- 本地 AI 的真实识图效果取决于 Qwen3-VL 4B 模型与本机性能；即使开启依据充分时自动修正，结果仍应结合原图与尺寸标注人工核对。

## 许可证

[MIT License](LICENSE)
