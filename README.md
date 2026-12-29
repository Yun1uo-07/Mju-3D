# Mju-3D · 漫游闽大

## 闽大同游 · 开放校园 0.22.0

选奶娃或奶蛋，在校园里散步、骑电动车、开接驳车。也可以邀同学组队，在同一局域网里玩双人接力和合作寻宝，最多 6 人同游。

**[游戏源码与玩法](mju-life-world/README.md)　·　[操作手册](mju-life-world/PLAY.txt)　·　[更新记录](CHANGELOG.md)**

[![奶娃和奶蛋的校园合影](mju-life-world/docs/partners.png)](mju-life-world/README.md)

安装 Node.js 22 后，在仓库根目录执行以下命令。

```sh
cd mju-life-world
npm ci
npm run build
```

双击 `dist/MJU-Life-World.html` 可单机离线游玩。在同一目录运行 `npm run room` 可开房，手机扫码加入。模型与关卡的使用范围见[同游素材说明](mju-life-world/NOTICE.md)。

## 经典版 · 校园三维漫游

GitHub Pages 和下方 v1.0.0 下载链接对应经典版。开放校园的联机功能由房主电脑提供。

**[在线漫游](https://yun1uo-07.github.io/Mju-3D/)　·　[下载离线版](https://github.com/Yun1uo-07/Mju-3D/releases/download/v1.0.0/Mju-3D-offline.zip)　·　[42 秒巡游视频](https://github.com/Yun1uo-07/Mju-3D/releases/download/v1.0.0/Mju-3D-tour.mp4)　·　[下载 GLB 模型](https://github.com/Yun1uo-07/Mju-3D/releases/download/v1.0.0/Mju-3D.glb)**

从南门的校名石出发，沿林荫道走到芙蓉广场，穿过教学楼之间的风雨连廊，再去青芝河畔看日落。

Mju-3D 是一个非官方的闽江大学校本部三维漫游项目。用 Python 将地图和楼层数据转换为 glTF 模型，在浏览器中用 Three.js 渲染。支持电脑和手机，也可以下载后断网使用。

[![校本部鸟瞰，中央花园与教学楼](docs/images/campus.jpg)](https://yun1uo-07.github.io/Mju-3D/)

## 从这里开始

| 想去哪里 | 可以试试 |
| --- | --- |
| [南门](https://yun1uo-07.github.io/Mju-3D/#gate) | 选择第三人称漫游，跟随背包学生沿中轴走向芙蓉广场 |
| [风雨连廊](https://yun1uo-07.github.io/Mju-3D/#gallery) | 从石板路穿过 1、2 号教学楼之间的架空层 |
| [教学楼 1 号](https://yun1uo-07.github.io/Mju-3D/#04001) | 在图层中查看楼翼和钟楼，或搜索 `3A101` 定位教室 |
| [博学广场](https://yun1uo-07.github.io/Mju-3D/#boxue) | 穿过图书馆中部的开放空间，查看两侧大厅 |
| [综合体育馆](https://yun1uo-07.github.io/Mju-3D/#04043) | 从空中查看弧形屋盖、双跨球场顶棚和公寓内院 |
| [青芝河](https://yun1uo-07.github.io/Mju-3D/#river) | 切到黄昏，按 H 隐藏界面，拍一张校园风景照 |

| 林荫道 · 第三人称 | 图书馆前庭 |
| --- | --- |
| ![第三人称步行](docs/images/walk.jpg) | ![蓝顶八角楼与图书馆](docs/images/library.jpg) |
| **综合体育馆** | **青芝河 · 黄昏** |
| ![体育馆和球场](docs/images/gym.jpg) | ![河面倒影](docs/images/river.jpg) |

## 漫游操作

使用支持 WebGL 2 的现代浏览器并开启硬件加速。网页版首次访问会加载约 41 MiB 的资源。网络较慢时，可从 [Releases](https://github.com/Yun1uo-07/Mju-3D/releases) 下载离线包，完整解压后打开 `漫游闽大.html`。同目录下的 `校园校核表.html` 可查看桥位、教学楼分层和图书馆动线。

| 操作 | 电脑 | 手机 |
| --- | --- | --- |
| 鸟瞰 | 左键旋转、右键平移、滚轮缩放 | 单指旋转、双指缩放或平移 |
| 步行和跑步 | WASD 移动，按住 Shift 跑步 | 方向键移动，点「跑步」 |
| 环顾和切换视角 | 拖动画面，V 切换第一或第三人称 | 拖动画面，点右下角视角按钮 |
| 退出漫游 | Esc | 点「退出漫游」 |

首版收录 112 栋建筑的地图记录，教学楼 1–3 号、新图书馆和音乐厅有室内分层。模型含 8 座桥、98 片运动场地和 3,992 个树木点位。树位含程序生成的补植。部分楼梯、屋顶、立面、道路和家具依据影像估算，路线仅供体验，请以现场标识为准。

## 本地运行

建议使用 Python 3.11–3.13 和 Node.js 22，先安装 [Git](https://git-scm.com/)。下列命令适用于 Windows PowerShell。

```powershell
git clone https://github.com/Yun1uo-07/Mju-3D.git
Set-Location Mju-3D
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run generate
npm.cmd start
```

在 macOS 或 Linux 上，使用 `python3 -m venv .venv` 和 `source .venv/bin/activate`，把 `npm.cmd` 换成 `npm`。启动后访问 [本机预览](http://127.0.0.1:8765/preview/)。生成模型所需的数据和材质已随源码提供。

| 命令 | 用途 |
| --- | --- |
| `npm run generate` | 从 `data/` 重建室内外 GLB、场景描述和步行路网 |
| `npm run build` | 输出离线网页和校核表到 `dist/` |
| `npm run pages` | 输出可部署到子路径的静态站点到 `pages/` |
| `npm test` | 对已生成的模型和离线网页做几何、桌面与触屏测试 |
| `node check-pages.mjs` | 在本地子路径测试静态站点和漫游切换 |
| `npm run model` | 导出包含材质和植被的 `dist/MJU-Campus.glb` |
| `npm run tour` | 录制 720p 巡游短片 |

测试、整校导出和录制需要本机 Edge，使用 Chrome 时设置环境变量 `BROWSER_CHANNEL=chrome`。录制另需 FFmpeg，详见[开发指南](docs/DEVELOPMENT.md)。

## 资料、许可与反馈

- 本项目由 [Mju-tool](https://github.com/Yun1uo-07/Mju-tool) 的校园地图工作独立出来。交互设计参考 [swjtu-3d](https://github.com/mukiiiina/swjtu-3d)。
- 原创代码与文档采用 [MIT](LICENSE) 许可。地图和楼层数据沿用原项目的学习及个人使用范围。第三方素材及衍生模型的使用说明见[数据与素材来源](NOTICE.md)。公开版本未附校方全景照片、卫星瓦片或个人参考视频。
- 发现楼号、道路或桥位不准确时，欢迎[提交 Issue](https://github.com/Yun1uo-07/Mju-3D/issues/new)。请写明位置、朝向和预期情况，截图标出问题处即可。详情见[贡献指南](CONTRIBUTING.md)。
