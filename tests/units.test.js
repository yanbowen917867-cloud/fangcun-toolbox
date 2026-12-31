'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { UNIT_CATEGORIES, convertUnit, convertAll } = require('../js/core/units.js');

const close = (actual, expected, message) => {
  assert.ok(
    Math.abs(actual - expected) < 1e-9 * Math.max(1, Math.abs(expected)),
    (message || '') + ' 期望 ' + expected + ' 实际 ' + actual
  );
};

test('单位换算：长度', () => {
  assert.equal(convertUnit(1, 'length', 'km', 'm'), 1000);
  assert.equal(convertUnit(100, 'length', 'cm', 'm'), 1);
  close(convertUnit(1, 'length', 'inch', 'cm'), 2.54);
  close(convertUnit(1, 'length', 'mile', 'km'), 1.609344);
  assert.equal(convertUnit(1, 'length', 'li', 'm'), 500);
  assert.equal(convertUnit(1000, 'length', 'm', 'km'), 1);
});

test('单位换算：重量、面积、体积、速度、数据、时间', () => {
  assert.equal(convertUnit(1, 'weight', 'kg', 'g'), 1000);
  assert.equal(convertUnit(1, 'weight', 'jin', 'g'), 500);
  assert.equal(convertUnit(1, 'weight', 'liang', 'g'), 50);
  close(convertUnit(1, 'weight', 'lb', 'g'), 453.59237);
  close(convertUnit(1, 'area', 'mu', 'm2'), 2000 / 3);
  assert.equal(convertUnit(1, 'area', 'hectare', 'm2'), 10000);
  assert.equal(convertUnit(1, 'volume', 'l', 'ml'), 1000);
  assert.equal(convertUnit(1, 'volume', 'm3', 'l'), 1000);
  close(convertUnit(36, 'speed', 'kmh', 'ms'), 10);
  close(convertUnit(1, 'speed', 'knot', 'ms'), 1852 / 3600);
  assert.equal(convertUnit(1, 'data', 'GB', 'MB'), 1024);
  assert.equal(convertUnit(1, 'data', 'TB', 'GB'), 1024);
  assert.equal(convertUnit(1, 'time', 'day', 'h'), 24);
  assert.equal(convertUnit(1, 'time', 'week', 'day'), 7);
  assert.equal(convertUnit(1000, 'time', 'ms', 's'), 1);
});

test('单位换算：温度（仿射换算）', () => {
  assert.equal(convertUnit(0, 'temperature', 'c', 'f'), 32);
  assert.equal(convertUnit(100, 'temperature', 'c', 'f'), 212);
  assert.equal(convertUnit(-40, 'temperature', 'c', 'f'), -40);
  assert.equal(convertUnit(0, 'temperature', 'c', 'k'), 273.15);
  assert.equal(convertUnit(32, 'temperature', 'f', 'c'), 0);
  assert.equal(convertUnit(212, 'temperature', 'f', 'c'), 100);
  assert.equal(convertUnit(273.15, 'temperature', 'k', 'c'), 0);
  close(convertUnit(0, 'temperature', 'k', 'f'), -459.67);
});

test('convertAll：返回该类别全部单位的换算值', () => {
  const all = convertAll(1, 'length', 'km');
  const map = Object.fromEntries(all.map((item) => [item.id, item.value]));
  assert.equal(map.m, 1000);
  assert.equal(map.mm, 1000000);
  assert.equal(map.li, 2);
  assert.equal(all.length, UNIT_CATEGORIES.find((item) => item.id === 'length').units.length);
  const temps = convertAll(100, 'temperature', 'c');
  assert.deepEqual(
    temps.map((item) => [item.id, Math.round(item.value * 100) / 100]),
    [['c', 100], ['f', 212], ['k', 373.15]]
  );
});

test('单位换算：非法输入', () => {
  assert.throws(() => convertUnit(NaN, 'length', 'm', 'cm'), /请输入有效的数值/);
  assert.throws(() => convertUnit(Infinity, 'length', 'm', 'cm'), /请输入有效的数值/);
  assert.throws(() => convertUnit('1', 'length', 'm', 'cm'), /请输入有效的数值/);
  assert.throws(() => convertUnit(1, 'nope', 'm', 'cm'), /请选择有效的换算类别/);
  assert.throws(() => convertUnit(1, 'length', 'nope', 'cm'), /请选择有效的单位/);
  assert.throws(() => convertUnit(1, 'length', 'm', 'nope'), /请选择有效的单位/);
  assert.throws(() => convertAll(1, 'nope', 'm'), /请选择有效的换算类别/);
});
