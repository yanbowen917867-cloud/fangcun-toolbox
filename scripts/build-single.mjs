#!/usr/bin/env node
// 把整个站点打包成一个可双击运行的 HTML 文件（CSS、JS、图标全部内联）。
// 用法：node scripts/build-single.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(root, 'dist');
const outputFile = path.join(outputDir, 'fangcun-toolbox.html');

async function replaceAsync(input, regex, replacer) {
  const matches = [...input.matchAll(regex)];
  if (!matches.length) return input;
  const pieces = [];
  let last = 0;
  for (const match of matches) {
    pieces.push(input.slice(last, match.index));
    pieces.push(await replacer(...match));
    last = match.index + match[0].length;
  }
  pieces.push(input.slice(last));
  return pieces.join('');
}

let html = await readFile(path.join(root, 'index.html'), 'utf8');

// 1. 内联样式表
html = await replaceAsync(html, /<link\s+rel="stylesheet"\s+href="([^"]+)"\s*>/g, async (match, href) => {
  const css = await readFile(path.join(root, href), 'utf8');
  return `<style>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`;
});

// 2. 内联所有脚本（顺序与 index.html 一致）
html = await replaceAsync(html, /<script\s+src="([^"]+)"\s*><\/script>/g, async (match, src) => {
  const code = await readFile(path.join(root, src), 'utf8');
  // 字符串/正则/注释里的 </script 不能提前结束脚本块
  const safe = code.replace(/<\/script/gi, '<\\/script');
  return `<script>\n/* ---- ${src} ---- */\n${safe}\n</script>`;
});

// 3. 单文件模式没有 PWA 与外部文档：去掉 manifest，内联 favicon，把文档链接改成纯文字
html = html.replace(/\s*<link\s+rel="manifest"[^>]*>/g, '');
const favicon = await readFile(path.join(root, 'assets/favicon.svg'), 'utf8');
const faviconUri = 'data:image/svg+xml;base64,' + Buffer.from(favicon, 'utf8').toString('base64');
html = html.replace(/(<link\s+rel="icon"[^>]*href=")[^"]+(")/, `$1${faviconUri}$2`);
html = html.replace(/<a href="README\.md"[^>]*>([^<]*)<\/a>/g, '<span>$1</span>');
html = html.replace(/<a href="LICENSE"[^>]*>([^<]*)<\/a>/g, '<span>$1</span>');
html = html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- 方寸工具箱 · 单文件版：由 scripts/build-single.mjs 生成，可直接双击打开 -->');

if (/<script\s+src=|<link\s+rel="stylesheet"/.test(html)) {
  console.error('构建失败：仍有未内联的外部资源。');
  process.exit(1);
}

await mkdir(outputDir, { recursive: true });
await writeFile(outputFile, html, 'utf8');
const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`已生成 ${path.relative(root, outputFile)}（${sizeKb} KB）`);
