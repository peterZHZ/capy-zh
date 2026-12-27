#!/usr/bin/env node
// 词典自检：JSON 合法性、大小写重复键、空值、模板占位符、条数
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..');
const dictPath = path.join(repo, 'src', 'dict.json');
const tplPath = path.join(repo, 'src', 'inject.js');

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

// 空值 / 非字符串 / 未翻译
const empties = keys.filter(k => typeof dict[k] !== 'string' || !dict[k].trim());
if (empties.length) err('空值或类型错误：' + empties.slice(0, 10).join(', '));
else ok('无空值');

// 译文=原文 属于“保留原文”的专有名词或按键名，只做提示
const keepAsIs = keys.filter(k => dict[k] === k);
if (keepAsIs.length) console.log('· 保留原文 ' + keepAsIs.length + ' 条（专有名词/按键名）：' + keepAsIs.slice(0, 12).join(' / '));

// 英文键里出现中文说明写错了列
const badKeys = keys.filter(k => /[\u4e00-\u9fff]/.test(k));
if (badKeys.length) err('英文键里含中文：' + badKeys.slice(0, 5).join(' / '));
else ok('键均为英文原文');

// 模板文件检查
const tpl = fs.readFileSync(tplPath, 'utf8');
if (!tpl.includes('__DICT__')) err('inject.js 缺少 __DICT__ 占位符');
else ok('inject.js 含 __DICT__ 占位符');

if (/window\.__capyZh/.test(tpl)) ok('inject.js 含重复注入保护');
else err('inject.js 缺少 window.__capyZh 重复注入保护');

console.log('');
if (fail) {
  console.error('自检未通过：' + fail + ' 个问题');
  process.exit(1);
}
console.log('自检通过，词典 ' + keys.length + ' 条');
