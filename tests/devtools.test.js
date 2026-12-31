'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  urlEncode, urlDecode, convertTimestamp, formatTimestamp, weekdayOf, generateUuids, generatePassword
} = require('../js/core/devtools.js');

test('URL：组件与完整地址编解码', () => {
  assert.equal(urlEncode('方寸 工具箱&a=1', 'component'), '%E6%96%B9%E5%AF%B8%20%E5%B7%A5%E5%85%B7%E7%AE%B1%26a%3D1');
  assert.equal(urlDecode(urlEncode('方寸 工具箱&a=1', 'component'), 'component'), '方寸 工具箱&a=1');
  const url = 'https://example.com/搜索?q=方寸 工具箱&lang=zh';
  const encoded = urlEncode(url, 'full');
  assert.equal(encoded, 'https://example.com/%E6%90%9C%E7%B4%A2?q=%E6%96%B9%E5%AF%B8%20%E5%B7%A5%E5%85%B7%E7%AE%B1&lang=zh');
  assert.equal(urlDecode(encoded, 'full'), url);
  assert.equal(urlEncode('a b', 'component'), 'a%20b');
});

test('URL：加号处理、非法输入与模式校验', () => {
  assert.equal(urlDecode('a+b%20c', 'component', true), 'a b c');
  assert.equal(urlDecode('a+b%20c', 'component', false), 'a+b c');
  assert.equal(urlDecode('https://x.test/a+b?q=1', 'full', true), 'https://x.test/a+b?q=1');
  assert.throws(() => urlDecode('%E0%A4%A', 'component'), /编码格式有误/);
  assert.throws(() => urlDecode('%', 'full'), /编码格式有误/);
  assert.throws(() => urlEncode('a', 'nope'), /请选择编码方式/);
  assert.throws(() => urlDecode('a', 'nope'), /请选择编码方式/);
  assert.throws(() => urlEncode(123), /请输入文本/);
  // 编码后的 %2B 是真正的加号，不应被当作空格
  assert.equal(urlDecode(urlEncode('a+b', 'component'), 'component', true), 'a+b');
});

test('时间戳：秒、毫秒与日期互相转换', () => {
  const sec = convertTimestamp('1735600000');
  assert.equal(sec.source, 'seconds');
  assert.equal(sec.seconds, 1735600000);
  assert.equal(sec.millis, 1735600000000);
  assert.equal(sec.utc, '2024-12-30 23:06:40');
  assert.equal(sec.iso, '2024-12-30T23:06:40.000Z');
  assert.equal(sec.local, formatTimestamp(1735600000000, 'local'));

  const ms = convertTimestamp('1735600000000');
  assert.equal(ms.source, 'milliseconds');
  assert.equal(ms.millis, 1735600000000);
  assert.equal(convertTimestamp(1735600000).millis, 1735600000000);
  assert.equal(convertTimestamp(1735600000000).seconds, 1735600000);
});

test('时间戳：日期字符串按本地时间解析，带时区按偏移解析', () => {
  const local = convertTimestamp('2026-12-31 09:30:00');
  assert.equal(local.source, 'date');
  assert.equal(local.local, '2026-12-31 09:30:00');
  assert.equal(local.seconds, Math.floor(new Date(2026, 11, 31, 9, 30, 0).getTime() / 1000));
  assert.equal(local.weekday, '星期四');
  const localDate = new Date(2026, 11, 31, 9, 30, 0);
  assert.equal(local.millis, localDate.getTime());

  assert.equal(convertTimestamp('2026/12/31').local, '2026-12-31 00:00:00');
  assert.equal(convertTimestamp('2026-12-31').local, '2026-12-31 00:00:00');
  assert.equal(convertTimestamp('2024-02-29').local, '2024-02-29 00:00:00');

  const utc = convertTimestamp('2026-12-31T09:30:00Z');
  assert.equal(utc.source, 'date');
  assert.equal(utc.millis, Date.UTC(2026, 11, 31, 9, 30, 0));
  assert.equal(utc.utc, '2026-12-31 09:30:00');
  assert.equal(utc.iso, '2026-12-31T09:30:00.000Z');

  const offset = convertTimestamp('2026-12-31T09:30:00+08:00');
  assert.equal(offset.utc, '2026-12-31 01:30:00');
  assert.equal(offset.millis, Date.UTC(2026, 11, 31, 1, 30, 0));
});

test('时间戳：非法输入给出中文错误', () => {
  for (const bad of ['2026-02-30', '2026-13-01', '2026-12-32', '2026-12-31 25:00', '2026-12-31 09:60', 'abc', '2026-12-31T09:30:00+25:00']) {
    assert.throws(() => convertTimestamp(bad), /无法识别的时间格式|时间戳超出支持范围/, bad);
  }
  assert.throws(() => convertTimestamp('12345678901234'), /时间戳位数不正确/);
  assert.throws(() => convertTimestamp(''), /请输入时间戳或日期时间/);
  assert.throws(() => convertTimestamp('   '), /请输入时间戳或日期时间/);
  assert.throws(() => convertTimestamp(null), /请输入时间戳或日期时间/);
  assert.throws(() => convertTimestamp(NaN), /请输入有效的时间戳/);
  assert.throws(() => convertTimestamp(Infinity), /请输入有效的时间戳/);
  assert.throws(() => convertTimestamp({}), /请输入时间戳或日期时间/);
  assert.throws(() => formatTimestamp(NaN, 'utc'), /时间戳无效/);
  assert.throws(() => formatTimestamp(0, 'mars'), /请选择时区/);
});

test('时间戳：格式化辅助函数', () => {
  assert.equal(formatTimestamp(Date.UTC(2026, 11, 31, 1, 2, 3), 'utc'), '2026-12-31 01:02:03');
  const localMs = new Date(2026, 11, 31, 1, 2, 3).getTime();
  assert.equal(formatTimestamp(localMs, 'local'), '2026-12-31 01:02:03');
  assert.equal(weekdayOf(new Date(2026, 11, 31, 12).getTime()), '星期四');
  assert.equal(weekdayOf(new Date(2024, 1, 29, 12).getTime()), '星期四');
});

test('UUID：v4 格式、数量与校验', () => {
  const list = generateUuids(50);
  assert.equal(list.length, 50);
  assert.equal(new Set(list).size, 50);
  for (const id of list) {
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  }
  assert.equal(generateUuids(1).length, 1);
  for (const bad of [0, -1, 1001, 1.5, '3', NaN, null]) {
    assert.throws(() => generateUuids(bad), /生成数量需在 1 到 1000 之间/);
  }
});

test('密码：长度、字符类别与随机性', () => {
  for (let i = 0; i < 60; i++) {
    const pwd = generatePassword();
    assert.equal(pwd.length, 16);
    assert.match(pwd, /[A-Z]/);
    assert.match(pwd, /[a-z]/);
    assert.match(pwd, /[0-9]/);
    assert.match(pwd, /[!@#$%^&*()\-_=+\[\]{};:,.?]/);
  }
  const short = generatePassword({ length: 8 });
  assert.equal(short.length, 8);
  const long = generatePassword({ length: 128 });
  assert.equal(long.length, 128);
  assert.equal(generatePassword({ length: 20, upper: false, lower: false, symbols: false }).length, 20);
  assert.match(generatePassword({ length: 20, upper: false, lower: false, symbols: false }), /^\d{20}$/);
  assert.doesNotMatch(generatePassword({ length: 20, digits: false }), /[0-9]/);

  for (let i = 0; i < 30; i++) {
    const clean = generatePassword({ excludeAmbiguous: true, length: 40 });
    assert.doesNotMatch(clean, /[0Oo1lI|]/);
    assert.equal(clean.length, 40);
    assert.match(clean, /[A-Z]/);
    assert.match(clean, /[a-z]/);
    assert.match(clean, /[0-9]/);
  }
});

test('密码：非法选项给出中文错误', () => {
  for (const bad of [7, 129, 16.5, '16', NaN, null]) {
    assert.throws(() => generatePassword({ length: bad }), /密码长度需在 8 到 128 之间/);
  }
  assert.throws(
    () => generatePassword({ upper: false, lower: false, digits: false, symbols: false }),
    /请至少选择一种字符类型/
  );
});
