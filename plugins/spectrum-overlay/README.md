# 最上层频谱

在客户端页面最上层绘制实时音频频谱。

- 需要 ExtraNCM 伴生助手（`npm run build:helper`）；
- 使用 v2 权限 `audio.fft`；
- helper 不可用时自动隐藏，不影响客户端；
- 纯页面叠加，`z-index: 2147483647`，`pointer-events: none`；
- 不修改客户端文件。

## 调试浮窗

默认在右上角显示频谱调试浮窗：

- 状态 / streamId
- updates / fps
- 数据 age（从 helper 采样到页面收到）
- 当前 bins、max、avg
- 错误信息

点 × 关闭；按 `Ctrl+Alt+Shift+S` 重新打开。
