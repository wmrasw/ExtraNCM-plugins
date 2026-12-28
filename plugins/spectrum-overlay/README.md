# 最上层频谱

在客户端页面最上层绘制实时音频频谱。

- 需要 ExtraNCM ≥1.0.0（`engines.extrancm`）、网易云音乐 ≥3.1.41（`engines.ncm`）与 v2 API ≥2.0（`api_version: "2.0"`）；
- 需要 ExtraNCM 伴生助手（由主仓库 `npm run build:helper` 构建）；
- 使用 v2 权限 `audio.fft`；
- helper 不可用时自动隐藏，不影响客户端；
- 纯页面叠加，`z-index: 2147483647`，`pointer-events: none`；
- 不修改客户端文件；
- 监听器、FFT 流与 DOM 均由 `ctx.dispose` 清理（包括 `ctx.audio` 不可用等提前返回路径）。

## 调试浮窗

默认在右上角显示频谱调试浮窗：

- 状态 / streamId
- updates / fps
- 数据 age（从 helper 采样到页面收到）
- 当前 bins、max、avg
- 错误信息

点 × 关闭；按 `Ctrl+Alt+Shift+S` 重新打开。开关保存在 `ctx.storage`（key `debugOpen`，默认开启），不再读写全局 `localStorage`。

## 版本记录

- **1.1.2**：补全 `api_version` 与 `engines`（ncm ≥3.1.41 / extrancm ≥1.0.0 / api ≥2.0）；修复 `ctx.audio` 不可用等提前返回以及 `openFFT` 等待期间卸载时的监听器/FFT 流清理泄漏；调试窗开关改用 `ctx.storage`，调试关闭时裁剪 `stats.times`。
- **1.1.1**：自动增益、峰值帽与调试浮窗。
