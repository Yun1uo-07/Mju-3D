# 从源码构建闽大同游

[在线单机](https://yun1uo-07.github.io/Mju-3D/)　·　[玩家教程](PLAY.md)　·　[仓库首页](../README.md)

## 先跑起来

安装 [Node.js 22](https://nodejs.org/)，安装时保留 npm。只构建网页、单机文件和运行局域网服务时，仓库里的模型与贴图已经够用。

### 获取源码

有 Git 时，在准备放项目的目录执行以下命令。

```sh
git clone https://github.com/Yun1uo-07/Mju-3D.git
cd Mju-3D
```

也可以[下载 main 分支 ZIP](https://github.com/Yun1uo-07/Mju-3D/archive/refs/heads/main.zip)，解压后进入 `Mju-3D-main`。看到 `package.json`、`build.mjs` 和 `lite-assets` 就到了项目根目录。下文的命令都在这里运行。

### 安装依赖和预览

```sh
node --version
npm --version
npm ci
npm run pages
npm start
```

1. 第一行应显示 `v22.x.x`。第二行应能打印 npm 版本号。Windows PowerShell 如拦截 `npm.ps1`，改用 `npm.cmd ci`、`npm.cmd run pages` 和 `npm.cmd start`。
2. `npm ci` 读取锁文件，安装 Three.js、Lucide、esbuild 和 Playwright Core。第一次需要联网。
3. `npm run pages` 会先完成游戏构建，再生成网站。看到 `Pages solo build` 后运行 `npm start`。在浏览器里访问 [http://127.0.0.1:8765/Mju-3D/](http://127.0.0.1:8765/Mju-3D/)，保留末尾的斜杠。
4. 看到南门后，试试按 B 切换角色，再按 M 打开地图。切回终端按 Ctrl+C 停止预览。端口冲突时可用 `$env:PORT=8766`（PowerShell）或 `PORT=8766 npm start`（macOS / Linux），以终端打印的地址为准。

**改完代码要重新构建。** 预览服务读取磁盘文件，可以保持开启。另开终端运行 `npm run pages`，成功后刷新页面。只改 README 或教程时不必重建游戏。

## 构建目标

| 命令 | 去哪里看结果 |
| --- | --- |
| `npm run build` | 生成单文件、路线快捷入口、独立校对页和局域网资源 |
| `npm run pages` | 包含上一行，并将单机静态网站写到 `pages/` |
| `npm start` | 用本机 HTTP 服务预览 `pages/`，只监听 127.0.0.1 |
| `npm run room` | 完成构建后开启局域网房间。邀请步骤见[一起玩](PLAY.md#一起玩) |
| `npm run release` | 准备 Windows 运行库后打包两份 ZIP 和校验表，见下方[打包](#打包) |

**离线网页**在 `dist/MJU-Life-World.html`。它嵌入了模型和脚本，能直接双击打开。`dist/1B到二教.html`、`dist/一教洗手间.html` 会跳转到同目录的游戏。`dist/教学楼校对.html` 可以独立打开。

**静态网站**从 `pages/index.html` 读取同目录的分块资源。通过 HTTP 访问，双击文件无法正常加载。构建会按内容摘要检查文件名，保留当前清单引用的文件，并为网页写入单机标记。预览和部署都使用这一套文件。

**局域网房间**读取 `dist/web/index.html.gz` 和 `dist/manifest.json`，每次启动生成新邀请路径。网页资源、二维码与同步请求由 `room.cjs` 处理。GitHub Pages 只提供单机游戏。

## 代码从哪里看

| 入口 | 适合修改的内容 |
| --- | --- |
| [preview/main.js](../preview/main.js)、[页面模板](../recovered-runtime/template.html) | 加载顺序、渲染循环、搜索、楼层和界面 |
| [preview/walk.js](../preview/walk.js)、[镜头控制](../preview/camera-input.js) | 走路、切换视角、骑行、自动漫游 |
| [教学楼通行](../preview/teaching-motion.js)、[风雨廊](../preview/gallery-route.js)、[沿线细节](../preview/gallery-details.js) | 楼梯与平台、连廊、路线起点、取景角度 |
| [preview/world-menu.js](../preview/world-menu.js)、[preview/commons.js](../preview/commons.js) | 游戏手机、角色、宿舍和校园活动 |
| [preview/characters.js](../preview/characters.js)、[preview/driver.js](../preview/driver.js) | 可选角色、6 号小白的驾驶与乘车 |
| [楼层平面](../survey/plans.json)、[校对页](../preview/plan-board.js) | 楼层轮廓、门位、用途和反馈导入导出 |
| [room.cjs](../room.cjs)、[friends.cjs](../friends.cjs) | 房间服务、成员状态、组队与比赛 |
| [build.mjs](../build.mjs)、[打包](../scripts/pack-web.mjs)、[加载](../preview/assets.js) | 内嵌单机文件、模型拆分、下载和解压 |
| [scripts/pages.mjs](../scripts/pages.mjs)、[在线检查](../scripts/check-pages.mjs) | 静态站点生成和浏览器回归检查 |

### 练习一次小改动

打开 `preview/gallery-route.js`，在 `prepareGalleryViews` 里找到 `walk1B`，修改它后面的中文地点名，保留 `walk1B` 这个书签键。运行 `npm run pages`，打开[本机 1B 路线](http://127.0.0.1:8765/Mju-3D/#walk1B)。按 J，在快速传送列表里核对新名称。再用 `npm run test:gallery` 检查路线能否走通。

### 模型和原始资料

[资源清单](../lite-assets/manifest.json)将逻辑名映射为压缩文件。文件名是内容 SHA-256 的前 24 个十六进制字符加 `.bin`。构建检查每一个输入，网页发布时再检查输出。不要把文件名手动改成模型名。

只有从原始导出重做资源时才运行 `npm run assets`。这个步骤需要自行准备与 [lite-assets.py](../scripts/lite-assets.py) 匹配的 `output/`、Python、NumPy 和 Pillow。这里发布的是游戏源码及构建输入，不含现场反馈原件、私人影像和整套建模工程。修改网页时保持 `lite-assets/` 原样即可。

## 测试

先运行 `npm run pages`。基础检查不需要浏览器，其余交互检查默认启动已安装的 Microsoft Edge。触屏检查使用浏览器模拟视口与触摸输入。

```sh
npm test
npm run test:pages
npm run test:gallery
```

| 可选命令 | 检查内容 |
| --- | --- |
| `npm run test:022` | 角色切换、相遇挑战、双端联机与存档兼容 |
| `npm run test:teaching17` | 教学楼通行、校对页、标注导入导出、按门牌签到 |
| `npm run test:first` | 一教连续上下楼、门口碰撞、侧墙与跨楼 |
| `npm run test:access` | 一至三教 18 层门位、楼梯平台及连通图。另需 Python、NumPy、OpenCV、Pillow 和 Windows 微软雅黑字体 |
| `npm run test:launcher` | 在 Windows 上检查中英文开房入口和端口回退 |

测试截图和报告在 `check/`。`test:access` 生成的 `check/教学楼入口复核.html` 可按楼栋和楼层查看。测试检查的是游戏模型。浏览器回归通过后仍建议用目标手机实际试走。

测试静态网站时也可以使用已安装的 Chrome。PowerShell 下先运行 `$env:BROWSER_CHANNEL='chrome'`，然后执行 `npm run test:pages`。该脚本会在临时端口下模拟 `/Mju-3D/`，验证清单、地图、角色切换、3A101 导航和触屏带路，检查有没有向房间接口发请求。

## 部署单机网站

1. 在干净的源码目录运行 `npm ci`、`npm run pages`、`npm test`、`npm run test:pages`。
2. 打开 `pages/`，确认有 `.nojekyll`、`index.html` 和按哈希命名的 `.bin` 文件。只发布这个目录的**内容**，包括点开头的文件。不要把本机的 `dist/`、`check/`、运行库或原始资料放进站点。
3. 本项目使用 `gh-pages` 分支的根目录。维护自己的副本时，将站点文件放到独立发布分支根目录，清掉分支中不再引用的旧资源，检查提交内容后推送。在仓库 Settings → Pages 中选该分支和根目录。
4. 等站点构建完成，用下方命令复核。发布自己的副本时换成自己的站点地址，并保留末尾斜杠。

```sh
npm run test:pages -- https://yun1uo-07.github.io/Mju-3D/
```

如果提示站点版本或清单不匹配，先确认构建已完成、源码与站点来自同一次构建。只更新 HTML 而漏传模型会导致加载失败。

## 打包

单独发布离线 HTML 时，直接取构建生成的 `dist/MJU-Life-World.html`。要同时生成联机包和离线包，在 Windows 上准备 Python 3 和 [Node.js 22.19.0 Windows x64](https://nodejs.org/dist/v22.19.0/)。核对来源和签名后，将对应的 `node.exe` 放进 `runtime/`，保留匹配的 [Node 许可](../runtime/Node-LICENSE.txt)。

```sh
npm run build
npm run test:launcher
npm run release
```

检查 `dist/` 中的 `MJU-Life-World-Solo.zip`、`MJU-Life-World-LAN-win64.zip`、单文件 HTML 和 `SHA256SUMS.txt`。前者解压后测试断网启动，后者解压后测试开房。源码仓库忽略 `runtime/node.exe`。素材说明见 [NOTICE.md](../NOTICE.md)。

Windows 用户可以用下方命令核对已下载的包，将输出的哈希与同一次发布的 `SHA256SUMS.txt` 对照。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\MJU-Life-World-Solo.zip
```
