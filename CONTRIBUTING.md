# 贡献指南

欢迎提交插件、示例与文档改进。官方源只长期维护 `spectrum-overlay`，其他插件来自社区提交。

## 提交插件

请先阅读 [README 的“提交插件”](README.md#提交插件) 与 PR 模板；基本流程：

1. Fork 本仓库；
2. 在 `plugins/<slug>/` 添加插件源码与 `README.md`，可选添加 `previews/<slug>.png`；
3. 运行 `npm ci && npm run build && npm run check`；
4. 提交 PR，填写 PR 模板中的功能、权限、兼容版本与测试信息。

`examples/` 仅用于教学与验证，不进入市场索引；请不要把示例放到 `plugins/`。

## 会检查什么

- `manifest_version: 2`、`injects.Main`、入口文件与 `engines`；
- `permissions` 与实际调用一致，主题 / 播放页 `slots` 正确；
- 有 `ctx.dispose` 清理，无全局 `localStorage` 持久化；
- 无 native DLL、无客户端本体修改 / 降级、无 taskkill / 替换启动器；
- 插件有 README、版本与兼容说明，包内无无关大文件。

完整规则见 [ExtraNCM publishing](https://github.com/wmrasw/ExtraNCM/blob/master/docs/plugin/publishing.md)。

## 许可与版权

- 插件作者保留自己插件的版权，请在插件 README 中声明许可；
- 本仓库代码与文档遵循仓库 `LICENSE` 与 `NOTICE`；
- 不要重新发布来源不明的 BetterNCM 插件源码。

## 安全

插件是可执行本地代码。不要提交绕过会员 / DRM、修改客户端本体或静默写入市场 / 插件目录的实现。
