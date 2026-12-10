import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGINS_DIR = join(ROOT, 'plugins');
const DIST = join(ROOT, 'dist');
const PREVIEWS = join(ROOT, 'previews');
const SLUG_RE = /^[A-Za-z0-9._-]+$/;
const VERSION_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

function fail(message) { console.error('ERROR:', message); process.exit(1); }
function listFiles(dir, base = '') {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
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
function readManifest(dir) {
  const file = join(dir, 'manifest.json');
  if (!existsSync(file)) fail('缺少 manifest.json: ' + dir);
  let m;
  try { m = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { fail('manifest.json 解析失败: ' + dir + ': ' + e.message); }
  if (!m || typeof m !== 'object') fail('manifest 无效: ' + dir);
  if (Number(m.manifest_version) !== 2) fail(m.slug + ': manifest_version 必须为 2');
  if (!m.slug || !SLUG_RE.test(String(m.slug))) fail('非法 slug: ' + String(m.slug));
  if (!m.name) fail(m.slug + ': 缺少 name');
  if (!m.version || !VERSION_RE.test(String(m.version))) fail(m.slug + ': 非法版本号');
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
  if (m.permissions != null && (!Array.isArray(m.permissions) || m.permissions.some((x) => typeof x !== 'string'))) fail(m.slug + ': permissions 必须是字符串数组');
  return m;
}
function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'plugins'), { recursive: true });
mkdirSync(join(DIST, 'previews'), { recursive: true });
const index = [];
const seen = new Set();
for (const slug of readdirSync(PLUGINS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
  const dir = join(PLUGINS_DIR, slug);
  const m = readManifest(dir);
  if (seen.has(m.slug)) fail('重复 slug: ' + m.slug);
  seen.add(m.slug);
  const files = listFiles(dir);
  const packaged = {};
  for (const rel of files) {
    if (rel === 'README.md' || rel === '.gitignore') continue;
    packaged[rel] = new Uint8Array(readFileSync(join(dir, rel)));
  }
  const zip = zipSync(packaged, { mtime: new Date('1980-01-01T00:00:00Z') });
  const fileName = m.slug + '-' + m.version + '.plugin';
  writeFileSync(join(DIST, 'plugins', fileName), Buffer.from(zip));
  let preview = '';
  for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
    const p = join(PREVIEWS, m.slug + '.' + ext);
    if (existsSync(p)) {
      preview = 'previews/' + m.slug + '.' + ext;
      copyFileSync(p, join(DIST, preview));
      break;
    }
  }
  index.push({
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
    'file-url': 'plugins/' + fileName,
    preview,
    repo: 'https://github.com/wmrasw/ExtraNCM-plugins/tree/master/plugins/' + m.slug,
    sha256: sha256(zip),
    size: zip.length,
    requirements: Array.isArray(m.requirements) ? m.requirements.map(String) : [],
    'ncm3-compatible': m['ncm3-compatible'] === true || Number(m.manifest_version) === 2,
    native: false,
    bundled: false
  });
  console.log('OK', fileName, zip.length, 'bytes');
}
writeFileSync(join(DIST, 'plugins.json'), JSON.stringify({ name: 'ExtraNCM Plugins', plugins: index }, null, 2) + '\n', 'utf8');
writeFileSync(join(DIST, 'index.html'), '<!doctype html><meta charset="utf-8"><title>ExtraNCM Plugins</title><h1>ExtraNCM Plugins</h1><p>Market source: <code>plugins.json</code></p>\n', 'utf8');
console.log('built', index.length, 'plugins ->', DIST);
