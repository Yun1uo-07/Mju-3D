# 开发指南

## 构建和目录

在仓库根目录执行命令。已用 Python 3.13、Node.js 22 和 Edge 验证。先按 [README](../README.md) 安装依赖。

| 路径 | 用途 |
|---|---|
| `data/` | 校园建筑、楼层、路网及地表图层 |
| `export_campus_3d.py` | 将经纬度转换到校园局部坐标，配准楼层并生成分件 |
| `academic.py`、`landmarks.py`、`hotel.py` | 教学楼、重点建筑与酒店 |
| `crossings.py`、`promenades.py` | 桥梁、步道和车行道 |
| `geom_builder.py`、`glb_writer.py` | 网格构建与二进制 glTF 输出 |
| `preview/` | 场景、角色、导航、交互与材质 |
| `output/scans/` | 随仓库提供的材质。清理生成物时请保留这一目录 |
| `site_report.py` | 生成本地校核表，用于对照桥位、楼层和图层范围 |
| `dist/`、`pages/` | 本地离线产物、静态站点。都由构建命令生成 |

```sh
npm run generate
npm run build
npm run pages
npm test
node check-pages.mjs
```

执行 `npm start` 启动开发服务器，修改前端后刷新浏览器。只改前端时可跳过模型生成。修改 Python 几何代码或数据时重新执行 `generate`，然后重新打包。离线包的两个 HTML 文件需要放在同一个目录里，校核表才能定位到漫游网页。

线上版预加载按内容命名的压缩资源。发布时使用新生成的 `pages/` 内容，保留 `.nojekyll`，将静态文件放在 `gh-pages` 分支根目录。可运行 `node check-pages.mjs https://yun1uo-07.github.io/Mju-3D/` 检查已部署版本。离线版把资源嵌入一个 HTML，两种版本都不请求卫星瓦片。

## 校准和测试

- 场景以米为单位，X 向东、Y 向上、Z 向南。Python 几何大多采用东、北平面坐标，转换到 glTF 时将北向坐标取负。原点保存在 `output/campus_meta.json` 的 `origin` 中。
- 教学楼使用首层与总图配准得到的变换，统一处理其他楼层、楼梯与房间。交并比只反映图层吻合程度。1 号教学楼第 7–9 层为钟楼。新华都商学院的地图数据标注 6 层，当前仅按正面可见的主楼 4 层与两翼 3 层估算体量。
- `check-geometry.mjs` 对导出的网格做射线检查，包括桥面引坡、九段路面与通行净空、架空连廊、屋盖和公寓内院。进入室内的楼栋仍可能有楼梯无法连续通行，可改用楼层按钮。
- `test.mjs` 使用断网浏览器检查桌面与模拟触屏。截图位于 `_build/checks/`。默认浏览器为 Edge，在 PowerShell 中可用 `$env:BROWSER_CHANNEL='chrome'` 切换到已安装的 Chrome。
- `npm run model` 导出整校静态 GLB，包含建筑、植被、标识和贴图。动画、可控角色和动态水面由网页运行时提供。部分查看器会忽略凹凸扩展。实验性的 `ue5_import_campus.py` 需在 Unreal 编辑器内执行，读取的是 `output/` 分件。

## 录制与本地全景

安装 `python -m pip install imageio-ffmpeg` 或将环境变量 `FFMPEG_PATH` 指向 FFmpeg 可执行文件，然后执行 `npm run tour`。运行 `node record-tour.mjs` 录制南门路线，添加 `--arcades` 录制教学楼、图书馆与酒店路线。

全景是可选的本地校核工具。校方照片不会参与校园构建。仅在允许保存和处理相应影像时使用。菜单和图块由第三方站点提供，可能随站点更新而变化。

1. `node collect-views.mjs` 读取公开菜单及浏览器加载的图块。用 `--missing` 跳过缓存已齐的校区。
2. `node project-views.mjs` 将本地缓存的六面图重投影为 2∶1 图片。
3. `npm run gallery` 生成本地图库并检查场景切换。重新运行 `npm run build` 让校核表链接到本地图库。
4. `node capture-campus.mjs` 通过漫游网页导出取景图。再次运行 `npm run gallery` 可在支持的场景中对照实景与模型。

发布前只选择三维网页和模型等明确的发布文件。不要上传整个 `dist/` 或 `_build/`。
