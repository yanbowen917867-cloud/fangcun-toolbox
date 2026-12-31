'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { decodeJwt } = require('../js/core/jwt.js');

const b64url = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value), 'utf8').toString('base64url');
const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

test('JWT：解码经典样例的 Header、Payload 与签名', () => {
  const result = decodeJwt(TOKEN, 1800000000000);
  assert.deepEqual(result.header, { alg: 'HS256', typ: 'JWT' });
  assert.deepEqual(result.payload, { sub: '1234567890', name: 'John Doe', iat: 1516239022 });
  assert.equal(result.algorithm, 'HS256');
  assert.equal(result.type, 'JWT');
  assert.equal(result.signature, 'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c');
  assert.equal(result.issuedAt, 1516239022);
  assert.equal(result.expiresAt, null);
  assert.equal(result.expired, false);
  assert.equal(result.notYetValid, false);
});

test('JWT：中文内容与过期时间判断', () => {
  const header = b64url({ alg: 'none', typ: 'JWT' });
  const payload = b64url({ name: '方寸工具箱', exp: 1700000000, nbf: 1600000000 });
  const token = header + '.' + payload + '.';
  const before = decodeJwt(token, 1650000000 * 1000);
  assert.equal(before.payload.name, '方寸工具箱');
  assert.equal(before.expiresAt, 1700000000);
  assert.equal(before.notBefore, 1600000000);
  assert.equal(before.expired, false);
  assert.equal(before.notYetValid, false);
  assert.equal(decodeJwt(token, 1700000000 * 1000).expired, true);
  assert.equal(decodeJwt(token, 1700000001 * 1000).expired, true);
  assert.equal(decodeJwt(token, 1500000000 * 1000).notYetValid, true);
  assert.equal(before.signature, '');
});

test('JWT：非法令牌给出中文错误', () => {
  assert.throws(() => decodeJwt(''), /请输入 JWT 令牌/);
  assert.throws(() => decodeJwt(null), /请输入 JWT 令牌/);
  assert.throws(() => decodeJwt('a.b'), /应为 header.payload.signature 三段/);
  assert.throws(() => decodeJwt('a.b.c.d.e'), /JWE/);
  assert.throws(() => decodeJwt('.e30.e30'), /Header 或 Payload 为空/);
  assert.throws(() => decodeJwt(b64url('not json') + '.e30.'), /Header 不是有效的 JSON/);
  assert.throws(() => decodeJwt(b64url({ alg: 'HS256' }) + '.' + b64url('not json') + '.sig'), /Payload 不是有效的 JSON/);
  assert.throws(() => decodeJwt(b64url({ alg: 'HS256' }) + '.e30.a!b'), /签名段不是有效的 Base64URL 编码/);
  assert.throws(() => decodeJwt('a!.e30.'), /Header 不是有效的 Base64URL 编码/);
  assert.throws(() => decodeJwt('__8.e30.'), /Header 不是有效的 UTF-8 文本/);
});
