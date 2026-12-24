# 闽大同游 0.7.6 · 本地恢复版

## 游玩
- 双击 [MJU-Life.html](dist/MJU-Life.html)，离线运行此前已验收的 0.7.6 原版。
- [Windows 启动器](dist/MJU-Life.exe) 内嵌同一网页。运行 Start-Room.cmd 可以建立局域网房间。
- WASD 移动、Shift 跑步、F 上下车、V 切换视角、B 换角色、G 挥手、J 手帐。
- [教学楼分层与通行对照](dist/教学楼对照.html)
- [校园 Blender 工程](blender/MJU-Life-07.blend) 和 [奶娃工程](blender/MJU-Mascot.blend)

## 后续修改
- preview/ 是从工作记录恢复的分模块前端源码，scripts/ 为建模、打包和验收工具。
- output/ 内的 29 个网页资源由原版 HTML 解包校验，包含建筑 GLB、材质、室内模型、地图数据和导航。
- 上一级目录 data/ 为原始校图数据，建模 Python 模块也恢复至上一级目录。
- 在当前目录执行 npm run build 生成 dist/MJU-Life-rebuilt.html。该开发产物已通过离线启动及 1091 条通行测试。
- 执行 node recovered-runtime/repack.mjs 可从原始运行时代码和资源重新打包，生成与原版 SHA256 完全相同的网页。
- Blender 的重建入口为 blender/restore_scene.py，人物动作为 scripts/poses.mjs 与 blender/actions.py。

[恢复验收及缺失记录](恢复说明.md) · [原版来源与验收](来源与验收.md)
