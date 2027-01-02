# 失频 · Dead Air

主工程使用 Unreal Engine 5.9 开发的第一人称合作恐怖游戏。三十个层级从市话局的值班电话开始，最后在录音室决定母带的去向。支持单人和最多四人局域网合作。

**下载游戏**请看 [Releases 的附件](https://github.com/gjy945/DeadAir/releases)，按发行说明选择自己的系统。只玩游戏无需安装 UE 或克隆仓库。GitHub 的 Code → Download ZIP 和 Release 里的 Source code 都是源码。

如果版本提供分卷，把对应下载脚本保存到单独的空文件夹。Windows 双击 `Download-Windows.cmd`，Linux 在终端运行 `sh Download-Linux.sh`。脚本会逐个下载、校验、合并并解压。在同一文件夹再运行可以续传。手动下载时，所有同平台的编号分卷都要放在一起。也可以把分卷放到脚本旁边，由脚本校验合并。解压完成后可删除分卷和压缩包。

Windows 完整包是 `DeadAir-Windows-x64.zip`，全部解压后打开 `DeadAir` 文件夹，双击 `DeadAir.exe`。Linux 完整包是 `DeadAir-Linux-x64.tar.gz`，解压后运行 `./DeadAir/DeadAir.sh`。两个平台都请保留启动文件旁边的 `Engine` 和 `DeadAir` 文件夹。联机前对照发行说明核对兼容版本。

## 试玩版 09

进关后平时只显示准星。按 Esc 打开[鼠标与镜头](Unreal/DeadAir/Review/field-settings.png)，可以分开调水平、垂直、望远镜和驾驶灵敏度，修改视野、探头倾角、准星大小和怪物脚步音量。改动会自动保存。

- **Level 0** 出生点斜前方，通风口旁的亮墙上有一部[红色值班电话](Unreal/DeadAir/Review/level0-arrival.png)。铃响后靠近按 F。线影平时巡视另外两部分机，入口有时间听完。没看清字幕可以再接一次。听不清录音里的铃声时，看录音机的指示灯。
- **转角** 走廊里有一盏灯突然暗了一下，先收步，按住 Q 或 E 探头。听到脚步变密就往电话、分机或录音机旁的侧路退。近距离撞见线影时，它会抬手，趁这一下侧闪。电闸西边有一条[通往录音桌的近路](Unreal/DeadAir/Review/level0-tape-06.png)，双灯分机北边也能绕过去。录音机旁电闸控制的两盏灯不会发出预警。
- **Level 1** 选北线，吊篮到了岔口会停，篮底的黄灯连闪两下。走在灯下带它过弯，或拿手电照着那盏灯。队友可以接替你。链条响起来，附近的巡仓人就会来查看。
- **Level 35** 收费机跳闸后，看一楼车道上[黄灯照着的铁条](Unreal/DeadAir/Review/level35-AxleWait.png)。按柱子上的红色拉盒，让车从铁条上开过。红灯亮就贴柱躲着，等[灯变绿、闸杆抬起](Unreal/DeadAir/Review/level35-AxleGreen.png)再走。二楼的队友也能拉铃。
- **Level 3** 走下层时，红阀拧开后要踩住[冒白汽的铁格栅](Unreal/DeadAir/Review/level3-VentOpen.png)。听到铁销落下，灯变绿，再去给卷闸送电。猎犬追来可以先让开，表针会停在原处。队友也能接着踩。
- **跳跃** 腾空时间缩短，仍能跳上原来的桌椅。跳跃途中恢复体力，被追击时冲刺不消耗体力。
- **内容提醒** 怪物抓住角色时有一段处决，包含肢解和血迹。联机时同伴可以捡走掉落的装备，死者随后转入观战。全队死亡后回到存档点。

## 存档与联机

启动后会停在[夜班前厅](Unreal/DeadAir/Review/desk-nightshift.png)。选「开始游戏」或「局域网联机 → 创建房间」都会打开[同一份存档列表](Unreal/DeadAir/Review/desk-library.png)。

- 第一次玩，请点[新建存档](Unreal/DeadAir/Review/desk-new-campaign.png)，填入不重复的名字（最多 12 个字），选简单、标准或困难，再点「创建并开始」或「创建并开房」。
- 接着玩，选中存档后点「继续游戏」或「从这里开房」。以前玩过的进度会显示为「原有存档」，难度为标准。每次到达新关卡时自动保存，退出后从关卡入口继续。
- 加入别人的房间时，进度由房主保存。队友不用选档，自己的存档也不会变。组队前请让所有人更新到相同版本。
- **删除存档**　回到主菜单，选「开始游戏」，再点要删除的存档名。「读取存档」左侧第三项是[删除存档](Unreal/DeadAir/Review/desk-delete.png)，在「章节回放」下面。核对名字、关卡和难度，再选[确认删除](Unreal/DeadAir/Review/desk-delete-confirm.png)。默认选中「取消」，按 Esc 也能返回。删除会同时移除这份单人和联机进度。

## Windows 玩家更新

**从试玩版 08 升级到 09**　退出游戏后双击 `检查更新.exe`。平时用兼容模式的玩家请双击 `Check-4GB.cmd`。在线更新只更换主程序，需要重启。连不上更新服务时，从 [09 发行页](https://github.com/gjy945/DeadAir/releases/tag/playtest-ue59-windows-09) 下载 `DeadAir-UpdateFix.exe`，放在 `DeadAir.exe` 旁边运行。请全队使用相同版本。

**从试玩版 03 至 07 离线升级**　从本机的下一个版本开始，按 [04](https://github.com/gjy945/DeadAir/releases/tag/playtest-ue59-windows-04) → [05](https://github.com/gjy945/DeadAir/releases/tag/playtest-ue59-windows-05) → [06](https://github.com/gjy945/DeadAir/releases/tag/playtest-ue59-windows-06) → [07](https://github.com/gjy945/DeadAir/releases/tag/playtest-ue59-windows-07) → [08](https://github.com/gjy945/DeadAir/releases/tag/playtest-ue59-windows-08) → [09](https://github.com/gjy945/DeadAir/releases/tag/playtest-ue59-windows-09) 的顺序安装每页的 `DeadAir-UpdateFix.exe`。每个离线补丁都需要完整的上一版。可以联网时直接运行游戏目录里的更新器即可。

**从试玩版 02 升级到 03**　从 [03 发行页](https://github.com/gjy945/DeadAir/releases/tag/playtest-ue59-windows-03) 下载 `DeadAir-UpdateFix.exe`，放在 `DeadAir.exe` 旁边运行。此补丁需要完整的 02 版。

**从试玩版 01 升级到 02**　旧更新器连不上 GitHub，或已经手动放过 `Start-4GB.cmd`，请用浏览器[下载 Windows 离线补丁](https://github.com/gjy945/DeadAir/releases/download/playtest-ue59-windows-02/DeadAir-UpdateFix.exe)（13.7 MB）。退出游戏和更新窗口，把补丁放到游戏根目录，旁边应有 `DeadAir.exe` 和 `DeadAir.update`。双击补丁，点「安装更新」。显示「更新完成」后关闭窗口即可删除补丁。无需解压、导入文件或重新下载游戏。补丁只适用于完整的 Windows 试玩版 01。

**查看代理**　从 02 开始，检查窗口下方会显示「系统代理」「环境代理」或「直连」。打开代理软件里的系统代理开关，点「重新检查」。浏览器插件的代理仅供浏览器使用。菜单、启动器和文件夹里的更新程序使用同一套网络设置。

**显存不足时**　双击 `Start-4GB.cmd` 直接进入，或用 `Check-4GB.cmd` 检查更新后进入。两个入口都用 DX11 和 1280×720 窗口，会调整部分光影。双击 `DeadAir.exe` 仍按正常画质启动。

首个 UE 5.9 Windows 试玩包已带更新器。双击 `DeadAir.exe` 会先检查 [GitHub Releases](https://github.com/gjy945/DeadAir/releases)。有新版时可以边看公告边更新，也可以选择「稍后再说」。检查超时或没有新版会自动进游戏。联机前可打开更新窗口，对照左下角的「本机版本」。

- 在游戏中，回到主菜单，点「操作设置」下方的「检查更新」。查看公告或取消更新都能留在游戏里。选择「更新并重启」后，请留在主菜单。文件准备好后，游戏才会退出并重新启动。进入关卡或联机房间后，更新不会打断这局游戏。
- 在文件夹里，双击 **检查更新.exe** 可以查看公告、继续下载或导入离线包。导入时可以选择完整 ZIP，也可以把同一版本的全部 Windows 分卷放在一起，选择 `.zip.001`。
- 启动前的纯资源更新安装完会直接进入游戏。程序或动态库有变化时，启动器会重启。已经加载到关卡里的资源会在下一次启动时替换。

请保留 `DeadAir.update` 和游戏目录结构。若提示上次更新未完成，关闭游戏，再打开「检查更新」恢复原版，避免手动删除更新目录。安装完整且没有待恢复的更新时，也可以双击 `DeadAir-UE.exe` 离线进入。

以下克隆与打包步骤供开发者使用。自行编译的普通 ZIP 不接收官方签名更新。制作带启动器的发行包请看[发布说明](Unreal/DeadAir/Tools/Updater/README.md)。

## Windows 首次克隆

已克隆好仓库的玩家可直接跳到下方的“后续更新”。首次克隆需要 Git 和 Python 3.11。请为仓库和工作区预留至少 12 GiB，安装引擎和构建另需空间。在存放游戏的上级目录打开 CMD，先下载脚本。命令会先请求 GitHub API，失败后自动换用 GitHub 原始文件地址。

```bat
curl.exe -fL --connect-timeout 8 --max-time 30 -H "Accept: application/vnd.github.raw+json" "https://api.github.com/repos/gjy945/DeadAir/contents/.github/Download-UE5.py?ref=main" -o Download-UE5.py || curl.exe -fL --connect-timeout 8 --max-time 30 --retry 2 https://raw.githubusercontent.com/gjy945/DeadAir/main/.github/Download-UE5.py -o Download-UE5.py
```

等命令结束，出现新的提示符后再单独执行下面这行。只有 `py` 命令的电脑用 `py -3.11` 替换 `python`。

```bat
python -u Download-UE5.py --batch 6
```

[下载脚本](.github/Download-UE5.py)会调用 `git clone`，默认创建跟踪 `origin/main` 的 `DeadAir-UE5-New`。先收到约 100 KiB 的文件清单，出现 `Pending objects` 后开始分批下载。素材齐了才会写出游戏文件。单批超过 10 秒会显示等待时间。HTTP 传输连续 45 秒低于 100 字节/秒时，Git 会停止这次传输，脚本对失败的素材批次减量重试。若最终中断，只重跑上面的 Python 命令，已完成的批次会保留。看到 `Ready` 就能进入工程。

如果旧脚本提示 `is not the expected repository`，请保留 `DeadAir-UE5-New`。在同一上级目录重新下载脚本再继续。新版会检查仓库记录的原始地址，兼容 Git 的 `insteadOf` 地址改写。

如果两个脚本下载地址都连不上，但可以访问 GitHub 仓库，首次克隆时还可以只用 Git 获取脚本。逐行执行，上一条成功后再继续。已经开始下载的目录请直接恢复原来的脚本，不要重复克隆。

```bat
git -c http.version=HTTP/1.1 clone --depth 1 --single-branch --branch main --filter=blob:none --no-checkout https://github.com/gjy945/DeadAir.git DeadAir-UE5-New
git -C DeadAir-UE5-New -c http.version=HTTP/1.1 show HEAD:.github/Download-UE5.py > Download-UE5.py
python -u Download-UE5.py --batch 6
```

## 后续更新

保留 `.git` 目录。在上级目录的 CMD 运行下面一行即可获取新提交，无需重新下载整个工程。

```bat
git -C DeadAir-UE5-New pull --ff-only
```

如果换过目录名，请相应替换命令里的 `DeadAir-UE5-New`。更新源码后需重新打包，已有的游戏程序才会包含这次改动。

## Windows 打包

1. 拉取或解压完整仓库。打开 [Epic Games 启动器](https://www.unrealengine.com/download)，在「虚幻引擎 → 库」找到「引擎版本」。有版本卡片就直接点卡片上的版本号，没有卡片才需要点加号。选择 **5.9 系列**，再点这张卡片上的「安装」。如果每个系列只列一项，选 5.9.0。只打 Windows 包时可跳过其他目标平台、调试符号、模板和示例。安装选项显示所需磁盘空间。另装 [Visual Studio 2026 的「使用 C++ 的游戏开发」工作负载](https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine?application_version=5.9)，包含 MSVC 14.50 和 Windows SDK，以及 [64 位 Python 3.11](https://www.python.org/downloads/release/python-3119/)。首次打包需要联网下载缺少的素材处理工具。
2. 双击 [Build-Windows.cmd](Unreal/DeadAir/Build-Windows.cmd)。首次构建会准备模型、声音与地图。若已在其他盘安装引擎，可将环境变量 `UE_ROOT` 指向包含 `Engine` 的安装目录。
3. 成功后会打开 `Unreal\DeadAir\Saved\Builds\Windows`。双击其中的 `DeadAir.exe` 开始游戏。发给队友时请复制整个 Windows 文件夹。

**给队友打包**时，在装有 Windows 版 UE 的构建机上，从仓库根目录执行下面的命令。它会用打包后的程序逐关启动检查，全部通过再压缩。玩家只需要 `Unreal\DeadAir\Saved\Builds\DeadAir-Windows-x64.zip`，同目录的 `.sha256` 文件用于核对下载是否完整。

```bat
Unreal\DeadAir\Build-Windows.cmd --zip
```

安装后可在 `Unreal\DeadAir` 目录打开命令提示符，运行 `Build-Windows.cmd --check`。命令会读取本机引擎的实际版本，检查通过仅表示找到了必需文件。完整日志位于 `Unreal\DeadAir\Saved\Logs\Build-Windows.log`。目录不可写时查看 `%TEMP%\DeadAir-Build-Windows.log`。

### 点了安装没有弹窗

按 `Alt + Tab` 看是否有协议或安装位置窗口，再看启动器左侧「下载」有没有 UE 任务。已有任务时，先查看进度和暂停状态。没有窗口也没有任务时，可按以下顺序排查。

1. 从 Windows 右下角托盘右键退出 Epic，重新启动后再试。选择 5.9 时以版本卡片为准，右上角可能指向其他版本。
2. 若仍然无响应，完全退出 Epic。按 `Win + R` 打开 `%LOCALAPPDATA%\EpicGamesLauncher\Saved`。把其中存在的 `webcache`、`webcache_4147`、`webcache_4430` 文件夹改成尚未使用的备份名，例如 `webcache.old`。保留 Logs 和其他目录。重新启动，让 Epic 重建缓存。
3. 如果仍然没有窗口，记下点击时间，到 `%LOCALAPPDATA%\EpicGamesLauncher\Saved\Logs` 查看最新启动器日志。求助时只截取对应时间的报错，隐去账号、令牌和网址参数。

[Epic 安装说明](https://dev.epicgames.com/documentation/en-us/unreal-engine/install-unreal-engine?application_version=5.9) · [官方清理缓存步骤](https://www.epicgames.com/help/c-32735058/c-36403860/pc-a20673770) · [服务状态](https://status.epicgames.com/)

## 工程

[UE5 工程文件](Unreal/DeadAir/DeadAir.uproject) · [操作、联机与构建](Unreal/DeadAir/README.md) · [关卡路线，含剧透](Unreal/DeadAir/Route.md) · [实机画面与性能记录](Unreal/DeadAir/LookReview.md) · [素材授权](CREDITS.md)

原始素材放在 `Unreal/DeadAir/SourceAssets` 和 `Unreal/DeadAir/Scans`。转换文件、引擎缓存、生成的地图与可执行文件在本地构建，不随源码分发。
