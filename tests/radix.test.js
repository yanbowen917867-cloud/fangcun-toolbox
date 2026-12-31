'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { convertBase, radixTable } = require('../js/core/radix.js');

test('进制转换：二进制、八进制、十进制、十六进制', () => {
  assert.equal(convertBase('1010', 2, 10), '10');
  assert.equal(convertBase('ff', 16, 2), '11111111');
  assert.equal(convertBase('255', 10, 16), 'ff');
  assert.equal(convertBase('255', 10, 16, { uppercase: true }), 'FF');
  assert.equal(convertBase(255, 10, 8), '377');
  assert.equal(convertBase('0', 10, 2), '0');
  assert.equal(convertBase('  1 000 ', 10, 16), '3e8');
  assert.equal(convertBase('1010_1010', 2, 16), 'aa');
});

test('进制转换：超出安全整数的长整数不丢精度', () => {
  assert.equal(convertBase('ffffffffffffffff', 16, 10), '18446744073709551615');
  assert.equal(convertBase('18446744073709551615', 10, 16), 'ffffffffffffffff');
  const huge = '123456789012345678901234567890';
  assert.equal(convertBase(huge, 10, 36), (123456789012345678901234567890n).toString(36));
  assert.equal(convertBase(convertBase(huge, 10, 36), 36, 10), huge);
  assert.equal(convertBase('zz', 36, 10), '1295');
});

test('进制转换：负数、正号与 0 前缀', () => {
  assert.equal(convertBase('-1010', 2, 10), '-10');
  assert.equal(convertBase('+1010', 2, 10), '10');
  assert.equal(convertBase('-0', 10, 16), '0');
  assert.equal(convertBase('0xff', 16, 10), '255');
  assert.equal(convertBase('0b101', 2, 10), '5');
  assert.equal(convertBase('0o17', 8, 10), '15');
  assert.throws(() => convertBase('0xff', 10, 2), /前缀 0x 与所选原进制不一致/);
});

test('进制转换：非法数字与非法进制', () => {
  assert.throws(() => convertBase('2', 2, 10), /不是有效的 2 进制数/);
  assert.throws(() => convertBase('g', 16, 10), /不是有效的 16 进制数/);
  assert.throws(() => convertBase('1.5', 10, 2), /不是有效的 10 进制数/);
  assert.throws(() => convertBase(1.5, 10, 2), /不支持小数或科学计数法/);
  assert.throws(() => convertBase('', 10, 2), /请输入要转换的数字/);
  assert.throws(() => convertBase('   ', 10, 2), /请输入要转换的数字/);
  assert.throws(() => convertBase(null, 10, 2), /请输入要转换的数字/);
  assert.throws(() => convertBase('10', 1, 2), /原进制需为 2 到 36 之间的整数/);
  assert.throws(() => convertBase('10', 10, 37), /目标进制需为 2 到 36 之间的整数/);
  assert.throws(() => convertBase('10', 10, 2.5), /目标进制需为 2 到 36 之间的整数/);
});

test('radixTable：同时输出常用进制', () => {
  assert.deepEqual(radixTable('255', 10), {
    2: '11111111', 8: '377', 10: '255', 16: 'ff', 32: '7v', 36: '73'
  });
  assert.equal(radixTable('ff', 16, { uppercase: true })[16], 'FF');
  assert.equal(radixTable('-7', 10)[2], '-111');
});
