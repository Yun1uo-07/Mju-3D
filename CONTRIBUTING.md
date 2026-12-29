# 参与 Mju-3D

## 报告校园差异

请在 [Issues](https://github.com/Yun1uo-07/Mju-3D/issues) 中注明使用的是「经典漫游」还是「开放校园」。写明最近的楼号、楼层、道路或取景点，再说明站在哪里、面朝哪里、模型里看到了什么，以及现场的实际情况。可以提供圈出位置的截图。如果是桥位或道路问题，补充两端分别通向哪里会更容易复现。

请仅上传有权分享的材料，遮挡人脸、车牌、个人联系方式和证件信息。不要上传整套全景图库、卫星瓦片或私人聊天文件。

## 修改模型和代码

1. 从 `main` 新建分支，按[开发指南](docs/DEVELOPMENT.md)安装依赖。
2. 建筑修改请标明数据来源、楼号和估算部分。优先修改生成器，保留其他楼栋的默认行为。
3. 修改[开放校园](docs/DEVELOPMENT.md#开放校园)时，在 `mju-life-world/` 运行 `npm run build` 和 `npm test`。修改[经典漫游](docs/DEVELOPMENT.md#经典漫游)时，在仓库根目录运行 `npm run generate`、`npm run build` 和 `npm test`。涉及线上加载时，再运行 `npm run pages` 和 `node check-pages.mjs`。
4. 提交 PR 时列出测试结果。可见效果有变化时，附相同位置和朝向的前后截图。

构建产物、全景缓存和本机配置不提交到主分支。
