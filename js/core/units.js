// Unit conversion tables and helpers (length, weight, temperature, area, volume, speed, data, time).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function () {
  'use strict';

  const CATEGORIES = [
    {
      id: 'length', label: '长度',
      units: [
        { id: 'mm', label: '毫米', factor: 0.001 },
        { id: 'cm', label: '厘米', factor: 0.01 },
        { id: 'm', label: '米', factor: 1 },
        { id: 'km', label: '千米', factor: 1000 },
        { id: 'inch', label: '英寸', factor: 0.0254 },
        { id: 'foot', label: '英尺', factor: 0.3048 },
        { id: 'yard', label: '码', factor: 0.9144 },
        { id: 'mile', label: '英里', factor: 1609.344 },
        { id: 'li', label: '里', factor: 500 }
      ]
    },
    {
      id: 'weight', label: '重量',
      units: [
        { id: 'mg', label: '毫克', factor: 0.000001 },
        { id: 'g', label: '克', factor: 0.001 },
        { id: 'kg', label: '千克', factor: 1 },
        { id: 't', label: '吨', factor: 1000 },
        { id: 'jin', label: '斤', factor: 0.5 },
        { id: 'liang', label: '两', factor: 0.05 },
        { id: 'lb', label: '磅', factor: 0.45359237 },
        { id: 'oz', label: '盎司', factor: 0.028349523125 }
      ]
    },
    {
      id: 'temperature', label: '温度', special: 'temperature',
      units: [
        { id: 'c', label: '摄氏度（°C）', factor: 1 },
        { id: 'f', label: '华氏度（°F）', factor: 1 },
        { id: 'k', label: '开尔文（K）', factor: 1 }
      ]
    },
    {
      id: 'area', label: '面积',
      units: [
        { id: 'm2', label: '平方米', factor: 1 },
        { id: 'km2', label: '平方千米', factor: 1000000 },
        { id: 'cm2', label: '平方厘米', factor: 0.0001 },
        { id: 'mu', label: '亩', factor: 2000 / 3 },
        { id: 'hectare', label: '公顷', factor: 10000 },
        { id: 'ft2', label: '平方英尺', factor: 0.09290304 }
      ]
    },
    {
      id: 'volume', label: '体积',
      units: [
        { id: 'ml', label: '毫升', factor: 0.001 },
        { id: 'l', label: '升', factor: 1 },
        { id: 'm3', label: '立方米', factor: 1000 },
        { id: 'gal', label: '美制加仑', factor: 3.785411784 }
      ]
    },
    {
      id: 'speed', label: '速度',
      units: [
        { id: 'ms', label: '米/秒', factor: 1 },
        { id: 'kmh', label: '千米/时', factor: 1000 / 3600 },
        { id: 'mph', label: '英里/时', factor: 1609.344 / 3600 },
        { id: 'knot', label: '节', factor: 1852 / 3600 }
      ]
    },
    {
      id: 'data', label: '数据存储（1 KB = 1024 B）',
      units: [
        { id: 'B', label: '字节（B）', factor: 1 },
        { id: 'KB', label: 'KB', factor: 1024 },
        { id: 'MB', label: 'MB', factor: 1048576 },
        { id: 'GB', label: 'GB', factor: 1073741824 },
        { id: 'TB', label: 'TB', factor: 1099511627776 }
      ]
    },
    {
      id: 'time', label: '时间',
      units: [
        { id: 'ms', label: '毫秒', factor: 0.001 },
        { id: 's', label: '秒', factor: 1 },
        { id: 'min', label: '分钟', factor: 60 },
        { id: 'h', label: '小时', factor: 3600 },
        { id: 'day', label: '天', factor: 86400 },
        { id: 'week', label: '周', factor: 604800 }
      ]
    }
  ];

  function findCategory(categoryId) {
    const category = CATEGORIES.find((item) => item.id === categoryId);
    if (!category) throw new Error('请选择有效的换算类别');
    return category;
  }

  function findUnit(category, unitId) {
    const unit = category.units.find((item) => item.id === unitId);
    if (!unit) throw new Error('请选择有效的单位');
    return unit;
  }

  function toCelsius(value, unitId) {
    if (unitId === 'c') return value;
    if (unitId === 'f') return (value - 32) * 5 / 9;
    if (unitId === 'k') return value - 273.15;
    throw new Error('请选择有效的单位');
  }

  function fromCelsius(value, unitId) {
    if (unitId === 'c') return value;
    if (unitId === 'f') return value * 9 / 5 + 32;
    if (unitId === 'k') return value + 273.15;
    throw new Error('请选择有效的单位');
  }

  function convertUnit(value, categoryId, fromId, toId) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('请输入有效的数值');
    const category = findCategory(categoryId);
    const from = findUnit(category, fromId);
    const to = findUnit(category, toId);
    if (category.special === 'temperature') return fromCelsius(toCelsius(value, from.id), to.id);
    return value * from.factor / to.factor;
  }

  function convertAll(value, categoryId, fromId) {
    const category = findCategory(categoryId);
    findUnit(category, fromId);
    return category.units.map((unit) => ({
      id: unit.id,
      label: unit.label,
      value: convertUnit(value, categoryId, fromId, unit.id)
    }));
  }

  return { UNIT_CATEGORIES: CATEGORIES, convertUnit, convertAll };
});
