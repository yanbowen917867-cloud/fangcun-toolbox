'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseColor, colorFormats, rgbToHsl, relativeLuminance, contrastRatio
} = require('../js/core/color.js');

test('颜色解析：HEX 3/4/6/8 位', () => {
  assert.deepEqual(parseColor('#f00'), { r: 255, g: 0, b: 0, a: 1 });
  assert.deepEqual(parseColor('#FF8000'), { r: 255, g: 128, b: 0, a: 1 });
  const shortAlpha = parseColor('#f008');
  assert.ok(Math.abs(shortAlpha.a - 0x88 / 255) < 1e-12);
  const longAlpha = parseColor('#ff800080');
  assert.ok(Math.abs(longAlpha.a - 128 / 255) < 1e-12);
  assert.equal(longAlpha.r, 255);
  assert.equal(longAlpha.g, 128);
});

test('颜色解析：rgb()/rgba() 与 hsl()/hsla()', () => {
  assert.deepEqual(parseColor('rgb(200, 80, 46)'), { r: 200, g: 80, b: 46, a: 1 });
  assert.deepEqual(parseColor('rgba(200, 80, 46, 0.5)'), { r: 200, g: 80, b: 46, a: 0.5 });
  assert.deepEqual(parseColor('rgb(200 80 46 / 50%)'), { r: 200, g: 80, b: 46, a: 0.5 });
  assert.deepEqual(parseColor('hsl(0, 100%, 50%)'), { r: 255, g: 0, b: 0, a: 1 });
  assert.deepEqual(parseColor('hsl(120, 100%, 50%)'), { r: 0, g: 255, b: 0, a: 1 });
  assert.deepEqual(parseColor('hsl(240, 100%, 50%)'), { r: 0, g: 0, b: 255, a: 1 });
  assert.deepEqual(parseColor('hsl(0, 0%, 100%)'), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(parseColor('hsla(0, 100%, 50%, 0.25)'), { r: 255, g: 0, b: 0, a: 0.25 });
  assert.equal(parseColor('hsl(360, 100%, 50%)').r, 255);
});

test('颜色格式化：HEX、RGBA、HSL 与往返一致', () => {
  const info = colorFormats('#c8502e');
  assert.equal(info.hex, '#c8502e');
  assert.equal(info.hex8, '#c8502eff');
  assert.equal(info.rgb, 'rgb(200, 80, 46)');
  assert.equal(info.rgba, 'rgba(200, 80, 46, 1)');
  assert.match(info.hsl, /^hsl\(\d+, \d+%, \d+%\)$/);
  const back = parseColor(info.hsl);
  assert.ok(Math.abs(back.r - 200) <= 1 && Math.abs(back.g - 80) <= 1 && Math.abs(back.b - 46) <= 1);
  const half = colorFormats('rgba(0, 0, 0, 0.5)');
  assert.equal(half.hex, '#000000');
  assert.equal(half.hex8, '#00000080');
  assert.equal(half.rgba, 'rgba(0, 0, 0, 0.5)');
  assert.equal(half.hsla, 'hsla(0, 0%, 0%, 0.5)');
  assert.equal(colorFormats('#fff').hex, '#ffffff');
});

test('色相换算与相对亮度、对比度（WCAG）', () => {
  assert.deepEqual(rgbToHsl(255, 0, 0), { h: 0, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl(0, 255, 0), { h: 120, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl(0, 0, 255), { h: 240, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl(255, 255, 255), { h: 0, s: 0, l: 100 });

  const white = colorFormats('#ffffff');
  const black = colorFormats('#000000');
  assert.equal(white.whiteContrast, 1);
  assert.equal(white.blackContrast, 21);
  assert.equal(black.whiteContrast, 21);
  assert.equal(black.blackContrast, 1);
  assert.equal(relativeLuminance(255, 255, 255), 1);
  assert.equal(relativeLuminance(0, 0, 0), 0);
  assert.equal(contrastRatio(1, 0), 21);
  assert.ok(colorFormats('#c8502e').whiteContrast > 1);
  assert.ok(colorFormats('#c8502e').blackContrast > 1);
});

test('颜色解析：非法输入给出中文错误', () => {
  for (const bad of ['', '   ']) assert.throws(() => parseColor(bad), /请输入颜色值/);
  assert.throws(() => parseColor('#12'), /HEX 颜色格式/);
  assert.throws(() => parseColor('#ggg'), /HEX 颜色格式/);
  assert.throws(() => parseColor('rgb(300, 0, 0)'), /RGB 通道需在 0 到 255 之间/);
  assert.throws(() => parseColor('hsl(0, 120%, 50%)'), /HSL 的饱和度和亮度/);
  assert.throws(() => parseColor('rgba(0, 0, 0, 2)'), /透明度需在 0 到 1 之间/);
  assert.throws(() => parseColor('nope'), /无法识别的颜色格式/);
  assert.throws(() => parseColor(123), /请输入颜色值/);
});
