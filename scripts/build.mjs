import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

// fflate 写入 ZIP 的 DOS 时间时用 Date 的本地时区 getter；固定 UTC 并在本地/CI 使用同一时间，
// 否则 UTC+8 本地构建和 UTC CI 构建会得到不同 sha256。ZIP_MTIME 对应 1980-01-01 00:00:00。
process.env.TZ = 'UTC';
const ZIP_MTIME = new Date('1980-01-01T00:00:00Z');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGINS_DIR = join(ROOT, 'plugins');
const EXAMPLES_DIR = join(ROOT, 'examples');
const DIST = join(ROOT, 'dist');
const PREVIEWS = join(ROOT, 'previews');
// 与主仓库 src/host/plugin-validate.mjs 的 v2 slug 规则一致（小写字母/数字开头，2–64 位）。
const SLUG_RE = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const VERSION_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

function fail(message) { console.error('ERROR:', message); process.exit(1); }
function listFiles(dir, base = '') {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const rel = base ? base + '/' + entry.name : entry.name;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
      out.push(...listFiles(abs, rel));
    } else {
      if (entry.name === '.DS_Store' || entry.name === 'Thumbs.db') continue;
      out.push(rel);
    }
  }
  return out;
}
function readManifest(dir, opts) {
  opts = opts || {};
  const file = join(dir, 'manifest.json');
  if (!existsSync(file)) fail('缺少 manifest.json: ' + dir);
  let m;
  try { m = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { fail('manifest.json 解析失败: ' + dir + ': ' + e.message); }
  if (!m || typeof m !== 'object') fail('manifest 无效: ' + dir);
  if (Number(m.manifest_version) !== 2) fail(m.slug + ': manifest_version 必须为 2');
  if (!m.slug || !SLUG_RE.test(String(m.slug))) fail('非法 slug: ' + String(m.slug));
  if (String(m.slug) !== basename(dir)) fail('slug 必须与目录名一致: ' + String(m.slug) + ' != ' + basename(dir));
  if (!m.name) fail(m.slug + ': 缺少 name');
  if (!m.version || !VERSION_RE.test(String(m.version))) fail(m.slug + ': 非法版本号');
  if (m.api_version != null && !/^2(\.|$)/.test(String(m.api_version))) fail(m.slug + ': api_version 必须为 2.x');
  const main = m.injects && m.injects.Main;
  if (!Array.isArray(main) || !main.length) fail(m.slug + ': injects.Main 必须为非空数组');
  for (const entry of main) {
    if (!entry || typeof entry.file !== 'string' || !entry.file) fail(m.slug + ': Main 入口缺少 file');
    const f = entry.file.replace(/^\.\//, '');
    if (f.indexOf('..') >= 0) fail(m.slug + ': Main 入口路径非法');
    if (!existsSync(join(dir, f))) fail(m.slug + ': Main 入口文件不存在: ' + f);
  }
  if (m.config && m.config.page) {
    const f = String(m.config.page).replace(/^\.\//, '');
    if (f.indexOf('..') >= 0) fail(m.slug + ': config.page 路径非法');
    if (!existsSync(join(dir, f))) fail(m.slug + ': config.page 文件不存在: ' + f);
  }
  if (m.engines != null) {
    if (typeof m.engines !== 'object' || Array.isArray(m.engines)) fail(m.slug + ': engines 必须是对象');
    for (const key of Object.keys(m.engines)) {
      if (['ncm', 'extrancm', 'api'].indexOf(key) < 0) fail(m.slug + ': 未知 engines 字段: ' + key);
      if (typeof m.engines[key] !== 'string' || !m.engines[key].trim()) fail(m.slug + ': engines.' + key + ' 必须是非空字符串');
    }
  }
  if (opts.requireExtrancm && !(m.engines && typeof m.engines.extrancm === 'string' && m.engines.extrancm.trim())) {
    fail(m.slug + ': 市场插件必须在 engines 中声明 extrancm 范围');
  }
  if (m.permissions != null && (!Array.isArray(m.permissions) || m.permissions.some((x) => typeof x !== 'string'))) fail(m.slug + ': permissions 必须是字符串数组');
  return m;
}
function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }

const CHECK_ONLY = process.argv.includes('--check');

if (CHECK_ONLY) {
  for (const baseDir of [PLUGINS_DIR, EXAMPLES_DIR]) {
    if (!existsSync(baseDir)) continue;
    const requireExtrancm = baseDir === PLUGINS_DIR;
    const seenCheck = new Set();
    for (const slug of readdirSync(baseDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
      const m = readManifest(join(baseDir, slug), { requireExtrancm });
      if (seenCheck.has(m.slug)) fail('重复 slug: ' + m.slug);
      seenCheck.add(m.slug);
      console.log('OK check', slug);
    }
  }
  process.exit(0);
}

function packageDir(dir, outDir, urlBase, opts) {
  const m = readManifest(dir, opts);
  const files = listFiles(dir);
  const packaged = {};
  for (const rel of files) {
    if (rel === 'README.md' || rel === '.gitignore') continue;
    packaged[rel] = new Uint8Array(readFileSync(join(dir, rel)));
  }
  const zip = zipSync(packaged, { mtime: ZIP_MTIME });
  const fileName = m.slug + '-' + m.version + '.plugin';
  writeFileSync(join(outDir, fileName), Buffer.from(zip));
  let preview = '';
  for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
    const p = join(PREVIEWS, m.slug + '.' + ext);
    if (existsSync(p)) {
      preview = 'previews/' + m.slug + '.' + ext;
      copyFileSync(p, join(DIST, preview));
      break;
    }
  }
  return {
    manifest: m,
    fileName,
    zip,
    preview,
    entry: {
      slug: m.slug,
      name: m.name,
      version: m.version,
      author: m.author || 'ExtraNCM Plugins',
      description: m.description || '',
      type: m.type || 'extension',
      manifest_version: Number(m.manifest_version) || 1,
      api_version: m.api_version || (Number(m.manifest_version) === 2 ? '2.0' : '1.0'),
      slots: Array.isArray(m.slots) ? m.slots.map(String) : [],
      userVisible: m.userVisible !== false,
      file: fileName,
      'file-url': urlBase + fileName,
      preview,
      repo: 'https://github.com/wmrasw/ExtraNCM-plugins/tree/master/' + urlBase.replace(/^dist\//, '').replace(/\/$/, ''),
      sha256: sha256(zip),
      size: zip.length,
      requirements: Array.isArray(m.requirements) ? m.requirements.map(String) : [],
      'ncm3-compatible': m['ncm3-compatible'] === true || Number(m.manifest_version) === 2,
      native: false,
      bundled: false
    }
  };
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'plugins'), { recursive: true });
mkdirSync(join(DIST, 'examples'), { recursive: true });
mkdirSync(join(DIST, 'previews'), { recursive: true });

// 市场：只索引 plugins/，示例不进入市场。
const index = [];
const seen = new Set();
for (const slug of readdirSync(PLUGINS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
  const p = packageDir(join(PLUGINS_DIR, slug), join(DIST, 'plugins'), 'dist/plugins/', { requireExtrancm: true });
  if (seen.has(p.manifest.slug)) fail('重复 slug: ' + p.manifest.slug);
  seen.add(p.manifest.slug);
  index.push(Object.assign({}, p.entry, { 'file-url': 'plugins/' + p.fileName, repo: 'https://github.com/wmrasw/ExtraNCM-plugins/tree/master/plugins/' + p.manifest.slug }));
  console.log('OK', p.fileName, p.zip.length, 'bytes');
}
writeFileSync(join(DIST, 'plugins.json'), JSON.stringify({ name: 'ExtraNCM Plugins', plugins: index }, null, 2) + '\n', 'utf8');

// 示例：只产出可手动安装的包和 examples.json，不进入 plugins.json。
const examples = [];
if (existsSync(EXAMPLES_DIR)) {
  const seenExamples = new Set();
  for (const slug of readdirSync(EXAMPLES_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    const p = packageDir(join(EXAMPLES_DIR, slug), join(DIST, 'examples'), 'examples/');
    if (seenExamples.has(p.manifest.slug)) fail('重复示例 slug: ' + p.manifest.slug);
    seenExamples.add(p.manifest.slug);
    // file-url 相对 examples.json 自身 URL 解析（而不是站点根目录，否则会解析到 examples/examples/）。
    examples.push(Object.assign({}, p.entry, { 'file-url': './' + p.fileName, repo: 'https://github.com/wmrasw/ExtraNCM-plugins/tree/master/examples/' + p.manifest.slug }));
    console.log('OK example', p.fileName, p.zip.length, 'bytes');
  }
}
writeFileSync(join(DIST, 'examples', 'examples.json'), JSON.stringify({
  name: 'ExtraNCM Plugin Examples',
  note: "Not market entries; install manually if needed. file-url is relative to this examples.json URL; resolve it with new URL(file-url, examples.json URL).",
  plugins: examples
}, null, 2) + '\n', 'utf8');
writeFileSync(join(DIST, 'index.html'), '<!doctype html><meta charset="utf-8"><title>ExtraNCM Plugins</title><h1>ExtraNCM Plugins</h1><p>Market source: <code>plugins.json</code></p><p>Examples: <code>examples/examples.json</code> (' + examples.length + '; not market entries; file-url relative to examples.json)</p>\n', 'utf8');
console.log('built', index.length, 'market plugin(s),', examples.length, 'example(s) ->', DIST);
