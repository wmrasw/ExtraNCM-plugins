# ExtraNCM Plugins

ExtraNCM 官方插件仓库，同时作为插件市场源。

## 结构

```text
plugins/<slug>/        市场插件（进入 plugins.json）
examples/<slug>/       开发示例（不进入市场索引）
previews/<slug>.png    可选市场预览图
scripts/build.mjs      构建 .plugin、plugins.json、examples/examples.json
dist/                  CI 生成产物（不提交）
```

## 市场与示例的区别

- `plugins/` 只放面向用户、可长期维护的正式插件；
- `examples/` 放最小示例和 API 演示，构建后可在 `dist/examples/` 手动安装，但不会出现在市场；
- 市场索引 `plugins.json` 只包含 `plugins/`。

## 当前市场插件

| slug | 说明 |
|---|---|
| `spectrum-overlay` | 页面最上层实时音频频谱（需要伴生 helper） |

## 当前示例

| slug | 说明 |
|---|---|
| `hello-v2` | 最小 v2 插件与 config.schema |
| `permission-demo` | `files` 权限声明与安装确认 |
| `theme-example` | 主题槽位 + 强调色/强度 schema 表单 |
| `player-example` | 播放页接管 + 进度/专辑名/强调色表单 |
| `wooden-fish` | 电子木鱼 + schema 配置 |
| `wooden-fish-page` | config.page 自定义配置页 |

示例不通过市场安装；需要时使用 `dist/examples/examples.json` 或对应 `.plugin`。

theme-example / player-example 由 ExtraNCM 脚手架模板生成，用于演示最小主题与播放页接管；不是正式市场插件。

## 构建

```bash
npm ci
npm run build
```

输出：

```text
dist/plugins.json
dist/plugins/*.plugin
dist/examples/examples.json
dist/examples/*.plugin
```

## 市场源

GitHub Pages 部署后使用：

```text
https://wmrasw.github.io/ExtraNCM-plugins/
```

在 ExtraNCM 管理器「市场 → 插件源」中添加该地址。

## 规则

- 市场插件必须使用 `manifest_version: 2` 和 `engines.extrancm`；
- 每个市场插件独立版本号；
- 示例不进入 `plugins.json`，避免用户误装；
- CI 负责打包、sha256 和 Pages 发布；
- 不提交 `dist/`。
