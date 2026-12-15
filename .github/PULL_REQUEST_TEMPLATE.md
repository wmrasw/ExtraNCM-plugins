## 这个 PR 做了什么

<!-- 新增插件 / 更新已有插件 / 修复，选一个说明 -->

- 插件 slug：
- 版本：
- 类型：extension / theme / player
- 权限：
- 依赖：
- 兼容客户端版本：

## 提交前自检

- [ ] 只修改了 `plugins/<slug>/` 与 `previews/<slug>.png`（未改 `scripts/build.mjs`）
- [ ] `npm run build` 与 `npm run check` 通过
- [ ] `manifest_version: 2`、`injects.Main`、`engines`、`permissions` 合规
- [ ] 主题 / 播放页正确声明 `slots`，无槽位冲突
- [ ] 有 `ctx.dispose` 清理，无全局 `localStorage` 持久化
- [ ] 无 native DLL、无客户端本体修改 / 降级 / 绕过行为
- [ ] README 说明配置项、权限用途、兼容客户端版本与测试方式

## 测试与兼容

<!-- 测试的客户端版本、验证过的功能、已知限制、截图 -->

## 权限说明

<!-- 列出每个权限的用途；没有权限写“无” -->
