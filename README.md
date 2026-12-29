# 闽大同游 · Mju-3D

[**进入校园 · 在线单机**](https://yun1uo-07.github.io/Mju-3D/)　 ·　 [下载离线版](https://github.com/Yun1uo-07/Mju-3D/releases/latest/download/MJU-Life-World-Solo.zip)　 ·　 [Windows 联机包](https://github.com/Yun1uo-07/Mju-3D/releases/latest/download/MJU-Life-World-LAN-win64.zip)　 ·　 [图文教程](docs/PLAY.md)

从闽江大学南门出发，和奶娃、奶蛋一起逛校园。沿中轴走到芙蓉广场，坐上 6 号「小白」，也可以钻进教学楼，找找下一节课的教室。

[![点击进入单机版。奶娃站在南门校名石前，右下角可开启去芙蓉广场的自动漫游](docs/images/pages-desktop-entry.jpg)](https://yun1uo-07.github.io/Mju-3D/)

## 第一次来，试试这条路

打开 [1B 到二教](https://yun1uo-07.github.io/Mju-3D/#walk1B)，点右下角 **沿风雨廊去二教 C 座**。角色会自己走完全程。想在廊下停一停，再点一次就能暂停。

| [一教到二教 · 风雨廊](https://yun1uo-07.github.io/Mju-3D/#walk2C) | [二教到三教 · 风雨廊](https://yun1uo-07.github.io/Mju-3D/#walk3C) |
| --- | --- |
| [![一教与二教之间的浅色地砖、廊柱和石凳](docs/images/gallery-desktop-walk2C.jpg)](https://yun1uo-07.github.io/Mju-3D/#walk2C) | [![从二教望向三教的风雨廊](docs/images/gallery-desktop-walk3C.jpg)](https://yun1uo-07.github.io/Mju-3D/#walk3C) |

想自己走，用 **WASD** 移动，按 **V** 换视角，**F** 骑车，**E** 互动。手机上用左下摇杆移动，右手拖动画面。点游戏里的「手机」可以选角色、看地图、开小白或参加校园周赛。

## 选一种玩法

| 想做什么 | 从这里开始 |
| --- | --- |
| 现在就玩 | [打开单机版](https://yun1uo-07.github.io/Mju-3D/)，电脑和手机都能玩，无需安装。首次加载约 20–27 MB |
| 没网也能玩 | [下载单机包](https://github.com/Yun1uo-07/Mju-3D/releases/latest/download/MJU-Life-World-Solo.zip)，完整解压，双击 `MJU-Life-World.html`。也可[只下载这一个网页](https://github.com/Yun1uo-07/Mju-3D/releases/latest/download/MJU-Life-World.html) |
| 和同学一起玩 | 房主在 Windows x64 电脑上[下载联机包](https://github.com/Yun1uo-07/Mju-3D/releases/latest/download/MJU-Life-World-LAN-win64.zip)，解压并双击 `双击开房.cmd`。同一局域网扫码加入，含房主最多 6 人 |
| 找教室 | 点「退出漫游」，搜索 `3A101`。点结果看楼层，点「导航」看路线。[图解步骤](docs/PLAY.md#找教室) |

**进度保存在当前浏览器。** 在线网页、离线文件和局域网房间分别存档。清理站点数据前请留意。

[玩家教程](docs/PLAY.md)　·　[全部玩法与奖励](PLAY.txt)　·　[发布包和校验值](https://github.com/Yun1uo-07/Mju-3D/releases/latest)　·　[反馈问题](CONTRIBUTING.md)

## 从源码运行

使用 Node.js 22。仓库已经包含构建所需的校园模型和贴图。在仓库根目录执行以下命令。

```sh
npm ci
npm run pages
npm start
```

打开 [本机单机版](http://127.0.0.1:8765/Mju-3D/)。构建同时生成可离线打开的 `dist/MJU-Life-World.html`。用源码开房、运行测试和发布自己的 Pages 见[开发指南](docs/DEVELOPMENT.md)。

## 关于这个校园

这是个人制作的非官方校园游戏。楼层、门位和通行路线含建模推定，实际通行请以现场标识为准。

原创代码和文档采用 [MIT 许可](LICENSE)。地图、角色形象、校方标识和第三方素材有各自的使用范围，见[来源与许可说明](NOTICE.md)。
