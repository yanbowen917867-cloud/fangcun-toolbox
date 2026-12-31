// Core modules work as classic scripts over file:// and as CommonJS in Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore ||= {}, api);
})(globalThis, function () {
  'use strict';

  const MAX_TEXT = 1000000;
  function checkText(text, limit = MAX_TEXT) {
    if (typeof text !== 'string') throw new Error('请输入文本');
    if (text.length > limit) throw new Error('内容过长，请分段处理（最多 ' + limit.toLocaleString('zh-CN') + ' 个字符）');
    return text;
  }

  function textStats(text) {
    checkText(text);
    let characters = 0, nonSpace = 0, han = 0, words = 0, digits = 0, inWord = false;
    for (const char of text) {
      characters++;
      if (!/\s/u.test(char)) nonSpace++;
      if (/\p{Script=Han}/u.test(char)) han++;
      if (/[0-9]/.test(char)) digits++;
      const letter = /[A-Za-z]/.test(char);
      if (letter && !inWord) words++;
      inWord = letter;
    }
    return {
      characters, nonSpace, han, words, digits,
      lines: text ? 1 + (text.match(/\r\n?|\n/g) || []).length : 0,
      bytes: new TextEncoder().encode(text).length
    };
  }

  return { MAX_TEXT, checkText, textStats };
});
