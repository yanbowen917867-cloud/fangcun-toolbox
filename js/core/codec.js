(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./text.js') : root.FangcunCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (core) {
  'use strict';
  const { checkText } = core;

  // Validate with the native parser, then lay out the original tokens. This
  // preserves long integer IDs, duplicate keys, escapes and exponent notation.
  function jsonText(source, mode = 'pretty', indent = 2) {
    checkText(source);
    if (!source.trim()) throw new Error('请输入 JSON 内容');
    try {
      JSON.parse(source);
    } catch (error) {
      const match = /position (\d+)/.exec(error.message);
      let where = '';
      if (match) {
        const prefix = source.slice(0, Number(match[1])).split(/\r\n?|\n/);
        where = '，第 ' + prefix.length + ' 行第 ' + (prefix.at(-1).length + 1) + ' 列附近';
      }
      throw new Error('JSON 格式错误' + where + '。请检查双引号、逗号和括号');
    }
    if (mode === 'validate') return '校验通过，JSON 格式正确';
    const pretty = mode === 'pretty';
    if (!pretty && mode !== 'compact') throw new Error('请选择 JSON 操作');
    if (![2, 4, '\t'].includes(indent)) throw new Error('请选择有效的缩进');
    const pad = indent === '\t' ? '\t' : ' '.repeat(indent);
    let depth = 0, out = '', quoted = false, escaped = false, previous = '';
    function newline() {
      if (pretty) out += '\n' + pad.repeat(depth);
    }
    for (const c of source) {
      if (quoted) {
        out += c;
        if (!escaped && c === '"') quoted = false;
        escaped = !escaped && c === '\\';
        previous = c;
        continue;
      }
      if (/\s/.test(c)) continue;
      const opening = previous === '{' || previous === '[';
      if (opening && c !== ']' && c !== '}') newline();
      if (c === '"') {
        out += c;
        quoted = true;
      } else if (c === '{' || c === '[') {
        if (++depth > 256) throw new Error('JSON 嵌套过深，请控制在 256 层以内');
        out += c;
      } else if (c === '}' || c === ']') {
        depth--;
        if (!opening) newline();
        out += c;
      } else if (c === ',') {
        out += c;
        newline();
      } else {
        out += c === ':' && pretty ? ': ' : c;
      }
      previous = c;
      if (out.length > 3000000) throw new Error('格式化后的内容过长，请分段处理或使用压缩模式');
    }
    return out;
  }

  function base64Encode(text) {
    checkText(text);
    const bytes = new TextEncoder().encode(text);
    const parts = [];
    for (let i = 0; i < bytes.length; i += 8192) {
      parts.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
    }
    return btoa(parts.join(''));
  }

  function base64Decode(text) {
    const clean = checkText(text, 4000000).replace(/[\r\n\t ]/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1 ||
        (clean.includes('=') && clean.length % 4 !== 0)) {
      throw new Error('Base64 格式错误，请检查字符和末尾的等号');
    }
    let binary;
    try {
      binary = atob(clean);
    } catch {
      throw new Error('Base64 格式错误，请检查输入');
    }
    try {
      const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
      return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
      throw new Error('解码结果不是有效的 UTF-8 文本');
    }
  }

  return { jsonText, base64Encode, base64Decode };
});
