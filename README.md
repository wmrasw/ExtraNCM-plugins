# ExtraNCM Plugins

ExtraNCM 官方示例插件仓库，同时作为插件市场源。

## 结构

```text
plugins/<slug>/       插件源码（manifest.json + 入口 + 配置页）
previews/<slug>.png   可选市场预览图
scripts/build.mjs     构建 .plugin 并生成 plugins.json
dist/                 CI 生成的市场产物（不提交）
```

## 本地构建

```bash
npm ci
npm run build
```

输出：

```text
dist/plugins.json
dist/plugins/*.plugin
```

## 市场源

GitHub Pages 部署后使用：

```text
https://wmrasw.github.io/ExtraNCM-plugins/
```

在 ExtraNCM 管理器「市场 → 插件源」中添加该地址。

## 当前插件

| slug | 说明 |
|---|---|
| `hello-v2` | 最小 v2 插件与 config.schema |
| `permission-demo` | `files` 权限声明与安装确认 |
| `wooden-fish` | 电子木鱼 + schema 配置 |
| `wooden-fish-page` | config.page 自定义配置页 |

## 规则

- 只收录经过审核的官方/示例插件；
- 每个插件使用独立版本号；
- manifest 必须使用 `manifest_version: 2` 和 `engines.extrancm`；
- CI 负责打包、sha256 和 Pages 发布；
- 不提交 `dist/`。
