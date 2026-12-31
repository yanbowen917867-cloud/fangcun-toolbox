'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { regexTest, regexReplace } = require('../js/core/regex.js');

test('正则测试：全局匹配、位置与自动补 g 标志', () => {
  const result = regexTest('\\d+', 'g', 'a12b345c');
  assert.equal(result.count, 2);
  assert.equal(result.truncated, false);
  assert.deepEqual(result.matches.map((m) => [m.index, m.value]), [[1, '12'], [4, '345']]);
  assert.equal(regexTest('\\d+', '', 'a12b345c').count, 2);
  assert.equal(regexTest('a', '', 'aaa').count, 3);
  assert.equal(regexTest('x', 'g', 'abc').count, 0);
});

test('正则测试：分组、命名分组与忽略大小写', () => {
  const result = regexTest('(\\w+)@(\\w+)\\.com', 'gi', 'A@b.com x@y.com');
  assert.equal(result.count, 2);
  assert.deepEqual(result.matches[0].groups, ['A', 'b']);
  assert.deepEqual(result.matches[1].groups, ['x', 'y']);
  const named = regexTest('(?<year>\\d{4})-(?<month>\\d{2})', 'g', '2026-12 2027-01');
  assert.equal(named.matches[1].named.year, '2027');
  assert.equal(named.matches[0].named.month, '12');
  const optional = regexTest('a(b)?', 'g', 'a ab');
  assert.deepEqual(optional.matches.map((m) => m.groups[0]), [null, 'b']);
});

test('正则测试：零宽匹配、多行与点匹配换行', () => {
  const anchors = regexTest('^', 'gm', 'a\nb');
  assert.deepEqual(anchors.matches.map((m) => [m.index, m.value]), [[0, ''], [2, '']]);
  const lines = regexTest('^\\w+', 'gm', 'one\ntwo');
  assert.deepEqual(lines.matches.map((m) => m.value), ['one', 'two']);
  assert.equal(regexTest('a.b', 's', 'a\nb').count, 1);
  assert.equal(regexTest('a.b', '', 'a\nb').count, 0);
});

test('正则测试：匹配上限截断与非法输入', () => {
  const many = regexTest('a', 'g', 'a'.repeat(5001));
  assert.equal(many.truncated, true);
  assert.equal(many.count, 5000);
  assert.equal(regexTest('a', 'g', 'a'.repeat(5000)).truncated, false);
  assert.throws(() => regexTest('', 'g', 'abc'), /请输入正则表达式/);
  assert.throws(() => regexTest('[', 'g', 'abc'), /正则表达式有误/);
  assert.throws(() => regexTest('a', 'x', 'abc'), /不支持的正则标志/);
  assert.throws(() => regexTest('a', 'gg', 'abc'), /标志不能重复/);
  assert.throws(() => regexTest('a', 'g', 'a'.repeat(200001)), /过长/);
  assert.throws(() => regexTest('a', 'g', 123), /请输入文本/);
});

test('正则替换：全局、首个、分组与命名组', () => {
  assert.equal(regexReplace('\\d+', 'g', 'a12b345', '#'), 'a#b#');
  assert.equal(regexReplace('\\d+', '', 'a12b345', '#'), 'a#b345');
  assert.equal(regexReplace('(\\d+)-(\\d+)', 'g', '10-20 30-40', '$2:$1'), '20:10 40:30');
  assert.equal(regexReplace('(?<name>[A-Z][a-z]+)', 'g', 'Hello World', '[$<name>]'), '[Hello] [World]');
  assert.equal(regexReplace('x', 'g', 'axb', ''), 'ab');
  assert.throws(() => regexReplace('', 'g', 'abc', ''), /请输入正则表达式/);
  assert.throws(() => regexReplace('(', 'g', 'abc', ''), /正则表达式有误/);
  assert.throws(() => regexReplace('a', 'z', 'abc', ''), /不支持的正则标志/);
});
