# 桑多涅 · 工坊自习室 macOS 版（Sandrone Focus macOS）

基于 [ShiYuhao0913/Sandrone-focus](https://github.com/ShiYuhao0913/Sandrone-focus) 灵感移植并二创的 **macOS 通用版（Apple Silicon + Intel）** 离线专注自习应用。采用 **Tauri v2 + React + TypeScript + Three.js + Blender PBR 3D 资产** 构建，完整延续原版深海蓝与暖黄铜发条工坊 UI 风格。

## 核心特性

1. **首次启动交互式使用说明书**
   - 首次打开自动弹出 4 页交互式说明书，涵盖离线语音、macOS 隐私权限直达、任务报备流程与 3D 机械城玩法（随时可在侧栏或设置中重新查看）。
2. **46 条本地离线中文语音 & macOS 原生前台监督**
   - 内置 46 条离线合成语音，无需 API Key 或联网。
   - 通过 macOS 原生 `System Events`、`osascript` 与 `IOHIDSystem` 识别前台应用、Safari / Chrome / Arc / Edge 网站域名与空闲时长。
   - 支持「报备此页」「学习报备」「工作沟通（5 分钟）」「语音 / 仅文字 / 静默校准」三种模式。
3. **macOS 顶部菜单栏实时倒计时常驻**
   - 支持收起到顶部菜单栏，并在状态栏实时显示剩余专注时长；左键唤回，右键一键暂停、报备或结束复盘。
4. **任务看板 · 日程时间轴 · 专注分析 · 齿轮复盘**
   - 完整移植原版齿轮折算与专注品质评分算法，支持分组拖拽、子任务加成、周/日日程排期与七日专注趋势统计。
5. **Blender PBR 精修 3D 机械城 & 三层私邸**
   - 使用 Blender 重新建模并配以黄铜、青铜、铜绿穹顶、胡桃木与暖光玻璃 PBR 材质，导出 5 套 `.glb` 资产（机械承重塔、云轨列车、发条巡检人偶、蒸汽工坊、三层私邸）。
   - Three.js 实时渲染河心岛夜景/日景、旋转广场齿轮、云轨列车环线、巡检人偶巡航、竣工预览与三层私邸 6 间翼房自由排布/跨层搬家。

## 下载与安装（macOS）

从本仓库 **Actions → Build macOS Universal App** 的构建产物或 **Releases** 下载 `.dmg` 安装包（Universal 通用版，支持 M1/M2/M3/M4 与 Intel Mac）。

> **首次打开提示**：由于应用未经过 Apple 商业开发者公证，首次启动如提示「无法验证开发者」，请右键点击应用选「打开」，或在「系统设置 → 隐私与安全性」点击「仍要打开」。

## 本地开发

```bash
npm install
npm run dev      # 浏览器预览 UI 与 3D 机械城（带前台切换模拟器）
npm run tauri dev # macOS 本地运行 Tauri 原生桌面窗口
```

## 致谢与素材说明

- 原版创意、规则设计、桑多涅立绘 (`portrait.png`)、发条人偶图标 (`Workshop.ico`)、机械城参考图及 46 条预合成语音均 1:1 沿用自 [ShiYuhao0913/Sandrone-focus](https://github.com/ShiYuhao0913/Sandrone-focus)（原版仅限 Windows WPF）。
- 5 套精修 3D `.glb` 机械城资产由 Blender PBR 重新建模并导出，配合 Three.js 实时渲染。
- 本项目为学习与交流用途的非官方同人衍生移植，角色版权归原著作权方所有。
