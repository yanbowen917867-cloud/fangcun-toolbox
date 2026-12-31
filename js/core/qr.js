// QR matrix builder on top of the vendored MIT qrcode.js (Kazuhiko Arase).
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory(
    isNode ? require('../../vendor/qrcode.js') : root.qrcode,
    isNode ? require('./text.js') : root.FangcunCore
  );
  if (isNode) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (qrcode, core) {
  'use strict';
  const { checkText } = core;
  const LEVELS = ['L', 'M', 'Q', 'H'];

  function qrMatrix(text, level = 'M') {
    checkText(text, 8000);
    if (typeof text !== 'string' || text === '') throw new Error('请输入要生成二维码的内容');
    if (!qrcode) throw new Error('二维码组件未加载');
    const lvl = String(level).toUpperCase();
    if (!LEVELS.includes(lvl)) throw new Error('请选择有效的容错级别');
    if (typeof qrcode.stringToBytesFuncs === 'object' && qrcode.stringToBytesFuncs['UTF-8']) {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    }
    for (let version = 1; version <= 40; version++) {
      try {
        const qr = qrcode(version, lvl);
        qr.addData(text, 'Byte');
        qr.make();
        const size = qr.getModuleCount();
        const modules = [];
        for (let row = 0; row < size; row++) {
          const line = new Array(size);
          for (let col = 0; col < size; col++) line[col] = qr.isDark(row, col);
          modules.push(line);
        }
        return { version, size, level: lvl, modules };
      } catch (error) {
        // Too small for this content: try the next version.
      }
    }
    throw new Error('内容过长，超出二维码容量（请缩短内容或降低容错级别）');
  }

  return { qrMatrix };
});
