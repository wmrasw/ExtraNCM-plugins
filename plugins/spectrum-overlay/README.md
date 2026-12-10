# 最上层频谱

在客户端页面最上层绘制实时音频频谱。

- 需要 ExtraNCM 伴生助手（`npm run build:helper`）；
- 使用 v2 权限 `audio.fft`；
- helper 不可用时自动隐藏，不影响客户端；
- 纯页面叠加，`z-index: 2147483647`，`pointer-events: none`；
- 不修改客户端文件。

~~~js
const stream = await ctx.audio.openFFT({ bins: 64, fps: 30, onData });
~~~
