# 数据与素材来源

Mju-3D 是个人制作的非官方校园模型，与学校官方地图和导航服务相互独立。仓库中的 [MIT 许可](LICENSE) 适用于原创代码和文档。其他材料按各自的来源说明使用。

## 校园模型

- 校园几何取自 [Mju-tool 的公开数据快照](https://github.com/Yun1uo-07/Mju-tool/tree/d291347ba24f3ad9e209424909c3407f46b8ed41/app/src/main/assets/web/data)，原始来源为[学校地图](https://ksh.mju.edu.cn/campus-map-web/index)。保留重建场景需要的图层、路网和部分楼层数据。地点记录只保留名称、位置与地址等字段。
- 地图数据及以其为基础的网页、模型和渲染素材沿用原项目的学习及个人使用范围。MIT 许可不授予校方标识、第三方地图数据或影像的权利。其他用途请向相应权利人确认。
- [校园总平面图](https://www.minhou.gov.cn/xjwz/zwgk/ghjh/zxgh/202309/P020230918609339823541.pdf)与[实验实训中心方案](https://www.minhou.gov.cn/xjwz/zwgk/ghjh/zxgh/202309/P020230918609341442764.pdf)用于核对体量、层次和道路关系。图书馆参照[楼层导览](https://lib.mju.edu.cn/3702/list.htm)，校门与广场参照[学校风光照片](https://idec.mju.edu.cn/4247/list.htm)。
- [校园全景漫游](https://www.720yun.com/vr/576jz7hkkk9)、[闽院酒店照片](https://hotels.ctrip.com/hotels/11159537.html)及个人参考视频用于目视比对。发布包未附这些原始影像。发布的网页不加载卫星底图。

## 材质和软件

- [Poly Haven](https://polyhaven.com/license) 的五组 CC0 贴图用于[草坪](https://polyhaven.com/a/grass_ground)、[道路](https://polyhaven.com/a/asphalt_02)、[路砖](https://polyhaven.com/a/concrete_pavement)、[墙面](https://polyhaven.com/a/white_plaster_02)和[树皮](https://polyhaven.com/a/japanese_camphor_bark)。其许可范围仅限相应资产。
- 浏览器使用 [Three.js](https://github.com/mrdoob/three.js) 和 [Lucide](https://github.com/lucide-icons/lucide)。构建脚本会将相关许可文本和字体说明写入网页。打包与测试使用 esbuild 和 Playwright Core，可选通行图检查使用 NumPy、OpenCV 和 Pillow。
- 交互设计参考 [swjtu-3d](https://github.com/mukiiiina/swjtu-3d)。场景根据闽江大学校本部资料构建。

## 闽大同游

- 校外地形使用 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)，原数据汇总及署名见 [Tilezen 数据来源](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。校内为平整工程基准，外圈过渡到原地形。
- 校门草坪、钟楼、办学理念石、致强田径场参考[学校校园风光](https://idec.mju.edu.cn/4247/list.htm)，图书馆参考[校图书馆](https://lib.mju.edu.cn/3702/list.htm)。实景图未分发。
- Windows 局域网版包含 [Node.js 22.19.0](https://nodejs.org/dist/v22.19.0/) 的 Windows x64 运行库，所附完整声明见 [Node-LICENSE.txt](runtime/Node-LICENSE.txt)。

## 生活区和河岸

- 校园建筑篇 https://mp.weixin.qq.com/s?__biz=MjM5MTk2MTIxMQ==&mid=2651054184&idx=1&sn=15c93145637efe2735dd52227c0e3055
- 仅用作外观与位置核对。校方照片、全景原图和地图影像未拷入试玩包。社区牌、门厅、栈道分支及高度均含估计，场景不能用作校园导航、工程测量或无障碍通行保证。

## 学生公寓门厅

[学校全景](https://www.720yun.com/vr/576jz7hkkk9) 的明达社区 5 号楼门口和大厅用来核对入口、闸机、木格栅吊顶及桌椅。[学校学生社区介绍](https://www.mju.edu.cn/2023/1023/c1437a159232/page.htm) 用于理解社区功能。门厅尺寸、其他公寓闸机数量、服务窗的实际用途和朝向未经测量。普通公寓按用户提供的典型布局推定。蓝色读卡界面、指示灯、闸翼与虚构公告由程序绘制。没有打包全景原图或真实身份资料。生管室仅为场景模型，游戏模拟与实际门禁系统无连接。

## 实景与角色

校园细节参考了实地拍摄的照片和现场标注，部分门窗、楼梯、连廊及地面高差仍为估算。仓库不附个人原片、原视频、拍摄元数据或现场反馈原件。

本版可选角色为奶娃和奶蛋。造型参考项目提供的角色设定图，通过网格和程序化材质实现。设定原图未打包。代码的 MIT 许可不包含第三方角色形象、校徽、校名标识、地图、照片及相关衍生素材。再次发行或商用前，请分别核实相应权利。

## 局域网组件

开房二维码由随附的 [QRCode](runtime/QRCode/LICENSE) 生成，另见 [原始作者许可](runtime/QRCode/LICENSE-Arase.txt)。源码仓库不附 Windows 可执行文件。
