// Text helpers: line diff, masking, case conversion, RMB uppercase, list cleanup.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./text.js') : root.FangcunCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (core) {
  'use strict';
  const { checkText } = core;

  /* ---------------------------------------------------------------- diff */

  function splitLines(text) {
    if (text === '') return [];
    const lines = text.split(/\r\n|\r|\n/);
    if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    return lines;
  }

  function diffLines(a, b, options = {}) {
    if (typeof a !== 'string' || typeof b !== 'string') throw new Error('请输入要对比的文本');
    checkText(a);
    checkText(b);
    const ignoreWhitespace = !!(options && options.ignoreWhitespace);
    const ignoreCase = !!(options && options.ignoreCase);
    const A = splitLines(a);
    const B = splitLines(b);
    if (A.length > 4000 || B.length > 4000 || A.length * B.length > 4000000) {
      throw new Error('文本行数过多，请拆分后再对比');
    }
    const norm = (line) => {
      let value = ignoreWhitespace ? line.trim() : line;
      if (ignoreCase) value = value.toLowerCase();
      return value;
    };

    let start = 0;
    let endA = A.length;
    let endB = B.length;
    while (start < endA && start < endB && norm(A[start]) === norm(B[start])) start++;
    while (endA > start && endB > start && norm(A[endA - 1]) === norm(B[endB - 1])) {
      endA--;
      endB--;
    }

    const n = endA - start;
    const m = endB - start;
    const cols = m + 1;
    const dp = new Int32Array((n + 1) * cols);
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (norm(A[start + i]) === norm(B[start + j])) {
          dp[i * cols + j] = dp[(i + 1) * cols + j + 1] + 1;
        } else {
          const down = dp[(i + 1) * cols + j];
          const right = dp[i * cols + j + 1];
          dp[i * cols + j] = down >= right ? down : right;
        }
      }
    }

    const ops = [];
    for (let k = 0; k < start; k++) ops.push({ type: 'same', text: A[k] });
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (norm(A[start + i]) === norm(B[start + j])) {
        ops.push({ type: 'same', text: A[start + i] });
        i++;
        j++;
      } else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) {
        ops.push({ type: 'del', text: A[start + i] });
        i++;
      } else {
        ops.push({ type: 'add', text: B[start + j] });
        j++;
      }
    }
    while (i < n) ops.push({ type: 'del', text: A[start + i++] });
    while (j < m) ops.push({ type: 'add', text: B[start + j++] });
    for (let k = endA; k < A.length; k++) ops.push({ type: 'same', text: A[k] });

    let added = 0;
    let removed = 0;
    let unchanged = 0;
    for (const op of ops) {
      if (op.type === 'add') added++;
      else if (op.type === 'del') removed++;
      else unchanged++;
    }
    return { ops, added, removed, unchanged };
  }

  /* -------------------------------------------------------------- masking */

  function maskText(text, options = {}) {
    checkText(text);
    const opt = Object.assign({ phone: true, idCard: true, email: true, bankCard: true }, options || {});
    let out = text;

    if (opt.idCard) {
      // 18-digit ID: keep first 6 and last 4.
      out = out.replace(/(?<!\d)(\d{6})(\d{8})(\d{3}[\dXx])(?!\d)/g, (match, head, middle, tail) => {
        return head + '*'.repeat(middle.length) + tail;
      });
      // 15-digit legacy ID: keep first 6 and last 4.
      out = out.replace(/(?<!\d)(\d{6})(\d{5})(\d{4})(?!\d)/g, (match, head, middle, tail) => {
        return head + '*'.repeat(middle.length) + tail;
      });
    }
    if (opt.phone) {
      out = out.replace(/(?<!\d)(1[3-9]\d)(\d{4})(\d{4})(?!\d)/g, (match, head, middle, tail) => {
        return head + '****' + tail;
      });
    }
    if (opt.email) {
      out = out.replace(/([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g, (match, first, rest, domain) => {
        return first + '***@' + domain;
      });
    }
    if (opt.bankCard) {
      // 末尾不能紧跟数字或身份证校验位 X，避免把 17 位数字 + X 的身份证截成银行卡。
      out = out.replace(/(?<!\d)(\d{4})(\d{8,11})(\d{4})(?![\dXx])/g, (match, head, middle, tail) => {
        return head + '*'.repeat(middle.length) + tail;
      });
    }
    return out;
  }

  /* ----------------------------------------------------------- case styles */

  const HAN = /^\p{Script=Han}+$/u;

  function tokenizeWords(text) {
    const spaced = text
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
    const tokens = spaced.match(/[\p{Script=Han}]+|(?:(?!\p{Script=Han})[\p{L}\p{N}])+/gu);
    return tokens || [];
  }

  function capitalize(word) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }

  function convertCase(text, mode) {
    checkText(text);
    switch (mode) {
      case 'upper':
        return text.toUpperCase();
      case 'lower':
        return text.toLowerCase();
      case 'title':
        return text.replace(/[A-Za-z]+/g, (word) => capitalize(word));
      case 'sentence': {
        let out = '';
        let capNext = true;
        for (const ch of text.toLowerCase()) {
          if (capNext && /[a-z]/.test(ch)) {
            out += ch.toUpperCase();
            capNext = false;
          } else {
            out += ch;
            if (/[.!?。！？]/.test(ch)) capNext = true;
          }
        }
        return out;
      }
      case 'camel':
      case 'pascal':
      case 'snake':
      case 'kebab':
      case 'constant': {
        const tokens = [];
        for (const token of tokenizeWords(text)) tokens.push(token);
        if (mode === 'camel') {
          return tokens.map((token, index) => {
            if (HAN.test(token)) return token;
            return index === 0 ? token.toLowerCase() : capitalize(token);
          }).join('');
        }
        if (mode === 'pascal') {
          return tokens.map((token) => (HAN.test(token) ? token : capitalize(token))).join('');
        }
        if (mode === 'snake') {
          return tokens.map((token) => (HAN.test(token) ? token : token.toLowerCase())).join('_');
        }
        if (mode === 'kebab') {
          return tokens.map((token) => (HAN.test(token) ? token : token.toLowerCase())).join('-');
        }
        return tokens.map((token) => (HAN.test(token) ? token : token.toUpperCase())).join('_');
      }
      default:
        throw new Error('请选择转换方式');
    }
  }

  /* ---------------------------------------------------------- RMB amount */

  const RMB_DIGITS = '零壹贰叁肆伍陆柒捌玖';
  const RMB_UNITS = ['', '拾', '佰', '仟'];
  const RMB_SECTIONS = ['', '万', '亿', '万亿'];

  function sectionToUpper(section) {
    const padded = String(section).padStart(4, '0');
    let out = '';
    let zeroPending = false;
    for (let i = 0; i < 4; i++) {
      const digit = Number(padded[i]);
      if (digit === 0) {
        if (out) zeroPending = true;
      } else {
        if (zeroPending) {
          out += '零';
          zeroPending = false;
        }
        out += RMB_DIGITS[digit] + RMB_UNITS[3 - i];
      }
    }
    return out;
  }

  function integerToUpper(value) {
    if (value === 0) return '零';
    const groups = [];
    let rest = value;
    while (rest > 0) {
      groups.push(rest % 10000);
      rest = Math.floor(rest / 10000);
    }
    let out = '';
    let needZero = false;
    for (let g = groups.length - 1; g >= 0; g--) {
      const group = groups[g];
      if (group === 0) {
        if (out) needZero = true;
        continue;
      }
      if (out && (needZero || group < 1000)) out += '零';
      out += sectionToUpper(group) + RMB_SECTIONS[g];
      needZero = false;
    }
    return out;
  }

  function rmbUpper(amount) {
    let raw;
    if (typeof amount === 'number') {
      if (!Number.isFinite(amount)) throw new Error('请输入有效的金额');
      raw = String(amount);
    } else if (typeof amount === 'string') {
      raw = amount.trim();
    } else {
      throw new Error('请输入有效的金额');
    }
    if (!raw) throw new Error('请输入金额');
    raw = raw.replace(/^(?:人民币|RMB|CNY|¥|￥)\s*/i, '').replace(/,/g, '').trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(raw)) throw new Error('请输入有效的金额（例如 1234.56）');
    let negative = false;
    if (raw[0] === '-') {
      negative = true;
      raw = raw.slice(1);
    }
    const [intPart, fracPart = ''] = raw.split('.');
    if (fracPart.length > 2) throw new Error('金额最多保留两位小数');
    if (intPart.length > 12) throw new Error('金额超出支持范围');
    const yuan = Number(intPart);
    if (!Number.isSafeInteger(yuan) || yuan > 999999999999) throw new Error('金额超出支持范围');
    const cents = yuan * 100 + Number(fracPart.padEnd(2, '0'));
    if (cents === 0) return '零元整';

    const jiao = Math.floor(cents / 10) % 10;
    const fen = cents % 10;
    const yuanPart = Math.floor(cents / 100);
    let out = '';
    if (yuanPart > 0) out += integerToUpper(yuanPart) + '元';
    if (jiao === 0 && fen === 0) {
      out += '整';
    } else if (jiao > 0) {
      out += RMB_DIGITS[jiao] + '角';
      if (fen > 0) out += RMB_DIGITS[fen] + '分';
      else if (yuanPart > 0) out += '整';
    } else {
      if (yuanPart > 0) out += '零';
      out += RMB_DIGITS[fen] + '分';
    }
    return (negative ? '负' : '') + out;
  }

  /* ----------------------------------------------------------- list clean */

  function listClean(text, options = {}) {
    checkText(text);
    const opts = options || {};
    const dedupe = opts.dedupe !== false;
    const sort = opts.sort === 'asc' || opts.sort === 'desc' ? opts.sort : 'none';
    const ignoreCase = !!opts.ignoreCase;
    const trim = opts.trim !== false;
    const removeEmpty = opts.removeEmpty !== false;

    const raw = text === '' ? [] : text.split(/\r\n|\r|\n/);
    const before = raw.length;
    let lines = raw.map((line) => (trim ? line.trim() : line));
    if (removeEmpty) lines = lines.filter((line) => line.trim() !== '');
    if (dedupe) {
      const seen = new Set();
      lines = lines.filter((line) => {
        const key = ignoreCase ? line.toLowerCase() : line;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    if (sort !== 'none') {
      const collatorOptions = { numeric: true };
      if (ignoreCase) collatorOptions.sensitivity = 'accent';
      lines.sort((a, b) => a.localeCompare(b, 'zh-CN', collatorOptions));
      if (sort === 'desc') lines.reverse();
    }
    return { text: lines.join('\n'), before, after: lines.length };
  }

  return { diffLines, maskText, convertCase, rmbUpper, listClean };
});
