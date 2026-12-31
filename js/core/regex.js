// Regular expression helpers: match listing and replacement over text.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./text.js') : root.FangcunCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (core) {
  'use strict';
  const { checkText } = core;
  const ALLOWED_FLAGS = 'gimsuy';
  const MAX_MATCHES = 5000;
  const MAX_REGEX_TEXT = 200000;

  function checkPattern(pattern) {
    if (typeof pattern !== 'string' || pattern === '') throw new Error('请输入正则表达式');
  }

  function normalizeFlags(flags) {
    const text = flags === undefined || flags === null ? '' : String(flags);
    const seen = new Set();
    for (const flag of text) {
      if (!ALLOWED_FLAGS.includes(flag)) throw new Error('不支持的正则标志：' + flag);
      if (seen.has(flag)) throw new Error('正则标志不能重复：' + flag);
      seen.add(flag);
    }
    return { flags: text, seen };
  }

  function buildRegExp(pattern, flags, forceGlobal) {
    checkPattern(pattern);
    const { flags: text, seen } = normalizeFlags(flags);
    const finalFlags = forceGlobal && !seen.has('g') ? text + 'g' : text;
    try {
      return new RegExp(pattern, finalFlags);
    } catch (error) {
      throw new Error('正则表达式有误：' + (error && error.message ? error.message : '语法错误'));
    }
  }

  function regexTest(pattern, flags, text) {
    checkText(text, MAX_REGEX_TEXT);
    const regexp = buildRegExp(pattern, flags, true);
    const matches = [];
    let truncated = false;
    for (const match of text.matchAll(regexp)) {
      if (matches.length >= MAX_MATCHES) {
        truncated = true;
        break;
      }
      matches.push({
        index: match.index,
        value: match[0],
        groups: match.slice(1).map((group) => (group === undefined ? null : group)),
        named: match.groups ? Object.assign({}, match.groups) : null
      });
    }
    return { count: matches.length, matches, truncated };
  }

  function regexReplace(pattern, flags, text, replacement = '') {
    checkText(text, MAX_REGEX_TEXT);
    const regexp = buildRegExp(pattern, flags, false);
    const withText = typeof replacement === 'string' ? replacement : '';
    try {
      return text.replace(regexp, withText);
    } catch (error) {
      throw new Error('替换失败：' + (error && error.message ? error.message : '请检查替换内容'));
    }
  }

  return { regexTest, regexReplace };
});
