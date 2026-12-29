# 开发指南

两个版本都用 Three.js，但有各自的 `package.json`。先选版本，再运行对应命令。下方两组命令都从仓库根目录开始。

| 要改什么 | 命令在哪里运行 |
| --- | --- |
| [开放校园](#开放校园)的角色、任务、房间和教学楼校对 | `mju-life-world/` |
| [经典漫游](#经典漫游)的模型生成、网页和 GitHub Pages | 仓库根目录 |

## 开放校园

使用 Node.js 22。仓库已带构建用的压缩模型和材质，普通开发不需要 Python 或 Blender。

```sh
cd mju-life-world
npm ci
npm run build
npm test
```

构建后打开 `dist/MJU-Life-World.html` 试玩，或执行 `npm run room` 开房。手机加入方式见[玩家指南](../mju-life-world/README.md)。打开 `dist/教学楼校对.html` 可按楼层查看轮廓、标注问题并导出反馈。

### 代码入口

| 文件 | 用途 |
| --- | --- |
| [preview/main.js](../mju-life-world/preview/main.js) | 场景加载与渲染 |
| [preview/characters.js](../mju-life-world/preview/characters.js) | 奶娃、奶蛋和联机角色选择 |
| [room.cjs](../mju-life-world/room.cjs)、[friends.cjs](../mju-life-world/friends.cjs) | 局域网服务、玩家状态、组队和比赛 |
| [survey/plans.json](../mju-life-world/survey/plans.json) | 教学楼分层校对底图 |
| [build.mjs](../mju-life-world/build.mjs)、[资源清单](../mju-life-world/lite-assets/manifest.json) | 校验输入，生成单机网页和联机资源 |

`npm test` 检查房间人数、资源服务、存档和活动规则。装有 Microsoft Edge 时，运行 `npm run test:022` 检查桌面、模拟触屏、双端联机和旧存档。测试输出在 `check/`。

### 可选步骤

- **重建资源**　`npm run assets` 需要本地 `output/` 原始导出文件、Python、NumPy 和 Pillow。清单中的文件名取内容 SHA-256 的前 24 位。仅修改前端时直接运行 `npm run build`。
- **现场标注**　需要继续编辑本地标注时，将环境变量 `MJU_SURVEY_NOTES` 指向匹配的反馈 JSON。原始反馈只用于本地核对。
- **Windows 便携包**　在 Windows 上准备 Python 3，按[运行库说明](../mju-life-world/NOTICE.md)将 Node.js 22.19.0 的 Windows x64 可执行文件放在 `runtime/node.exe`，核实随附许可。构建后执行 `npm run release`，在 `dist/` 取得 `MJU-Life-World-LAN-win64.zip` 和 `SHA256SUMS.txt`。

## 经典漫游

使用 Python 3.11–3.13 和 Node.js 22。另开终端，回到仓库根目录。Windows PowerShell 可执行以下命令。

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run generate
npm.cmd start
```

macOS 或 Linux 使用 `python3 -m venv .venv` 和 `source .venv/bin/activate`，将 `npm.cmd` 换成 `npm`。启动后打开[本机预览](http://127.0.0.1:8765/preview/)。只改前端时刷新页面即可，改动几何或数据后重新运行 `npm run generate`。

### 从地图到模型

| 路径 | 用途 |
| --- | --- |
| `data/`、`export_campus_3d.py` | 读取校园图层，将经纬度转为局部坐标，配准楼层并导出模型 |
| `academic.py`、`landmarks.py`、`hotel.py` | 教学楼、重点建筑和酒店 |
| `crossings.py`、`promenades.py` | 桥梁、步道和车行道 |
| `geom_builder.py`、`glb_writer.py` | 网格构建与二进制 glTF 输出 |
| `preview/`、`output/scans/` | 前端和材质。清理生成物时保留 `output/scans/` |
| `site_report.py` | 生成桥位、楼层和图层校核表 |

场景以米为单位，X 向东、Y 向上、Z 向南。Python 几何通常使用东、北平面坐标，转为 glTF 时将北向坐标取负。原点见 `output/campus_meta.json` 的 `origin`。

教学楼用首层与总图配准，其他楼层、楼梯和房间沿用同一变换。交并比只反映图层吻合程度。一教第 7–9 层为钟楼。新华都商学院的地图标注为 6 层，现有模型按正面可见的主楼 4 层、两翼 3 层估算。

### 构建与验收

| 命令 | 结果 |
| --- | --- |
| `npm run build` | 输出离线网页和校核表到 `dist/`。两页放在一起才能互相定位 |
| `npm test` | 检查网格、离线桌面和模拟触屏。截图保存在 `_build/checks/` |
| `npm run pages` | 将静态网站输出到 `pages/` |
| `node check-pages.mjs` | 在本地子路径验证站点和漫游切换 |
| `npm run model` | 导出整校静态模型 `dist/MJU-Campus.glb` |
| `npm run tour` | 使用 FFmpeg 录制校园巡游 |

测试、整校导出和录制默认使用 Edge。改用 Chrome 时，在 PowerShell 设置 `$env:BROWSER_CHANNEL='chrome'`。

`check-geometry.mjs` 通过射线检查桥面引坡、九段路面与通行净空、架空连廊、屋盖和公寓内院。个别楼梯可能无法连续通行，可改用楼层按钮。

静态 GLB 包含建筑、植被、标识和贴图。动画、可控角色和动态水面由网页运行时提供。部分查看器会忽略凹凸扩展。实验性的 `ue5_import_campus.py` 在 Unreal 编辑器中运行，读取 `output/` 分件。

发布经典版时将 `pages/` 的内容放到 `gh-pages` 分支根目录，保留 `.nojekyll`。部署后用 `node check-pages.mjs https://yun1uo-07.github.io/Mju-3D/` 核验。

### 录制与本地全景

安装 `python -m pip install imageio-ffmpeg` 或设置 `FFMPEG_PATH` 指向 FFmpeg。运行 `node record-tour.mjs` 录制南门路线，加 `--arcades` 录制教学楼、图书馆与酒店路线。

全景用于本地核对，构建校园时无需校方原片。请仅处理有权保存和使用的影像。第三方站点更新后，菜单和图块可能变化。

1. `node collect-views.mjs` 读取公开菜单和浏览器加载的图块。加 `--missing` 跳过已缓存的校区。
2. `node project-views.mjs` 将六面图重投影成 2∶1 图片。
3. `npm run gallery` 生成本地图库并检查场景切换。再运行 `npm run build` 让校核表链接到图库。
4. `node capture-campus.mjs` 导出漫游取景图。再次运行 `npm run gallery` 可对照实景与模型。

发布前逐个核对网页和模型文件，避免将含有本地资料的整个 `dist/` 或 `_build/` 目录上传。
