// Arbitrary base conversion (2–36) using BigInt, so long integers stay exact.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./text.js') : root.FangcunCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (core) {
  'use strict';
  const { checkText } = core;
  const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
  const PREFIXES = { '0x': 16, '0b': 2, '0o': 8 };

  function validateBase(base, label) {
    if (!Number.isInteger(base) || base < 2 || base > 36) {
      throw new Error((label || '进制') + '需为 2 到 36 之间的整数');
    }
    return base;
  }

  function convertBase(value, fromBase, toBase, options = {}) {
    validateBase(fromBase, '原进制');
    validateBase(toBase, '目标进制');
    let raw;
    if (typeof value === 'number') {
      if (!Number.isSafeInteger(value)) throw new Error('请输入有效数字（不支持小数或科学计数法）');
      raw = String(value);
    } else if (typeof value === 'string') {
      checkText(value, 2000);
      raw = value;
    } else {
      throw new Error('请输入要转换的数字');
    }
    raw = raw.trim().toLowerCase();
    if (raw === '') throw new Error('请输入要转换的数字');

    let negative = false;
    if (raw[0] === '-' || raw[0] === '+') {
      negative = raw[0] === '-';
      raw = raw.slice(1).trim();
    }
    for (const prefix of Object.keys(PREFIXES)) {
      if (raw.startsWith(prefix)) {
        if (PREFIXES[prefix] !== fromBase) throw new Error('前缀 ' + prefix + ' 与所选原进制不一致');
        raw = raw.slice(prefix.length);
        break;
      }
    }
    raw = raw.replace(/[\s_]/g, '');
    if (raw === '') throw new Error('请输入要转换的数字');

    const bigBase = BigInt(fromBase);
    let number = 0n;
    for (const ch of raw) {
      const digit = DIGITS.indexOf(ch);
      if (digit < 0 || digit >= fromBase) throw new Error('输入不是有效的 ' + fromBase + ' 进制数');
      number = number * bigBase + BigInt(digit);
    }
    let result = number.toString(toBase);
    if (options && options.uppercase) result = result.toUpperCase();
    if (negative && number !== 0n) result = '-' + result;
    return result;
  }

  function radixTable(value, fromBase, options = {}) {
    const bases = [2, 8, 10, 16, 32, 36];
    const out = {};
    for (const base of bases) out[base] = convertBase(value, fromBase, base, options);
    return out;
  }

  return { convertBase, radixTable };
});
