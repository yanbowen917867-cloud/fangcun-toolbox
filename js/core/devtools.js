// Developer helpers: URL codec, timestamp conversion, UUID, password generator.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./text.js') : root.FangcunCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (core) {
  'use strict';
  const { checkText } = core;

  /* ------------------------------------------------------------------ URL */

  function urlEncode(text, mode = 'component') {
    checkText(text);
    try {
      if (mode === 'component') return encodeURIComponent(text);
      if (mode === 'full') return encodeURI(text);
    } catch (error) {
      throw new Error('内容包含无法编码的字符');
    }
    throw new Error('请选择编码方式');
  }

  function urlDecode(text, mode = 'component', plusAsSpace = false) {
    checkText(text);
    if (mode !== 'component' && mode !== 'full') throw new Error('请选择编码方式');
    const source = plusAsSpace && mode === 'component' ? text.replace(/\+/g, ' ') : text;
    try {
      return mode === 'component' ? decodeURIComponent(source) : decodeURI(source);
    } catch (error) {
      throw new Error('编码格式有误，无法解码');
    }
  }

  /* ------------------------------------------------------------ timestamps */

  function pad(value, length = 2) {
    return String(value).padStart(length, '0');
  }

  function validMs(ms) {
    if (typeof ms !== 'number' || !Number.isFinite(ms)) throw new Error('时间戳无效');
    if (Number.isNaN(new Date(ms).getTime())) throw new Error('时间戳超出支持范围');
    return ms;
  }

  function formatTimestamp(ms, zone = 'local') {
    validMs(ms);
    if (zone !== 'local' && zone !== 'utc') throw new Error('请选择时区');
    const date = new Date(ms);
    const get = (name) => (zone === 'utc' ? date['getUTC' + name]() : date['get' + name]());
    return (
      pad(get('FullYear'), 4) + '-' + pad(get('Month') + 1) + '-' + pad(get('Date')) +
      ' ' + pad(get('Hours')) + ':' + pad(get('Minutes')) + ':' + pad(get('Seconds'))
    );
  }

  function weekdayOf(ms) {
    validMs(ms);
    return '星期' + '日一二三四五六'[new Date(ms).getDay()];
  }

  function makeLocalDate(year, month, day, hour, minute, second) {
    const date = new Date(2000, 0, 1, 0, 0, 0, 0);
    date.setFullYear(year, month - 1, day);
    date.setHours(hour, minute, second, 0);
    return date;
  }

  function parseDateText(text) {
    const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const hour = match[4] === undefined ? 0 : Number(match[4]);
      const minute = match[5] === undefined ? 0 : Number(match[5]);
      const second = match[6] === undefined ? 0 : Number(match[6]);
      if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;
      if (year < 1) return null;
      const date = makeLocalDate(year, month, day, hour, minute, second);
      if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
      return date.getTime();
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(text)) {
      const ms = Date.parse(text);
      if (!Number.isNaN(ms)) return ms;
    }
    return null;
  }

  function convertTimestamp(input) {
    if (input === null || input === undefined) throw new Error('请输入时间戳或日期时间');
    if (typeof input !== 'string' && typeof input !== 'number') throw new Error('请输入时间戳或日期时间');
    if (typeof input === 'number' && !Number.isFinite(input)) throw new Error('请输入有效的时间戳');
    const raw = String(input).trim();
    if (raw === '') throw new Error('请输入时间戳或日期时间');

    let source;
    let millis;
    if (/^\d+$/.test(raw)) {
      if (raw.length <= 10) {
        source = 'seconds';
        millis = Number(raw) * 1000;
      } else if (raw.length <= 13) {
        source = 'milliseconds';
        millis = Number(raw);
      } else {
        throw new Error('时间戳位数不正确');
      }
    } else {
      const parsed = parseDateText(raw);
      if (parsed === null) {
        throw new Error('无法识别的时间格式，请输入时间戳或 2026-12-31 09:30:00 这样的日期');
      }
      source = 'date';
      millis = parsed;
    }
    millis = Math.trunc(millis);
    if (!Number.isFinite(millis)) throw new Error('时间戳超出支持范围');
    const date = new Date(millis);
    if (Number.isNaN(date.getTime())) throw new Error('时间戳超出支持范围');
    return {
      seconds: Math.floor(millis / 1000),
      millis,
      local: formatTimestamp(millis, 'local'),
      utc: formatTimestamp(millis, 'utc'),
      iso: date.toISOString(),
      weekday: weekdayOf(millis),
      source
    };
  }

  /* ----------------------------------------------------------- random bits */

  function randomBytes(length) {
    const webCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(length);
      webCrypto.getRandomValues(bytes);
      return bytes;
    }
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return bytes;
  }

  function secureIndex(max) {
    const webCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
      const limit = Math.floor(0x100000000 / max) * max;
      const buffer = new Uint32Array(1);
      do {
        webCrypto.getRandomValues(buffer);
      } while (buffer[0] >= limit);
      return buffer[0] % max;
    }
    return Math.floor(Math.random() * max);
  }

  /* ---------------------------------------------------------------- UUID v4 */

  function uuidV4() {
    const webCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (webCrypto && typeof webCrypto.randomUUID === 'function') return webCrypto.randomUUID();
    const bytes = randomBytes(16);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' +
      hex.slice(16, 20) + '-' + hex.slice(20);
  }

  function generateUuids(count) {
    if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error('生成数量需在 1 到 1000 之间');
    const out = [];
    for (let i = 0; i < count; i++) out.push(uuidV4());
    return out;
  }

  /* ------------------------------------------------------------ passwords */

  const PASSWORD_SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{};:,.?'
  };
  const AMBIGUOUS = '0Oo1lI|';

  function withoutAmbiguous(chars) {
    return Array.from(chars).filter((ch) => !AMBIGUOUS.includes(ch));
  }

  function generatePassword(options = {}) {
    const opts = Object.assign(
      { length: 16, upper: true, lower: true, digits: true, symbols: true, excludeAmbiguous: false },
      options || {}
    );
    if (!Number.isInteger(opts.length) || opts.length < 8 || opts.length > 128) {
      throw new Error('密码长度需在 8 到 128 之间');
    }
    const pools = [];
    for (const key of ['upper', 'lower', 'digits', 'symbols']) {
      if (!opts[key]) continue;
      const chars = Array.from(PASSWORD_SETS[key]);
      pools.push(opts.excludeAmbiguous ? withoutAmbiguous(chars) : chars);
    }
    if (pools.length === 0) throw new Error('请至少选择一种字符类型');
    const all = pools.flat();
    const chars = [];
    for (const pool of pools) chars.push(pool[secureIndex(pool.length)]);
    while (chars.length < opts.length) chars.push(all[secureIndex(all.length)]);
    for (let i = chars.length - 1; i > 0; i--) {
      const j = secureIndex(i + 1);
      const tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }
    return chars.join('');
  }

  return {
    urlEncode,
    urlDecode,
    convertTimestamp,
    formatTimestamp,
    weekdayOf,
    generateUuids,
    generatePassword
  };
});
