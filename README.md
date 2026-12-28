# ExtraNCM Plugins

ExtraNCM 官方插件仓库，同时作为插件市场源。

## 结构

```text
plugins/<slug>/        市场插件（进入 plugins.json）
examples/<slug>/       开发示例（不进入市场索引）
previews/<slug>.png    可选市场预览图
scripts/build.mjs      构建 .plugin、plugins.json、examples/examples.json
scripts/check-examples.mjs  示例文档/链接/数量与主仓库 parity 校验（npm run check）
dist/                  CI 生成产物（不提交）
```

## 市场与示例的区别

- `plugins/` 只放面向用户、可长期维护的正式插件；
- `examples/` 放最小示例和 API 演示，构建后可在 `dist/examples/` 手动安装，但不会出现在市场；
- 市场索引 `plugins.json` 只包含 `plugins/`。

## 提交插件

欢迎社区提交 v2 插件到官方源。官方长期维护的插件只有 `spectrum-overlay`，其他插件来自社区；`examples/` 仅用于教学与验证，不进入市场。

### 步骤

1. Fork 本仓库并创建分支；
2. 新建 `plugins/<slug>/`：放源码（不是 `.plugin`），并附 `README.md` 说明功能、权限、依赖、兼容客户端版本与测试方式；
3. 可选：添加 `previews/<slug>.png`（建议 16:9）作为市场预览图；
4. 本地验证：

   ```bash
   npm ci
   npm run build
   npm run check
   ```

   确认 `plugins.json` 条目、`dist/plugins/<slug>-<version>.plugin` 与预览图正确；
5. 使用 [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 提交 Pull Request，说明功能、权限、依赖、兼容版本与测试情况；
6. 维护者检查 manifest、权限、槽位、清理逻辑、兼容性与包内容；
7. 合并后 GitHub Pages workflow 自动构建并发布市场索引。

### 提交前自检

- [ ] 只改 `plugins/<slug>/` 与 `previews/<slug>.png`（不要改 `scripts/build.mjs`）
- [ ] `manifest_version: 2`，`injects.Main` 存在且入口文件在包内
- [ ] `permissions` 与实际调用一致，没有未声明的能力
- [ ] 主题 / 播放页正确声明 `slots`，不与现有槽位冲突
- [ ] 有 `ctx.dispose` 清理；不使用全局 `localStorage` 持久化
- [ ] 无 native DLL、无客户端本体修改 / 降级、无 taskkill / 替换启动器
- [ ] `npm run build` / `npm run check` 通过
- [ ] README 说明权限用途、配置项、兼容客户端版本与测试方式

完整规范：[ExtraNCM 插件打包与上架](https://github.com/wmrasw/ExtraNCM/blob/master/docs/plugin/publishing.md) · [v2 规范](https://github.com/wmrasw/ExtraNCM/blob/master/docs/plugin/spec-v2.md) · [开发指南](https://github.com/wmrasw/ExtraNCM/blob/master/docs/plugin/development-guide.md)。

## 当前市场插件

| slug | 说明 |
|---|---|
| `spectrum-overlay` | 页面最上层实时音频频谱（需要伴生 helper）；官方唯一长期维护的自研插件 |

## 当前示例（10 个）

| slug | 说明 |
|---|---|
| `hello-v2` | 最小 v2 插件与 config.schema |
| `permission-demo` | `files` 权限声明与安装确认 |
| `theme-accent` | 主题示例 2.0：浅色默认/深色可选、完整 `--color*` 桥接、`ctx.theme` 托管与 owner 信号、纯主题播放页协调（需 ExtraNCM ≥1.0.0） |
| `player-takeover` | 播放页接管 2.0：最小 `player-content` 插槽 + 自管整页布局/chrome/底栏、进度同步与回退页 takeover（需 ExtraNCM ≥1.0.0） |
| `background-picker` | 用 `ctx.fs.pickFile` 选择本地图片作为页面背景 |
| `wooden-fish` | 电子木鱼 + schema 配置 |
| `wooden-fish-page` | config.page 自定义配置页 |
| `schema-showcase` | v2 `config.schema` 全控件示例：notice / font / required / date / file / slider / textarea / secret / visibleWhen / 可折叠分组、dirty 三选一（v1.2.0 需 ExtraNCM ≥1.1.18） |
| `menu-custom` | `ctx.menu` payload 级原生右键菜单：按 `menu.kind` hide/update/addAfter/onClick/iconColor，不渲染 HTML；需 ExtraNCM ≥1.1.33 |
| `overlay-board` | overlay 多窗口：歌词条 + 控制条；handle id 隔离、page↔host 消息、窗口拖动、位置记忆（`rememberPosition` opt-in）、onReady/onClosed（需 ExtraNCM ≥1.1.25） |

示例不通过市场安装；需要时使用 `dist/examples/examples.json` 或对应 `.plugin`。`examples.json` 里的 `file-url` 相对于 examples.json 自身 URL 解析（`new URL(entry['file-url'], examples.json 的 URL)`，如 `./hello-v2-1.0.0.plugin`），不要按站点根目录拼接；它也不是市场索引（管理器只读取 `plugins.json`）。

示例默认以 ExtraNCM 1.0 为基线：`engines.extrancm: ">=1.0.0"`、`engines.ncm: ">=3.1.41"`、`engines.api: ">=2.0"`；`schema-showcase` 1.2.0 需 ≥1.1.18，`overlay-board` 需 ≥1.1.25，`menu-custom` 需 ≥1.1.33。`theme-accent`（2.0.0）与 `player-takeover`（2.0.0，精简 `player-content` 插槽）是 ExtraNCM 1.0 的真实示例，取代早期脚手架生成的 `theme-example` / `player-example`；示例内容与主仓库 `docs/plugin/examples/` 同步，不进入市场索引。GitHub Pages 部署后可从 `https://wmrasw.github.io/ExtraNCM-plugins/examples/examples.json` 获取示例清单与下载地址（解析规则见上）。

## 构建

```bash
npm ci
npm run build
npm run check
```

`npm run check` 校验 manifest（slug 与目录名一致、严格 slug、重复 slug、市场插件的 `engines.extrancm`）、Markdown 相对链接、示例 README 构建说明、示例数量与 `examples.json` 的 URL 解析；本机存在 `../NextNCM/docs/plugin/examples`（或 `--main` 指定）时还会检查示例 manifest/源文件与主仓库的 parity。

输出：

```text
dist/plugins.json
dist/plugins/*.plugin
dist/examples/examples.json
dist/examples/*.plugin
```

### 可复现构建

`scripts/build.mjs` 把 ZIP 内 DOS 时间固定为 1980-01-01 00:00:00 并强制 `TZ=UTC`（fflate 按本地时区写 DOS 时间），文件按路径排序，因此同一份源码在本地与 CI 产出相同的 sha256。

2026-12-29 在 UTC+8 本地重新构建并与 Pages 线上 `examples.json` 对比：内容未改的 4 个示例 hash 一致 —— `menu-custom` 1835 B / `4f4781ea9dab730cf428ecd23470ea1ebee94417ee144c82999bd0a4eb17b75d`、`overlay-board` 7534 B / `b45c472f1842d8916cf7db0b535340bcd566229bce3372e0be32806694cb0e33`、`player-takeover` 15846 B / `fbc5cd010e991ec7cc1d387e2c54bcac7dbb5411399bff4b6979c0e79418e42c`、`schema-showcase` 2947 B / `317b6be56ab03662889565f9e57921ea0081e7ddb4400c84f15a0e17c643716a`。本次同步的 6 个 manifest 会生成新的 hash，Pages 重建后以新 `examples.json` 为准。

## 市场源

GitHub Pages 部署后使用：

```text
https://wmrasw.github.io/ExtraNCM-plugins/
```

在 ExtraNCM 管理器「市场 → 插件源」中添加该地址。市场源只读取源根目录的 `plugins.json`；`examples/examples.json` 只是示例清单，不是市场源。

## 规则

- 市场插件必须使用 `manifest_version: 2` 和 `engines.extrancm`；
- 每个市场插件独立版本号；
- 示例不进入 `plugins.json`（`examples.json` 也不是市场源），避免用户误装；
- PR 的 CI 运行 `npm run build` / `npm run check`；master 合并后由 Pages workflow 构建、sha256 与发布（并发组不取消进行中的部署）；
- 不提交 `dist/`。
