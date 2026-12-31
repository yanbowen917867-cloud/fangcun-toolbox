// JWT (JWS compact) decoder. Decodes only — never verifies signatures.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./text.js') : root.FangcunCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (core) {
  'use strict';
  const { checkText } = core;

  function base64UrlDecode(segment, label) {
    if (typeof segment !== 'string' || !/^[A-Za-z0-9_-]*$/.test(segment)) {
      throw new Error(label + ' 不是有效的 Base64URL 编码');
    }
    let base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) base64 += '=';
    let binary;
    try {
      binary = atob(base64);
    } catch (error) {
      throw new Error(label + ' 不是有效的 Base64URL 编码');
    }
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (error) {
      throw new Error(label + ' 不是有效的 UTF-8 文本');
    }
  }

  function decodeJwt(token, now = Date.now()) {
    if (typeof token !== 'string') throw new Error('请输入 JWT 令牌');
    checkText(token, 100000);
    const text = token.trim();
    if (!text) throw new Error('请输入 JWT 令牌');
    const parts = text.split('.');
    if (parts.length === 5) throw new Error('这是加密的 JWE 令牌（5 段），暂不支持；仅支持 JWS 签名令牌');
    if (parts.length !== 3) throw new Error('JWT 格式有误：应为 header.payload.signature 三段');
    const [headerSegment, payloadSegment, signature] = parts;
    if (!headerSegment || !payloadSegment) throw new Error('JWT 格式有误：Header 或 Payload 为空');
    if (!/^[A-Za-z0-9_-]*$/.test(signature)) throw new Error('签名段不是有效的 Base64URL 编码');

    const headerText = base64UrlDecode(headerSegment, 'Header');
    const payloadText = base64UrlDecode(payloadSegment, 'Payload');
    let header;
    let payload;
    try {
      header = JSON.parse(headerText);
    } catch (error) {
      throw new Error('Header 不是有效的 JSON');
    }
    try {
      payload = JSON.parse(payloadText);
    } catch (error) {
      throw new Error('Payload 不是有效的 JSON');
    }

    const current = typeof now === 'number' ? now : now instanceof Date ? now.getTime() : Date.now();
    const claims = payload && typeof payload === 'object' ? payload : {};
    const expiresAt = typeof claims.exp === 'number' ? claims.exp : null;
    const issuedAt = typeof claims.iat === 'number' ? claims.iat : null;
    const notBefore = typeof claims.nbf === 'number' ? claims.nbf : null;

    return {
      header,
      payload,
      signature,
      headerText,
      payloadText,
      algorithm: header && typeof header === 'object' && header.alg ? header.alg : null,
      type: header && typeof header === 'object' && header.typ ? header.typ : null,
      expiresAt,
      issuedAt,
      notBefore,
      expired: expiresAt !== null && expiresAt * 1000 <= current,
      notYetValid: notBefore !== null && notBefore * 1000 > current,
      now: current
    };
  }

  return { decodeJwt };
});
