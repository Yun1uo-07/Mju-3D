# 数据与素材来源

Mju-3D 是个人制作的非官方校园模型，与学校官方地图和导航服务相互独立。仓库中的 [MIT 许可](LICENSE) 适用于原创代码和文档。其他材料按各自的来源说明使用。

## 校园模型

- 校园几何取自 [Mju-tool 的公开数据快照](https://github.com/Yun1uo-07/Mju-tool/tree/d291347ba24f3ad9e209424909c3407f46b8ed41/app/src/main/assets/web/data)，原始来源为[学校地图](https://ksh.mju.edu.cn/campus-map-web/index)。保留重建场景需要的图层、路网和部分楼层数据。地点记录只保留名称、位置与地址等字段。
- 地图数据及以其为基础的网页、模型和渲染素材沿用原项目的学习及个人使用范围。MIT 许可不授予校方标识、第三方地图数据或影像的权利。其他用途请向相应权利人确认。
- [校园总平面图](https://www.minhou.gov.cn/xjwz/zwgk/ghjh/zxgh/202309/P020230918609339823541.pdf)与[实验实训中心方案](https://www.minhou.gov.cn/xjwz/zwgk/ghjh/zxgh/202309/P020230918609341442764.pdf)用于核对体量、层次和道路关系。图书馆参照[楼层导览](https://lib.mju.edu.cn/3702/list.htm)，校门与广场参照[学校风光照片](https://idec.mju.edu.cn/4247/list.htm)。
- [校园全景漫游](https://www.720yun.com/vr/576jz7hkkk9)、[闽院酒店照片](https://hotels.ctrip.com/hotels/11159537.html)及个人参考视频用于目视比对。发布包未附这些原始影像。开发版可选底图由 Esri World Imagery 提供，缓存仅留在本地。

## 材质和软件

- [Poly Haven](https://polyhaven.com/license) 的 CC0 贴图与环境光清单见 [output/scans/README.md](output/scans/README.md)。其许可范围仅限相应资产。
- 浏览器使用 [Three.js](https://github.com/mrdoob/three.js) 和 [Lucide](https://github.com/lucide-icons/lucide)。构建脚本会将相关许可文本和字体说明写入网页。打包与测试使用 esbuild 和 Playwright Core，几何处理使用 NumPy 与 Shapely。
- 交互设计参考 [swjtu-3d](https://github.com/mukiiiina/swjtu-3d)。场景根据闽江大学校本部资料构建。
