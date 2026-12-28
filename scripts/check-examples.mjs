// 仓库一致性检查（仅 Node 内置模块，无额外依赖）。
// 检查：Markdown 相对链接、示例 README 的构建说明、示例数量、dist 索引/sha256、可选的 main 仓库 parity。
// 用法：node scripts/check-examples.mjs [--main <NextNCM/docs/plugin/examples>]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXAMPLES_DIR = join(ROOT, 'examples');
const DIST = join(ROOT, 'dist');
const errors = [];
function fail(msg) { errors.push(msg); }
function byName(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function walk(dir, out) {
  out = out || [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => byName(a.name, b.name))) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// 1. 所有 Markdown 相对链接必须能在本仓库解析。
const mdFiles = walk(ROOT).filter((p) => p.endsWith('.md'));
const LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
for (const file of mdFiles) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    let m;
    LINK_RE.lastIndex = 0;
    while ((m = LINK_RE.exec(line))) {
      let target = m[1].trim();
      if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1);
      if (!target || target.startsWith('#')) continue;
      if (/^(?:https?:|mailto:|data:|tel:)/i.test(target)) continue;
      let pathPart = target.split('#')[0].split('?')[0];
      try { pathPart = decodeURIComponent(pathPart); } catch (e) {}
      if (!existsSync(resolve(dirname(file), pathPart))) {
        fail('broken relative link ' + relative(ROOT, file) + ':' + (i + 1) + ' -> ' + target);
      }
    }
  }
}

const exampleSlugs = readdirSync(EXAMPLES_DIR, { withFileTypes: true })
  .filter((e) => e.isDirectory()).map((e) => e.name).sort(byName);

// 2. 示例 README 不得残留主仓库专用命令/过时同步提示，也不得指向已移出的内部文档。
const STALE = [/npm run build:examples/, /npm run pack:plugin/, /\bbuild\/examples\//, /同步到 ExtraNCM-plugins/];
const MOVED = [/github\.com\/wmrasw\/ExtraNCM\/(?:blob|tree)\/master\/docs\/(?:quality|compatibility)\//, /raw\.githubusercontent\.com\/wmrasw\/ExtraNCM\/master\/docs\/(?:quality|compatibility)\//];
for (const file of mdFiles.filter((p) => p.startsWith(EXAMPLES_DIR))) {
  const text = readFileSync(file, 'utf8');
  for (const re of STALE.concat(MOVED)) if (re.test(text)) fail('stale example README reference in ' + relative(ROOT, file) + ': ' + re);
}

// 3. README 数量/描述与实际示例一致。
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
const countMatch = readme.match(/##\s*当前示例（(\d+)\s*个）/);
if (!countMatch) fail('README.md 缺少“当前示例（N 个）”标题');
else if (Number(countMatch[1]) !== exampleSlugs.length) fail('README.md 示例数量 ' + countMatch[1] + ' != 实际 ' + exampleSlugs.length);
for (const slug of exampleSlugs) if (!readme.includes('`' + slug + '`')) fail('README.md 示例表缺少 slug: ' + slug);
if (!readme.includes('rememberPosition')) fail('README.md overlay-board 说明缺少 rememberPosition');
if (!readme.includes('new URL(')) fail('README.md 缺少 examples.json file-url 的 URL 解析说明');

// 4. dist 存在时校验 examples.json 的 file-url（相对 examples.json 自身 URL）与 sha256/size。
const exIndex = join(DIST, 'examples', 'examples.json');
if (existsSync(exIndex)) {
  const ex = JSON.parse(readFileSync(exIndex, 'utf8'));
  const entries = Array.isArray(ex.plugins) ? ex.plugins : [];
  if (entries.length !== exampleSlugs.length) fail('dist/examples/examples.json 数量 ' + entries.length + ' != ' + exampleSlugs.length);
  const bySlug = new Map(entries.map((e) => [e.slug, e]));
  for (const slug of exampleSlugs) if (!bySlug.has(slug)) fail('dist/examples/examples.json 缺少 ' + slug);
  const INDEX_URL = 'https://wmrasw.github.io/ExtraNCM-plugins/examples/examples.json';
  const indexDirPath = new URL('./', INDEX_URL).pathname; // /ExtraNCM-plugins/examples/
  for (const e of entries) {
    if (e['file-url'] !== './' + e.file) fail('examples.json file-url 不是 JSON-relative: ' + e.slug + ' ' + e['file-url']);
    let url;
    try { url = new URL(e['file-url'], INDEX_URL); }
    catch (err) { fail('examples.json file-url 无法解析: ' + e.slug); continue; }
    if (!url.pathname.startsWith(indexDirPath)) { fail('examples.json file-url 越出 examples/ 目录: ' + e.slug); continue; }
    const rel = decodeURIComponent(url.pathname.slice(indexDirPath.length));
    const fp = join(DIST, 'examples', rel);
    if (!existsSync(fp)) { fail('examples.json file-url 解析后不存在: ' + e.slug + ' -> ' + rel); continue; }
    const buf = readFileSync(fp);
    const sha = createHash('sha256').update(buf).digest('hex');
    if (sha !== e.sha256) fail('sha256 不一致: ' + e.slug);
    if (buf.length !== e.size) fail('size 不一致: ' + e.slug);
  }
  console.log('OK dist examples.json:', entries.length, 'entries; file-url resolves via examples.json URL; sha256/size match');
} else {
  console.log('skip dist check (run npm run build first)');
}

// 5. 可选 parity：与主仓库 docs/plugin/examples 对比 manifest 与非 README 源文件。
const args = process.argv.slice(2);
const mi = args.indexOf('--main');
let mainExamples = process.env.EXTRANCM_MAIN_EXAMPLES || (mi >= 0 ? args[mi + 1] || '' : '');
const explicitMain = !!process.env.EXTRANCM_MAIN_EXAMPLES || mi >= 0;
if (!mainExamples) mainExamples = join(ROOT, '..', 'NextNCM', 'docs', 'plugin', 'examples');
if (!existsSync(mainExamples)) {
  if (explicitMain) fail('main examples path 不存在: ' + mainExamples);
  else console.log('skip main parity (未找到 ' + mainExamples + '；可用 --main 或 EXTRANCM_MAIN_EXAMPLES 指定)');
} else {
  const mainSlugs = readdirSync(mainExamples, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(byName);
  if (JSON.stringify(mainSlugs) !== JSON.stringify(exampleSlugs)) fail('main/示例 slug 列表不一致: ' + JSON.stringify(mainSlugs) + ' vs ' + JSON.stringify(exampleSlugs));
  let compared = 0;
  for (const slug of exampleSlugs) {
    const localDir = join(EXAMPLES_DIR, slug);
    const mainDir = join(mainExamples, slug);
    if (!existsSync(mainDir)) continue;
    const localFiles = walk(localDir).filter((p) => !p.endsWith('README.md')).map((p) => relative(localDir, p).split('\\').join('/')).sort(byName);
    const mainFiles = walk(mainDir).filter((p) => !p.endsWith('README.md')).map((p) => relative(mainDir, p).split('\\').join('/')).sort(byName);
    if (JSON.stringify(localFiles) !== JSON.stringify(mainFiles)) fail('文件列表不一致: ' + slug);
    for (const rel of mainFiles) {
      if (!localFiles.includes(rel)) continue;
      compared++;
      const a = readFileSync(join(localDir, rel));
      const b = readFileSync(join(mainDir, rel));
      if (!a.equals(b)) fail('parity 不一致: ' + slug + '/' + rel);
    }
  }
  console.log('OK main parity: ' + compared + ' files identical (README.md 按本仓库做链接/构建指令适配，未逐字节比较)');
  // 校验指向主仓库 docs 的绝对链接在 main checkout 中存在（若可用）。
  const mainRoot = resolve(mainExamples, '..', '..', '..');
  const mainLinkRe = /https:\/\/(?:github\.com\/wmrasw\/ExtraNCM\/(?:blob|tree)\/master|raw\.githubusercontent\.com\/wmrasw\/ExtraNCM\/master)\/([^)\s#?]+)/g;
  for (const file of mdFiles.filter((p) => p.startsWith(EXAMPLES_DIR))) {
    const text = readFileSync(file, 'utf8');
    let m;
    mainLinkRe.lastIndex = 0;
    while ((m = mainLinkRe.exec(text))) {
      let rel;
      try { rel = decodeURIComponent(m[1]); } catch (e) { rel = m[1]; }
      if (!existsSync(join(mainRoot, rel))) fail('main 绝对链接路径在 main checkout 不存在: ' + rel + ' (' + relative(ROOT, file) + ')');
    }
  }
}

if (errors.length) {
  for (const e of errors) console.error('ERROR:', e);
  process.exit(1);
}
console.log('OK examples docs/link/count checks:', exampleSlugs.length, 'examples');
