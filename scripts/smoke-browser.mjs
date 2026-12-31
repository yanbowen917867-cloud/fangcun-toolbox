#!/usr/bin/env node
// 浏览器端冒烟测试：启动本地静态服务器 + 无头 Chrome/Edge，逐个验证 26 个工具、全局交互与单文件版，并输出截图。
// 用法：node scripts/smoke-browser.mjs
// 依赖：Node.js 22+（内置 WebSocket / fetch）与本机 Chrome 或 Edge（可用环境变量 CHROME_PATH 指定路径）。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shotsDir = path.join(root, 'screenshots');
fs.mkdirSync(shotsDir, { recursive: true });

/* ------------------------------------------------------------ 静态服务器 */

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.md': 'text/markdown; charset=utf-8', '.ico': 'image/x-icon'
};

const server = http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
  } catch (error) {
    response.writeHead(400);
    response.end('bad request');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const filePath = path.normalize(path.join(root, pathname));
  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    response.writeHead(403);
    response.end('forbidden');
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('not found');
      return;
    }
    response.writeHead(200, {
      'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    response.end(data);
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const PORT = server.address().port;
const BASE = `http://127.0.0.1:${PORT}`;

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close(() => resolve(port));
    });
  });
}

/* ------------------------------------------------------------ 查找浏览器 */

function findBrowser() {
  const candidates = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  if (process.platform === 'win32') {
    for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]) {
      if (!base) continue;
      candidates.push(path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
      candidates.push(path.join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    );
  } else {
    candidates.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge');
  }
  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

const browserPath = findBrowser();
if (!browserPath) {
  console.error('没有找到 Chrome 或 Edge，请用环境变量 CHROME_PATH 指定浏览器可执行文件路径。');
  process.exit(1);
}

const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fangcun-smoke-'));
const debugPort = await freePort();
const browser = spawn(browserPath, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--remote-allow-origins=*',
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profileDir}`,
  '--window-size=1280,860', 'about:blank'
], { stdio: 'ignore' });

async function waitForDebugger() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      if (response.ok) return;
    } catch (error) { /* 继续等待 */ }
    await sleep(200);
  }
  throw new Error('浏览器调试端口没有就绪');
}

await waitForDebugger();
const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
const pageTarget = targets.find((target) => target.type === 'page');
if (!pageTarget) throw new Error('没有找到可用的页面目标');

const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let messageId = 0;
const pending = new Map();
const pageErrors = [];
const consoleErrors = [];
const networkRequests = [];

ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const entry = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
    else entry.resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') {
    const details = message.params.exceptionDetails;
    pageErrors.push((details.exception && details.exception.description) || details.text);
  }
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
  }
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push(message.params.entry.text);
  }
  if (message.method === 'Network.requestWillBeSent') {
    networkRequests.push(message.params.request.url);
  }
});

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++messageId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function js(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (result.exceptionDetails) {
    const details = result.exceptionDetails;
    throw new Error('页面脚本错误: ' + ((details.exception && details.exception.description) || details.text));
  }
  return result.result.value;
}

async function waitFor(expression, timeout = 6000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      if (await js(expression)) return;
    } catch (error) { /* 页面可能正在切换 */ }
    await sleep(100);
  }
  throw new Error('等待超时: ' + expression);
}

async function screenshot(name, { fullPage = false } = {}) {
  const result = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: fullPage,
    fromSurface: true
  });
  const file = path.join(shotsDir, name);
  fs.writeFileSync(file, Buffer.from(result.data, 'base64'));
  return file;
}

async function setTheme(theme) {
  await js(`(() => { const current = document.documentElement.dataset.theme; if (current !== '${theme}') document.getElementById('theme-toggle').click(); })()`);
  await sleep(60);
}

async function openTool(id) {
  await js(`location.hash = '#/tool/${id}'`);
  await waitFor(`document.querySelector('.tool-panel') !== null`);
  await sleep(160);
}

async function openHome() {
  await js(`location.hash = '#/'`);
  await waitFor(`document.getElementById('tools-title') !== null`);
  await sleep(120);
}

/* ------------------------------------------------------------ 测试框架 */

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log('  ✓ ' + name);
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
    console.log('  ✗ ' + name + ' → ' + error.message);
  }
}

/* ------------------------------------------------------------ 开始验证 */

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: BASE + '/index.html' });
await waitFor(`document.readyState === 'complete' && document.querySelectorAll('.tool-card').length > 0`);

console.log('\n[首页与全局交互]');
await test('首页展示 26 个工具卡片与品牌区', async () => {
  assert.equal(await js(`document.querySelectorAll('.tool-card').length`), 26);
  assert.equal(await js(`document.querySelectorAll('.chip').length`), 6);
  assert.equal(await js(`document.querySelectorAll('.chips a.chip').length`), 1);
  const chipTexts = await js(`[...document.querySelectorAll('.chips .chip')].map((node) => node.textContent)`);
  assert.deepEqual(chipTexts, ['全部26', '收藏0', '文本7', '开发12', '图片2', '计算5']);
  assert.match(await js(`document.title`), /方寸工具箱/);
  assert.match(await js(`document.querySelector('.hero h1').textContent`), /方寸之间/);
});

await test('搜索：实时过滤、下拉结果、空结果提示与恢复', async () => {
  const found = await js(`(() => {
    const input = document.getElementById('search');
    input.focus();
    input.value = 'json';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return {
      cards: document.querySelectorAll('.tool-card').length,
      items: [...document.querySelectorAll('.search-item')].map((node) => node.textContent),
      expanded: input.getAttribute('aria-expanded'),
      heading: document.getElementById('tools-title').textContent
    };
  })()`);
  // 「JSON 格式化」与「CSV 转 JSON / Markdown」都应命中
  assert.equal(found.cards, 2);
  assert.ok(found.items.some((text) => text.includes('JSON 格式化')));
  assert.equal(found.expanded, 'true');
  assert.equal(found.heading, '搜索结果');

  const empty = await js(`(() => {
    const input = document.getElementById('search');
    input.value = 'zzzz';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return {
      cards: document.querySelectorAll('.tool-card').length,
      empty: document.querySelector('.empty h3') && document.querySelector('.empty h3').textContent,
      dropdown: document.querySelector('.search-empty') && document.querySelector('.search-empty').textContent
    };
  })()`);
  assert.equal(empty.cards, 0);
  assert.equal(empty.empty, '没有找到相关工具');
  assert.equal(empty.dropdown, '没有找到相关工具');

  await js(`(() => {
    const input = document.getElementById('search');
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.blur();
  })()`);
  assert.equal(await js(`document.querySelectorAll('.tool-card').length`), 26);
});

await test('搜索：回车打开第一个结果并清空搜索框', async () => {
  await js(`(() => {
    const input = document.getElementById('search');
    input.focus();
    input.value = '贷款';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  })()`);
  await waitFor(`location.hash === '#/tool/loan' && document.querySelector('.tool-head h1') !== null`);
  assert.equal(await js(`document.querySelector('.tool-head h1').textContent`), '贷款计算');
  assert.equal(await js(`document.getElementById('search').value`), '');
});

await test('分类筛选：文本分类 7 个工具，全部恢复 26 个', async () => {
  await openHome();
  const text = await js(`(() => {
    [...document.querySelectorAll('.chip')].find((button) => button.textContent.startsWith('文本')).click();
    return { cards: document.querySelectorAll('.tool-card').length, heading: document.getElementById('tools-title').textContent };
  })()`);
  assert.equal(text.cards, 7);
  assert.equal(text.heading, '文本');
  await js(`[...document.querySelectorAll('.chip')].find((button) => button.textContent.startsWith('全部')).click()`);
  assert.equal(await js(`document.querySelectorAll('.tool-card').length`), 26);
});

await test('收藏：工具页切换、localStorage 持久化、收藏页展示', async () => {
  await openTool('json');
  await js(`(() => { const button = document.querySelector('.fav-btn'); if (button.getAttribute('aria-pressed') !== 'true') button.click(); })()`);
  assert.equal(await js(`document.querySelector('.fav-btn').getAttribute('aria-pressed')`), 'true');
  assert.match(await js(`document.querySelector('.fav-btn').textContent`), /已收藏/);
  assert.ok((await js(`JSON.parse(localStorage.getItem('fangcun.favorites.v1') || '[]')`)).includes('json'));
  await openHome();
  assert.match(await js(`document.querySelector('.recent') ? document.querySelector('.recent').textContent : ''`), /JSON 格式化/);
  await js(`location.hash = '#/favorites'`);
  await waitFor(`document.querySelector('.tool-head h1') !== null`);
  assert.equal(await js(`document.querySelectorAll('.tool-card').length`), 1);
  assert.equal(await js(`document.querySelector('.tool-card .tool-name').textContent.includes('JSON 格式化')`), true);
});

await test('主题切换：深色 / 浅色切换并写入 localStorage', async () => {
  await setTheme('light');
  await js(`document.getElementById('theme-toggle').click()`);
  assert.equal(await js(`document.documentElement.dataset.theme`), 'dark');
  assert.equal(await js(`localStorage.getItem('fangcun.theme')`), 'dark');
  assert.match(await js(`document.getElementById('theme-icon').textContent`), /☀/);
  await js(`document.getElementById('theme-toggle').click()`);
  assert.equal(await js(`document.documentElement.dataset.theme`), 'light');
});

await test('未知路由给出「没有找到这个工具」', async () => {
  await js(`location.hash = '#/tool/not-a-real-tool'`);
  await waitFor(`document.querySelector('.empty h3') !== null`);
  assert.equal(await js(`document.querySelector('.empty h3').textContent`), '没有找到这个工具');
});

/* ------------------------------------------------------------ 文本工具 */

console.log('\n[文本工具]');
await openTool('text-stats');
await test('文本统计：实时统计 Unicode 字符、汉字、单词、数字与字节', async () => {
  const stats = await js(`new Promise((resolve) => {
    const panel = document.querySelector('.tool-panel');
    const ta = panel.querySelector('textarea');
    ta.value = '你好 ABC 123';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => resolve([...panel.querySelectorAll('.stat-value')].map((node) => node.textContent)), 320);
  })`);
  assert.deepEqual(stats, ['10', '8', '2', '1', '3', '1', '14']);
  assert.equal(await js(`(() => { const panel = document.querySelector('.tool-panel'); return [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '填入示例') !== undefined; })()`), true);
});

await openTool('text-diff');
await test('文本对比：行级 diff 渲染、计数与复制 / 下载按钮', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    const areas = panel.querySelectorAll('textarea');
    areas[0].value = '第一行\\n第二行\\n第三行';
    areas[1].value = '第一行\\n第二行改了\\n第三行\\n第四行';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '对比').click();
    return {
      lines: [...panel.querySelectorAll('.diff-line')].map((node) => node.className.replace('diff-line ', '') + ':' + node.querySelector('code').textContent.trim()),
      summary: panel.querySelector('.diff-summary').textContent,
      buttons: [...panel.querySelectorAll('.field-tools button')].filter((button) => ['复制', '下载'].includes(button.textContent.trim())).map((button) => button.disabled)
    };
  })()`);
  assert.deepEqual(result.lines, ['diff-same:第一行', 'diff-del:第二行', 'diff-add:第二行改了', 'diff-same:第三行', 'diff-add:第四行']);
  assert.match(result.summary, /新增 2 行/);
  assert.match(result.summary, /删除 1 行/);
  assert.match(result.summary, /未变 2 行/);
  assert.deepEqual(result.buttons, [false, false]);

  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    const areas = panel.querySelectorAll('textarea');
    areas[0].value = 'a\\n'.repeat(5000);
    areas[1].value = 'b';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '对比').click();
    return panel.querySelector('.error').textContent;
  })()`);
  assert.match(error, /行数过多/);
});

await openTool('text-mask');
await test('文本脱敏：手机号、身份证、邮箱、银行卡', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = '手机 13812345678，身份证 11010519491231002X，邮箱 zhangsan@example.com，卡 6222021234567890';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '脱敏').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(result, '手机 138****5678，身份证 110105********002X，邮箱 z***@example.com，卡 6222********7890');
});

await openTool('text-case');
await test('命名与大小写转换：camelCase', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = 'hello world-foo_barBaz';
    panel.querySelector('select').value = 'camel';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '转换').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(result, 'helloWorldFooBarBaz');
});

await openTool('rmb');
await test('人民币大写：金额转换与非法输入提示', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '1234.56';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '转换为大写').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(result, '壹仟贰佰叁拾肆元伍角陆分');
  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '1.234';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '转换为大写').click();
    return { text: panel.querySelector('.error').textContent, output: panel.querySelector('textarea.output').value };
  })()`);
  assert.match(error.text, /最多保留两位小数/);
  assert.equal(error.output, '');
});

await openTool('list-sort');
await test('列表去重排序：去重保序、数字升序与行数提示', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = '10\\n2\\n10\\n1\\n 2 ';
    const selects = panel.querySelectorAll('select');
    selects[0].value = 'asc';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '处理').click();
    return { output: panel.querySelector('textarea.output').value, hint: [...panel.querySelectorAll('.hint')].map((node) => node.textContent).join('|') };
  })()`);
  assert.equal(result.output, '1\n2\n10');
  assert.match(result.hint, /原有 5 行/);
  assert.match(result.hint, /处理后 3 行/);
});

/* ------------------------------------------------------------ 开发工具 */

console.log('\n[开发工具]');
await openTool('json');
await test('JSON 格式化：美化、保留长整数与键顺序', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = '{"b":1,"a":[1,2],"big":9007199254740993}';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '处理').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(result, '{\n  "b": 1,\n  "a": [\n    1,\n    2\n  ],\n  "big": 9007199254740993\n}');
});

await openTool('base64');
await test('Base64 编解码：中文编码与解码往返', async () => {
  const encoded = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = '你好';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '执行').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(encoded, '5L2g5aW9');
  const decoded = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('select').value = 'decode';
    panel.querySelector('textarea').value = '5L2g5aW9';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '执行').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(decoded, '你好');
});

await openTool('url');
await test('URL 编解码：组件编码与完整地址模式', async () => {
  const encoded = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = 'a b&c';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '执行').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(encoded, 'a%20b%26c');
  const full = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelectorAll('select')[1].value = 'full';
    panel.querySelector('textarea').value = 'https://example.com/路径?q=方寸 工具箱';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '执行').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(full, /^https:\/\/example\.com\/%E8%B7%AF%E5%BE%84\?q=%E6%96%B9%E5%AF%B8%20%E5%B7%A5%E5%85%B7%E7%AE%B1$/);
});

await openTool('timestamp');
await test('时间戳转换：秒级时间戳输出本地、UTC、ISO 与星期', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '1735600000';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '转换').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(result, /识别为：秒级时间戳/);
  assert.match(result, /秒级时间戳：1735600000/);
  assert.match(result, /毫秒级时间戳：1735600000000/);
  assert.match(result, /UTC 时间：2024-12-30 23:06:40/);
  assert.match(result, /ISO 8601：2024-12-30T23:06:40\.000Z/);
});

await openTool('uuid');
await test('UUID 生成：默认 5 条、格式正确、换一批不同', async () => {
  const first = await js(`document.querySelector('.tool-panel textarea.output').value`);
  const lines = first.split('\n');
  assert.equal(lines.length, 5);
  for (const line of lines) assert.match(line, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const second = await js(`(() => { const panel = document.querySelector('.tool-panel'); [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '换一批').click(); return panel.querySelector('textarea.output').value; })()`);
  assert.notEqual(first, second);
});

await openTool('password');
await test('密码生成器：默认长度 16、四类字符、换一个不同', async () => {
  const first = await js(`document.querySelector('.tool-panel textarea.output').value`);
  assert.equal(first.length, 16);
  assert.match(first, /[A-Z]/);
  assert.match(first, /[a-z]/);
  assert.match(first, /[0-9]/);
  assert.match(first, /[!@#$%^&*()\-_=+\[\]{};:,.?]/);
  const second = await js(`(() => { const panel = document.querySelector('.tool-panel'); [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '换一个').click(); return panel.querySelector('textarea.output').value; })()`);
  assert.notEqual(first, second);
});

await openTool('hash');
await test('哈希计算：SHA-256 与 MD5 切换', async () => {
  const sha = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = 'abc';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '计算哈希').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(sha, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const md5 = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('select').value = 'md5';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '计算哈希').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(md5, '900150983cd24fb0d6963f7d28e17f72');
});

await openTool('qr');
await test('二维码生成：初始不报错、输入后生成并可下载', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    const stage = panel.querySelector('.qr-stage');
    const canvas = stage.querySelector('canvas');
    const initial = { stageHidden: stage.hidden, error: panel.querySelector('.error').hidden };
    panel.querySelector('textarea').value = 'hello';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '生成二维码').click();
    return {
      initial,
      hidden: stage.hidden,
      width: canvas.width,
      height: canvas.height,
      meta: stage.querySelector('.qr-meta').textContent,
      downloadDisabled: [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '下载 PNG').disabled,
      error: panel.querySelector('.error').hidden
    };
  })()`);
  assert.equal(result.initial.stageHidden, true);
  assert.equal(result.initial.error, true);
  assert.equal(result.hidden, false);
  assert.equal(result.width, 203);
  assert.equal(result.height, 203);
  assert.match(result.meta, /版本 1/);
  assert.match(result.meta, /21 × 21 模块/);
  assert.equal(result.downloadDisabled, false);
  assert.equal(result.error, true);
});

/* ------------------------------------------------------------ 图片 / 计算 */

console.log('\n[图片与计算工具]');
await openTool('image');
await test('图片压缩：本地解码、PNG 输出、转 JPEG 与预览信息', async () => {
  const result = await js(`(async () => {
    const panel = document.querySelector('.tool-panel');
    const input = panel.querySelector('input[type=file]');
    const makeFile = async (w, h, color, name) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      return new File([blob], name, { type: 'image/png' });
    };
    const send = (file) => {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    send(await makeFile(64, 48, '#ff0000', 'test.png'));
    await new Promise((resolve) => setTimeout(resolve, 600));
    const pngBlock = panel.querySelector('.result-head').parentElement;
    const first = {
      hidden: pngBlock.hidden,
      pills: [...panel.querySelectorAll('.pill')].map((node) => node.textContent),
      metas: [...panel.querySelectorAll('.preview-meta')].map((node) => node.textContent),
      previews: [...panel.querySelectorAll('.preview-card img')].map((img) => img.src.startsWith('blob:') && img.naturalWidth > 0),
      downloadDisabled: [...panel.querySelectorAll('button')].find((button) => button.textContent.includes('下载处理后图片')).disabled
    };
    panel.querySelectorAll('select')[0].value = 'image/jpeg';
    send(await makeFile(64, 48, '#00ff00', 'test.png'));
    await new Promise((resolve) => setTimeout(resolve, 600));
    const second = {
      metas: [...panel.querySelectorAll('.preview-meta')].map((node) => node.textContent),
      pills: [...panel.querySelectorAll('.pill')].map((node) => node.textContent)
    };
    return { first, second };
  })()`);
  assert.equal(result.first.hidden, false);
  assert.ok(result.first.pills.some((text) => text.includes('64 × 48 px')));
  assert.ok(result.first.metas[0].includes('64 × 48 px'));
  assert.ok(result.first.metas[1].includes('image/png'));
  assert.deepEqual(result.first.previews, [true, true]);
  assert.equal(result.first.downloadDisabled, false);
  assert.ok(result.second.metas[1].includes('image/jpeg'));
  assert.ok(result.second.pills.some((text) => text.includes('输出')));
});

await openTool('date');
await test('日期计算：日期差与日期推算（含月末夹取）', async () => {
  const diff = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    const inputs = panel.querySelectorAll('input[type=date]');
    inputs[0].value = '2024-01-01';
    inputs[1].value = '2024-12-31';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '计算').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(diff, /共相差 365 天/);
  assert.match(diff, /0 年 11 个月 30 天/);
  assert.match(diff, /约 52\.1 周/);

  const added = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    const mode = panel.querySelectorAll('select')[0];
    mode.value = 'add';
    mode.dispatchEvent(new Event('change', { bubbles: true }));
    const inputs = panel.querySelectorAll('input[type=date]');
    inputs[2].value = '2024-02-29';
    panel.querySelector('input[type=number]').value = '1';
    panel.querySelectorAll('select')[1].value = 'year';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '计算').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(added, /结果日期：2025-02-28/);
  assert.match(added, /星期：星期五/);
});

await openTool('loan');
await test('贷款计算：默认等额本息月供与 360 期明细，切换等额本金', async () => {
  const first = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    return {
      summary: panel.querySelector('.summary-grid').textContent,
      rows: panel.querySelectorAll('table.schedule tbody tr').length,
      csvDisabled: [...panel.querySelectorAll('button')].find((button) => button.textContent.includes('下载明细 CSV')).disabled
    };
  })()`);
  assert.match(first.summary, /5,307\.27/);
  assert.match(first.summary, /还款期数/);
  assert.equal(first.rows, 360);
  assert.equal(first.csvDisabled, false);

  const second = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('select').value = 'equal-principal';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '计算').click();
    return { summary: panel.querySelector('.summary-grid').textContent, rows: panel.querySelectorAll('table.schedule tbody tr').length };
  })()`);
  assert.match(second.summary, /6,861\.11/);
  assert.match(second.summary, /末月还款/);
  assert.equal(second.rows, 360);

  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelectorAll('input.input')[0].value = '';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '计算').click();
    return panel.querySelector('.error').textContent;
  })()`);
  assert.match(error, /请输入贷款金额/);
});

await openTool('idcard');
await test('身份证校验：有效号码解析信息、错误校验码给出原因', async () => {
  const valid = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '11010519491231002X';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '校验').click();
    return { badge: panel.querySelector('.badge').textContent, kv: panel.querySelector('.kv').textContent };
  })()`);
  assert.match(valid.badge, /校验通过/);
  assert.match(valid.kv, /1949-12-31/);
  assert.match(valid.kv, /女/);
  assert.match(valid.kv, /北京/);

  const invalid = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '110105194912310021';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '校验').click();
    return panel.querySelector('.badge').textContent;
  })()`);
  assert.match(invalid, /校验码不正确/);
});

await openTool('random');
await test('随机抽签与分组：抽签结果与 4 人均分 2 组', async () => {
  const draw = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = '张三\\n李四\\n王五\\n赵六';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '随机抽取 / 分组').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(draw, /从 4 个候选中抽取 1 个/);

  const groups = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    const mode = panel.querySelector('select');
    mode.value = 'group';
    mode.dispatchEvent(new Event('change', { bubbles: true }));
    const numberInputs = [...panel.querySelectorAll('input[type=number]')];
    numberInputs[1].value = '2';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '随机抽取 / 分组').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(groups, /分为 2 组/);
  assert.match(groups, /第 1 组（2 人）/);
  assert.match(groups, /第 2 组（2 人）/);
});

/* ------------------------------------------------------------ v1.1 新工具 */

console.log('\n[新工具：正则 / 进制 / 颜色 / JWT / CSV / 单位 / 水印]');

await openTool('regex');
await test('正则表达式测试：匹配高亮、分组列表与替换', async () => {
  const match = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '测试匹配').click();
    return {
      summary: panel.querySelector('.diff-summary').textContent,
      marks: [...panel.querySelectorAll('.regex-mark')].map((n) => n.textContent),
      items: panel.querySelectorAll('.match-list li').length,
      first: panel.querySelector('.match-list li').textContent
    };
  })()`);
  assert.equal(match.summary, '共 4 个匹配。');
  assert.deepEqual(match.marks, ['20261231', '13812345678', '99', '50']);
  assert.equal(match.items, 4);
  assert.match(match.first, /位置 3/);

  const replaced = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelectorAll('input.input')[1].value = 'NUM';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '替换').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(replaced, '订单 NUM，电话 NUM，金额 NUM.NUM');

  const grouped = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelectorAll('input.input')[0].value = '(\\\\d+)-(\\\\d+)';
    panel.querySelector('textarea').value = '10-20';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '测试匹配').click();
    return panel.querySelector('.match-list li').textContent;
  })()`);
  assert.match(grouped, /分组：“10”、“20”/);

  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelectorAll('input.input')[0].value = '[';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '测试匹配').click();
    return panel.querySelector('.error').textContent;
  })()`);
  assert.match(error, /正则表达式有误/);
});

await openTool('radix');
await test('进制转换：常用进制、自定义进制与大整数', async () => {
  const first = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    return { out: panel.querySelector('textarea.output').value, input: panel.querySelector('input.input').value };
  })()`);
  assert.equal(first.input, '255');
  assert.match(first.out, /二进制 \(2\)：11111111/);
  assert.match(first.out, /十六进制 \(16\)：ff/);
  assert.match(first.out, /三十二进制 \(32\)：7v/);

  const custom = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = 'ff';
    panel.querySelector('select').value = '16';
    panel.querySelector('input[type=number]').value = '7';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(custom, /十进制 \(10\)：255/);
  assert.match(custom, /自定义进制 \(7\)：513/);

  const big = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = 'ffffffffffffffff';
    panel.querySelector('select').value = '16';
    panel.querySelector('input[type=number]').value = '';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(big, /十进制 \(10\)：18446744073709551615/);

  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '2';
    panel.querySelector('select').value = '2';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return panel.querySelector('.error').textContent;
  })()`);
  assert.match(error, /不是有效的 2 进制数/);
});

await openTool('color');
await test('颜色转换：HEX / RGB / HSL 与对比度', async () => {
  const first = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    return { out: panel.querySelector('textarea.output').value, swatch: panel.querySelector('.color-swatch').style.background };
  })()`);
  assert.match(first.out, /HEX：#c8502e/);
  assert.match(first.out, /RGB：rgb\(200, 80, 46\)/);
  assert.match(first.out, /相对亮度：/);
  assert.ok(first.swatch.length > 0);

  const rgb = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = 'rgb(255, 0, 0)';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(rgb, /HEX：#ff0000/);
  assert.match(rgb, /HSL：hsl\(0, 100%, 50%\)/);
  assert.match(rgb, /与黑色对比度：/);

  const hsl = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = 'hsl(120, 100%, 50%)';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(hsl, /HEX：#00ff00/);

  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '#12';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return { err: panel.querySelector('.error').textContent, out: panel.querySelector('textarea.output').value };
  })()`);
  assert.match(error.err, /HEX 颜色格式/);
  assert.equal(error.out, '');
});

await openTool('jwt');
await test('JWT 解码：Header / Payload、签名与状态徽标', async () => {
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '填入示例').click();
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '解码').click();
    return { out: panel.querySelector('textarea.output').value, badge: panel.querySelector('.badge').textContent };
  })()`);
  assert.match(result.out, /"alg": "HS256"/);
  assert.match(result.out, /"name": "John Doe"/);
  assert.match(result.out, /算法：HS256/);
  assert.match(result.out, /签发时间：/);
  assert.match(result.badge, /未设置过期时间/);

  const expired = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    const encode = (value) => btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    panel.querySelector('textarea').value = encode({ alg: 'none', typ: 'JWT' }) + '.' + encode({ exp: 1 }) + '.';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '解码').click();
    return panel.querySelector('.badge').textContent;
  })()`);
  assert.match(expired, /已过期/);

  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = 'not-a-jwt';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '解码').click();
    return panel.querySelector('.error').textContent;
  })()`);
  assert.match(error, /应为 header\.payload\.signature 三段/);
});

await openTool('csv');
await test('CSV 转 JSON / Markdown：引号、表头与格式切换', async () => {
  const json = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '填入示例').click();
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return { out: panel.querySelector('textarea.output').value, hint: [...panel.querySelectorAll('.hint')].map((n) => n.textContent).join('|') };
  })()`);
  const data = JSON.parse(json.out);
  assert.equal(data.length, 3);
  assert.deepEqual(data[0], { '姓名': '张三', '城市': '北京', '备注': '喜欢, 吃火锅' });
  assert.deepEqual(data[1], { '姓名': '李四', '城市': '上海', '备注': '说 "你好"' });
  assert.match(json.hint, /共 3 行 × 3 列（JSON）/);

  const markdown = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelectorAll('select')[0].value = 'markdown';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(markdown, /^\| 姓名 \| 城市 \| 备注 \|/);
  assert.match(markdown, /\| --- \| --- \| --- \|/);
  assert.match(markdown, /\| 张三 \| 北京 \| 喜欢, 吃火锅 \|/);

  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = '';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '转换').click();
    return panel.querySelector('.error').textContent;
  })()`);
  assert.match(error, /请输入 CSV 内容/);
});

await openTool('units');
await test('单位换算：默认换算、切换类别与温度', async () => {
  const first = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    return { out: panel.querySelector('textarea.output').value, selects: [...panel.querySelectorAll('select')].map((s) => s.value) };
  })()`);
  assert.match(first.out, /^1 千米 = 1000 米/);
  assert.match(first.out, /同类别换算：/);
  assert.deepEqual(first.selects, ['length', 'km', 'm']);

  const temperature = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    const category = panel.querySelectorAll('select')[0];
    category.value = 'temperature';
    category.dispatchEvent(new Event('change', { bubbles: true }));
    return { out: panel.querySelector('textarea.output').value, selects: [...panel.querySelectorAll('select')].map((s) => s.value) };
  })()`);
  assert.deepEqual(temperature.selects, ['temperature', 'c', 'f']);
  assert.match(temperature.out, /^1 摄氏度（°C） = 33\.8 华氏度（°F）/);

  const custom = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '100';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '换算').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.match(custom, /^100 摄氏度（°C） = 212 华氏度（°F）/);

  const error = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('input.input').value = '';
    [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '换算').click();
    return panel.querySelector('.error').textContent;
  })()`);
  assert.match(error, /请输入数值/);
});

await openTool('watermark');
await test('图片加水印：选择图片、添加水印并生成可下载预览', async () => {
  const result = await js(`(async () => {
    const panel = document.querySelector('.tool-panel');
    const input = panel.querySelector('input[type=file]');
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#3366cc';
    ctx.fillRect(0, 0, 120, 80);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], 'bg.png', { type: 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 500));
    const applyButton = [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '添加水印');
    const applyDisabledBefore = applyButton.disabled;
    const info = [...panel.querySelectorAll('.hint')].map((n) => n.textContent).join('|');
    applyButton.click();
    await new Promise((resolve) => setTimeout(resolve, 600));
    const downloadButton = [...panel.querySelectorAll('button')].find((b) => b.textContent.trim() === '下载加水印图片');
    return {
      applyDisabledBefore,
      info,
      downloadDisabled: downloadButton.disabled,
      metas: [...panel.querySelectorAll('.preview-meta')].map((n) => n.textContent),
      pills: [...panel.querySelectorAll('.pill')].map((n) => n.textContent),
      previews: [...panel.querySelectorAll('.preview-card img')].map((img) => img.src.startsWith('blob:') && img.naturalWidth > 0)
    };
  })()`);
  assert.equal(result.applyDisabledBefore, false);
  assert.match(result.info, /已选择：bg\.png（120 × 80 px/);
  assert.equal(result.downloadDisabled, false);
  assert.ok(result.metas[0].includes('120 × 80 px'));
  assert.ok(result.metas[1].includes('image/png'));
  assert.ok(result.pills.some((text) => text.includes('水印：方寸工具箱')));
  assert.ok(result.pills.some((text) => text.includes('位置：右下角')));
  assert.deepEqual(result.previews, [true, true]);
});

/* ------------------------------------------------------------ 截图 */

console.log('\n[截图]');
await openHome();
await setTheme('light');
await js(`document.getElementById('search').blur()`);
await screenshot('home-light.png', { fullPage: true });
await screenshot('home-light-viewport.png');
await setTheme('dark');
await screenshot('home-dark.png', { fullPage: true });
await setTheme('light');

await openTool('json');
await js(`(() => {
  const panel = document.querySelector('.tool-panel');
  [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '填入示例').click();
  [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '处理').click();
})()`);
await screenshot('tool-json.png', { fullPage: true });

await openTool('loan');
await screenshot('tool-loan.png', { fullPage: true });

await openTool('qr');
await js(`(() => {
  const panel = document.querySelector('.tool-panel');
  [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '填入示例').click();
  [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '生成二维码').click();
})()`);
await screenshot('tool-qr.png', { fullPage: true });

await openTool('text-diff');
await js(`(() => {
  const panel = document.querySelector('.tool-panel');
  [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '填入示例').click();
  [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '对比').click();
})()`);
await screenshot('tool-diff.png', { fullPage: true });

await openTool('regex');
await js(`(() => {
  const panel = document.querySelector('.tool-panel');
  [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '测试匹配').click();
})()`);
await screenshot('tool-regex.png', { fullPage: true });

await openTool('units');
await screenshot('tool-units.png', { fullPage: true });

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await openHome();
await setTheme('light');
await screenshot('mobile-home.png');
await openTool('text-stats');
await screenshot('mobile-text-stats.png');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });

/* ------------------------------------------------------------ PWA 离线 */

console.log('\n[PWA 离线]');
await test('Service Worker 注册、接管页面，断网刷新后首页仍可用', async () => {
  await openHome();
  const registration = await js(`navigator.serviceWorker.ready.then((reg) => ({ scope: reg.scope, active: !!(reg.active && reg.active.state === 'activated') }))`);
  assert.equal(registration.active, true);
  assert.match(registration.scope, /^http:\/\/127\.0\.0\.1:\d+\/$/);
  await send('Page.reload');
  await waitFor(`navigator.serviceWorker.controller !== null && document.querySelectorAll('.tool-card').length === 26`, 10000);
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await send('Page.reload');
  await waitFor(`document.readyState === 'complete' && document.querySelectorAll('.tool-card').length === 26`, 10000);
  assert.match(await js(`document.title`), /方寸工具箱/);
  assert.equal(await js(`document.documentElement.dataset.theme`), 'light');
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
});

/* ------------------------------------------------------------ 单文件版 */

console.log('\n[单文件版]');
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-single.mjs')], { stdio: 'inherit' });
await test('单文件版：file:// 下双击可用，工具运行正常', async () => {
  const single = path.join(root, 'dist', 'fangcun-toolbox.html');
  assert.ok(fs.existsSync(single), '请先运行 node scripts/build-single.mjs');
  const appErrorsBefore = pageErrors.length;
  await send('Page.navigate', { url: pathToFileURL(single).href });
  await waitFor(`document.readyState === 'complete' && document.querySelectorAll('.tool-card').length === 26`);
  assert.equal(await js(`document.querySelector('link[rel="manifest"]') === null`), true);
  await js(`location.hash = '#/tool/json'`);
  await waitFor(`document.querySelector('.tool-panel') !== null`);
  const result = await js(`(() => {
    const panel = document.querySelector('.tool-panel');
    panel.querySelector('textarea').value = '{"a":1}';
    [...panel.querySelectorAll('button')].find((button) => button.textContent.trim() === '处理').click();
    return panel.querySelector('textarea.output').value;
  })()`);
  assert.equal(result, '{\n  "a": 1\n}');
  await js(`location.hash = '#/tool/password'`);
  await waitFor(`document.querySelector('.tool-panel') !== null`);
  assert.equal(await js(`document.querySelector('.tool-panel textarea.output').value.length`), 16);
  assert.equal(pageErrors.length, appErrorsBefore, '单文件版出现脚本错误');
});

/* ------------------------------------------------------------ 汇总 */

const appOrigins = [BASE, 'file://', 'data:', 'blob:', 'about:'];
const unexpectedRequests = networkRequests.filter((url) => !appOrigins.some((prefix) => url.startsWith(prefix)));
const failed = results.filter((item) => !item.ok);
console.log('\n---------------- 汇总 ----------------');
console.log(`测试：${results.length} 项，通过 ${results.length - failed.length} 项，失败 ${failed.length} 项`);
if (failed.length) for (const item of failed) console.log('  ✗ ' + item.name + ' → ' + item.error);
console.log(`外部网络请求：${unexpectedRequests.length} 个`);
if (unexpectedRequests.length) console.log(unexpectedRequests.join('\n'));
console.log(`页面脚本错误（Runtime.exceptionThrown）：${pageErrors.length} 个`);
if (pageErrors.length) console.log(pageErrors.join('\n'));
console.log(`控制台错误（console.error / Log error）：${consoleErrors.length} 个`);
if (consoleErrors.length) console.log(consoleErrors.join('\n'));
console.log(`截图输出目录：${shotsDir}`);

const ok = failed.length === 0 && unexpectedRequests.length === 0 && pageErrors.length === 0 && consoleErrors.length === 0;
if (!ok) process.exitCode = 1;

ws.close();
browser.kill();
await new Promise((resolve) => server.close(resolve));
await sleep(400);
try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (error) { /* 临时目录清理失败不影响结果 */ }
