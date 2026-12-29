#!/usr/bin/env node
// 词典自检：JSON 合法性、精确/大小写重复键、空值与首尾空白、占位符、防重复注入守卫、脚本引用文件
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..');
const srcDir = path.join(repo, 'src');
const dictPath = path.join(srcDir, 'dict.json');
const tplPath = path.join(srcDir, 'inject.js');

let fail = 0;
function err(msg) { console.error('✗ ' + msg); fail++; }
function ok(msg) { console.log('✓ ' + msg); }

if (!fs.existsSync(dictPath)) { err('缺少 src/dict.json'); process.exit(1); }
if (!fs.existsSync(tplPath)) { err('缺少 src/inject.js'); process.exit(1); }

let raw = fs.readFileSync(dictPath, 'utf8');
if (raw.charCodeAt(0) === 0xfeff) {
  err('dict.json 带 BOM，请存成 UTF-8 无 BOM');
  raw = raw.replace(/^\uFEFF/, '');
}

let dict;
try {
  dict = JSON.parse(raw);
} catch (e) {
  err('dict.json 不是合法 JSON：' + e.message);
  process.exit(1);
}

const keys = Object.keys(dict);
ok('JSON 合法，共 ' + keys.length + ' 条');

// 精确重复键：JSON.parse 会静默保留最后一个，必须扫原始文本
function topLevelKeys(text) {
  const out = [];
  let i = 0;
  const n = text.length;
  const skipWs = () => { while (i < n && /\s/.test(text[i])) i++; };
  const readString = () => {
    const start = i;
    i++;
    while (i < n) {
      if (text[i] === '\\') { i += 2; continue; }
      if (text[i] === '"') { i++; return JSON.parse(text.slice(start, i)); }
      i++;
    }
    throw new Error('未闭合的字符串');
  };
  const skipValue = () => {
    if (text[i] === '"') { readString(); return; }
    let depth = 0;
    while (i < n) {
      const c = text[i];
      if (c === '"') { readString(); continue; }
      if (c === '{' || c === '[') { depth++; i++; continue; }
      if (c === '}' || c === ']') {
        if (depth === 0) return;
        depth--; i++; continue;
      }
      if (depth === 0 && (c === ',' || c === '}')) return;
      i++;
    }
  };
  skipWs();
  if (text[i] !== '{') return out;
  i++;
  while (i < n) {
    skipWs();
    if (text[i] === '}') break;
    if (text[i] === ',') { i++; continue; }
    if (text[i] !== '"') throw new Error('键应为字符串');
    out.push(readString());
    skipWs();
    if (text[i] !== ':') throw new Error('缺少冒号');
    i++;
    skipWs();
    skipValue();
    skipWs();
    if (text[i] === ',') { i++; continue; }
    if (text[i] === '}') break;
    throw new Error('缺少逗号或右括号');
  }
  return out;
}

let rawKeys;
try {
  rawKeys = topLevelKeys(raw);
} catch (e) {
  err('无法扫描 dict.json 的原始键：' + e.message);
  rawKeys = keys;
}
const exactDupes = [];
const exactSeen = new Set();
for (const k of rawKeys) {
  if (exactSeen.has(k)) exactDupes.push(k);
  else exactSeen.add(k);
}
if (exactDupes.length) {
  err('重复键：' + [...new Set(exactDupes)].slice(0, 10).join(', '));
} else {
  ok('无精确重复键');
}

// 大小写重复键：PowerShell 用 ConvertFrom-Json 读取，大小写不敏感
const seen = new Map();
const dupes = [];
for (const k of keys) {
  const lk = k.toLowerCase();
  if (seen.has(lk)) dupes.push([seen.get(lk), k]);
  else seen.set(lk, k);
}
if (dupes.length) {
  for (const [a, b] of dupes) err('大小写重复键：' + a + ' / ' + b + '（会让注入器读词典失败）');
} else {
  ok('无大小写重复键');
}

// 空键 / 空值 / 非字符串
const empties = keys.filter(k => !k.trim());
if (empties.length) err('空键：' + empties.map(k => JSON.stringify(k)).join(', '));

const badValues = keys.filter(k => typeof dict[k] !== 'string' || !dict[k].trim());
if (badValues.length) err('空值或类型错误：' + badValues.slice(0, 10).map(k => JSON.stringify(k)).join(', '));
else if (!empties.length) ok('无空值和空键');

// 键首尾空白
const padded = keys.filter(k => k !== k.trim() && k.trim());
if (padded.length) err('键首尾有空白：' + padded.slice(0, 10).map(k => JSON.stringify(k)).join(', '));
else ok('键无首尾空白');

// 译文=原文 属于“保留原文”的专有名词或按键名，只做提示
const keepAsIs = keys.filter(k => dict[k] === k);
if (keepAsIs.length) console.log('· 保留原文 ' + keepAsIs.length + ' 条（专有名词/按键名）：' + keepAsIs.slice(0, 12).join(' / '));

// 英文键里出现中文说明写错了列
const badKeys = keys.filter(k => /[\u4e00-\u9fff]/.test(k));
if (badKeys.length) err('英文键里含中文：' + badKeys.slice(0, 5).join(' / '));
else ok('键均为英文原文');

// 模板文件检查
const tpl = fs.readFileSync(tplPath, 'utf8');
const slotCount = (tpl.match(/__DICT__/g) || []).length;
if (slotCount === 1) ok('inject.js 含单个 __DICT__ 占位符');
else err('inject.js 的 __DICT__ 占位符应恰好 1 个，实际 ' + slotCount + ' 个');

const slotCountVer = (tpl.match(/__VERSION__/g) || []).length;
if (slotCountVer === 1) ok('inject.js 含单个 __VERSION__ 占位符');
else err('inject.js 的 __VERSION__ 占位符应恰好 1 个，实际 ' + slotCountVer + ' 个');

const bootGuard = /window\.__capyZhBoot\s*=\s*true/.test(tpl) &&
  /if \(window\.__capyZhBoot\) \{ return "skip"; \}/.test(tpl) &&
  /window\.__capyZhVersion === V/.test(tpl);
if (bootGuard) ok('inject.js 含启动期防重复注入守卫与热重载版本判断');
else err('inject.js 缺少启动期防重复注入守卫或热重载版本判断');

const hotReload = /__capyZhTeardown/.test(tpl) && /return "reloaded"/.test(tpl);
if (hotReload) ok('inject.js 支持热重载（清理旧实例并重译）');
else err('inject.js 缺少热重载清理或 reloaded 返回值');

// 脚本引用的文件必须存在，且 *.ps1 需带 UTF-8 BOM（PowerShell 5.1 按本地代码页读无 BOM 文件）
const srcFiles = fs.readdirSync(srcDir);
const ps1s = srcFiles.filter(f => f.toLowerCase().endsWith('.ps1'));
if (!ps1s.length) err('src/ 下没有 .ps1 脚本');

const referenced = new Map();
let bomOk = true;
for (const ps of ps1s) {
  const filePath = path.join(srcDir, ps);
  const buf = fs.readFileSync(filePath);
  if (!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf)) {
    err('src/' + ps + ' 缺少 UTF-8 BOM');
    bomOk = false;
  }
  const text = buf.toString('utf8');
  const re = /Join-Path\s+\$here\s+["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(text))) {
    if (/[\/\\]/.test(m[1])) continue;
    referenced.set(m[1], ps);
  }
}
if (bomOk && ps1s.length) ok('*.ps1 均为 UTF-8 BOM');

let refFail = 0;
for (const [name, ps] of referenced) {
  if (/\.log$/i.test(name)) continue;
  if (!srcFiles.includes(name)) {
    err('src/' + ps + ' 引用的 "' + name + '" 在 src/ 中不存在');
    refFail++;
  }
}
if (!refFail) ok('脚本引用的文件均存在于 src/');

const injectorRefs = [];
const injectorPath = path.join(srcDir, 'injector.ps1');
if (fs.existsSync(injectorPath)) {
  const inj = fs.readFileSync(injectorPath, 'utf8');
  let m;
  const re = /Join-Path\s+\$here\s+["']([^"']+)["']/gi;
  while ((m = re.exec(inj))) injectorRefs.push(m[1]);
  for (const need of ['dict.json', 'inject.js']) {
    if (!injectorRefs.includes(need)) err('injector.ps1 未引用 ' + need);
  }
  if (!injectorRefs.some(n => /\.log$/i.test(n))) err('injector.ps1 未指定日志文件名');
  if (!/__VERSION__/.test(inj)) err('injector.ps1 未替换 inject.js 的 __VERSION__ 占位符');
  if (!/LastWriteTimeUtc/.test(inj) || !/热更新/.test(inj)) err('injector.ps1 缺少词典热更新（文件变更检测）');

  // 日志路径必须与中英文 README 的说明一致
  for (const logName of injectorRefs.filter(n => /\.log$/i.test(n))) {
    for (const readme of ['README.md', 'README.en.md']) {
      const readmePath = path.join(repo, readme);
      if (!fs.existsSync(readmePath)) continue;
      if (!fs.readFileSync(readmePath, 'utf8').includes('src/' + logName)) {
        err(readme + ' 未提到日志路径 src/' + logName);
      }
    }
  }
}

// 注入引擎回归：把 inject.js 的匹配代码和词典一起求值，确认模板可编译、词典每条都能命中且不抛异常
if (!fail) {
  try {
    const dictText = raw.replace(/^\uFEFF/, '');
    const full = fs.readFileSync(tplPath, 'utf8');
    const s = full.indexOf('const D = __DICT__;');
    const e = full.indexOf('const SKIP_TAGS');
    if (s < 0 || e < 0) throw new Error('找不到词典/匹配代码段');
    const block = full.slice(s, e).replace('const D = __DICT__;', 'const D = ' + dictText + ';');
    const { tr } = new Function('window', block + '\nreturn { tr };')({});
    const untranslated = [];
    for (const k of keys) {
      let r;
      try { r = tr(k); } catch (err) { untranslated.push(k + ' (' + err.message + ')'); continue; }
      if (typeof r !== 'string' || !r.trim()) untranslated.push(k);
    }
    if (untranslated.length) err('引擎无法翻译的词典条目：' + untranslated.slice(0, 10).join(' | '));
    else ok('引擎可加载，词典 ' + keys.length + ' 条均可命中译文');

    const expected = [
      ['3 added lines', '3 行新增'],
      ['2 crew threads', '2 个队员会话'],
      ['Exploring 2 files', '正在浏览 2 个文件'],
      ['1 dismissed', '1 个已忽略'],
      ['Jan 5, 2026', '2026年1月5日'],
    ];
    const badTpl = [];
    for (const [input, want] of expected) {
      let got;
      try { got = tr(input); } catch (err) { got = 'THROW ' + err.message; }
      if (got !== want) badTpl.push(JSON.stringify(input) + ' → ' + JSON.stringify(got));
    }
    if (badTpl.length) err('模板回归失败：' + badTpl.join(' | '));
    else ok('模板回归样例通过');
  } catch (err) {
    err('注入引擎无法求值：' + err.message);
  }
}

console.log('');
if (fail) {
  console.error('自检未通过：' + fail + ' 个问题');
  process.exit(1);
}
console.log('自检通过，词典 ' + keys.length + ' 条');
