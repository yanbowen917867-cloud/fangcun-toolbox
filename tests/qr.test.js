'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { qrMatrix } = require('../js/core/qr.js');

test('二维码：选择最小版本并输出模块矩阵', () => {
  const qr = qrMatrix('hello', 'M');
  assert.equal(qr.level, 'M');
  assert.equal(qr.version, 1);
  assert.equal(qr.size, 21);
  assert.equal(qr.modules.length, 21);
  assert.equal(qr.modules[0].length, 21);
  // 左上角定位图案的三个角点为深色
  assert.equal(qr.modules[0][0], true);
  assert.equal(qr.modules[0][6], true);
  assert.equal(qr.modules[6][0], true);
});

test('二维码：长内容自动升级版本，容错级别生效', () => {
  const small = qrMatrix('方寸工具箱 Fangcun Toolbox', 'L');
  assert.ok(small.version >= 2);
  assert.ok(small.size === 17 + small.version * 4);
  const high = qrMatrix('方寸工具箱 Fangcun Toolbox', 'H');
  assert.ok(high.version >= small.version);
  const big = qrMatrix('x'.repeat(1200), 'M');
  assert.ok(big.version > 20);
});

test('二维码：非法输入给出中文错误', () => {
  assert.throws(() => qrMatrix(''), /请输入要生成二维码的内容/);
  assert.throws(() => qrMatrix('x', 'Z'), /请选择有效的容错级别/);
  assert.throws(() => qrMatrix('x'.repeat(3000), 'H'), /内容过长/);
  assert.throws(() => qrMatrix(123), /请输入文本/);
});
