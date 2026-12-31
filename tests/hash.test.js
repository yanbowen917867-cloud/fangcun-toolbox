'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { md5, sha256 } = require('../js/core/hash.js');

const oracle = (algorithm, text) => createHash(algorithm).update(text, 'utf8').digest('hex');

test('MD5：经典向量', () => {
  assert.equal(md5(''), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(md5('abc'), '900150983cd24fb0d6963f7d28e17f72');
  assert.equal(md5('message digest'), 'f96b697d7cb7938d525a2f31aaf161d0');
  assert.equal(md5('12345678901234567890123456789012345678901234567890123456789012345678901234567890'), '57edf4a22be3c955ac49da2e2107b67a');
});

test('SHA-256：经典向量', () => {
  assert.equal(sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'), '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
});

test('MD5 / SHA-256：与 Node 内置实现对拍（空串、中文、emoji、跨块、长文本）', () => {
  const inputs = [
    '', 'a', 'abc', '你好', '方寸工具箱 Fangcun Toolbox', '😀🎉 表情', '\uFEFF', 'a\u0000b',
    'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(63), 'a'.repeat(64), 'a'.repeat(65), 'a'.repeat(119), 'a'.repeat(120),
    '方寸'.repeat(1000), 'x'.repeat(100000), '😀'.repeat(500)
  ];
  for (const input of inputs) {
    assert.equal(md5(input), oracle('md5', input), 'md5: ' + JSON.stringify(input.slice(0, 20)));
    assert.equal(sha256(input), oracle('sha256', input), 'sha256: ' + JSON.stringify(input.slice(0, 20)));
  }
});

test('哈希：输入校验', () => {
  assert.throws(() => md5(null), /请输入文本/);
  assert.throws(() => sha256(123), /请输入文本/);
  assert.throws(() => md5('a'.repeat(1000001)), /过长/);
  assert.throws(() => sha256('a'.repeat(1000001)), /过长/);
});
