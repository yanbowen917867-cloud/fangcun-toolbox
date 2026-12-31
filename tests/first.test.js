'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { textStats } = require('../js/core/text.js');
const { jsonText, base64Encode, base64Decode } = require('../js/core/codec.js');

test('统计 Unicode 码点、汉字、英文、换行与 UTF-8 字节', () => {
  assert.deepEqual(textStats('方寸 A1\r\n😀'), {
    characters: 8, nonSpace: 5, han: 2, words: 1, digits: 1, lines: 2, bytes: 15
  });
  assert.equal(textStats('').lines, 0);
  assert.equal(textStats('𠀀').han, 1);
  assert.throws(() => textStats('a'.repeat(1000001)), /过长/);
});
test('JSON 美化、压缩、校验并保留原始数字和字符串', () => {
  const input = '{"方 寸":[{},[],{"value":"a \\"b\\\\ \\n"}],"n":9007199254740993,"n":1.0e3}';
  const pretty = jsonText(input);
  assert.match(pretty, /\n  "方 寸": \[\n    \{\},/);
  assert.equal(jsonText(pretty, 'compact'), input);
  assert.equal(jsonText('[true,{}]', 'pretty', '\t'), '[\n\ttrue,\n\t{}\n]');
  assert.match(jsonText('0', 'validate'), /通过/);
  assert.throws(() => jsonText('{"a":1,}'), /格式错误/);
  assert.throws(() => jsonText(''), /请输入/);
  assert.throws(() => jsonText('['.repeat(257) + ']'.repeat(257)), /嵌套/);
});
test('Base64 中文、表情、BOM 和多段往返', () => {
  assert.equal(base64Encode('你好'), '5L2g5aW9');
  assert.equal(base64Decode(' Zm8\n'), 'fo');
  for (const input of ['', '\uFEFF', '方寸 + / 😀\0\n'.repeat(8000)]) {
    assert.equal(base64Decode(base64Encode(input)), input);
  }
  for (const bad of ['?', 'a', 'a===', 'A==A', 'Zm8==']) {
    assert.throws(() => base64Decode(bad), /格式错误/);
  }
  assert.throws(() => base64Decode('/w=='), /UTF-8/);
});
