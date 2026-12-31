// Color parsing / formatting: HEX, RGB(A), HSL(A) + WCAG relative luminance and contrast.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./text.js') : root.FangcunCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (core) {
  'use strict';
  const { checkText } = core;

  function round(value, digits = 0) {
    const factor = 10 ** digits;
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function hslToRgb(h, s, l) {
    const hue = ((h % 360) + 360) % 360;
    const sat = s / 100;
    const light = l / 100;
    const c = (1 - Math.abs(2 * light - 1)) * sat;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = light - c / 2;
    let r = 0;
    let g = 0;
    let b = 0;
    if (hue < 60) { r = c; g = x; }
    else if (hue < 120) { r = x; g = c; }
    else if (hue < 180) { g = c; b = x; }
    else if (hue < 240) { g = x; b = c; }
    else if (hue < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return {
      r: Math.round((r + m) * 255),
      g: Math.round((g + m) * 255),
      b: Math.round((b + m) * 255)
    };
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function relativeLuminance(r, g, b) {
    const channel = (value) => {
      const c = value / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }

  function contrastRatio(a, b) {
    const high = Math.max(a, b);
    const low = Math.min(a, b);
    return (high + 0.05) / (low + 0.05);
  }

  function parseAlpha(text) {
    if (text === undefined || text === null) return 1;
    const value = text.endsWith('%') ? Number(text.slice(0, -1)) / 100 : Number(text);
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error('透明度需在 0 到 1 之间（或 0% 到 100%）');
    return value;
  }

  function parseColor(input) {
    if (typeof input !== 'string') throw new Error('请输入颜色值');
    checkText(input, 200);
    const text = input.trim().toLowerCase();
    if (!text) throw new Error('请输入颜色值');

    if (text[0] === '#') {
      const hex = text.slice(1);
      if (!/^[0-9a-f]+$/.test(hex) || ![3, 4, 6, 8].includes(hex.length)) {
        throw new Error('HEX 颜色格式应为 #rgb、#rgba、#rrggbb 或 #rrggbbaa');
      }
      if (hex.length === 3 || hex.length === 4) {
        return {
          r: parseInt(hex[0] + hex[0], 16),
          g: parseInt(hex[1] + hex[1], 16),
          b: parseInt(hex[2] + hex[2], 16),
          a: hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1
        };
      }
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1
      };
    }

    let match = /^rgba?\(\s*([+-]?\d+(?:\.\d+)?)\s*[, ]\s*([+-]?\d+(?:\.\d+)?)\s*[, ]\s*([+-]?\d+(?:\.\d+)?)\s*(?:[,/]\s*([+-]?\d*\.?\d+%?)\s*)?\)$/.exec(text);
    if (match) {
      const r = Number(match[1]);
      const g = Number(match[2]);
      const b = Number(match[3]);
      if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) throw new Error('RGB 通道需在 0 到 255 之间');
      return { r: Math.round(r), g: Math.round(g), b: Math.round(b), a: parseAlpha(match[4]) };
    }

    match = /^hsla?\(\s*([+-]?\d+(?:\.\d+)?)\s*(?:deg)?\s*[, ]\s*([+-]?\d+(?:\.\d+)?)%\s*[, ]\s*([+-]?\d+(?:\.\d+)?)%\s*(?:[,/]\s*([+-]?\d*\.?\d+%?)\s*)?\)$/.exec(text);
    if (match) {
      const s = Number(match[2]);
      const l = Number(match[3]);
      if (s < 0 || s > 100 || l < 0 || l > 100) throw new Error('HSL 的饱和度和亮度需在 0% 到 100% 之间');
      const rgb = hslToRgb(Number(match[1]), s, l);
      return { r: rgb.r, g: rgb.g, b: rgb.b, a: parseAlpha(match[4]) };
    }

    throw new Error('无法识别的颜色格式，请使用 #hex、rgb()、rgba()、hsl() 或 hsla()');
  }

  function toHexByte(value) {
    return value.toString(16).padStart(2, '0');
  }

  function colorFormats(input) {
    const color = typeof input === 'string' ? parseColor(input) : input;
    const { r, g, b } = color;
    const a = color.a === undefined ? 1 : color.a;
    const hex = '#' + toHexByte(r) + toHexByte(g) + toHexByte(b);
    const hex8 = hex + toHexByte(Math.round(a * 255));
    const hsl = rgbToHsl(r, g, b);
    const luminance = relativeLuminance(r, g, b);
    return {
      hex,
      hex8,
      rgb: 'rgb(' + r + ', ' + g + ', ' + b + ')',
      rgba: 'rgba(' + r + ', ' + g + ', ' + b + ', ' + round(a, 3) + ')',
      hsl: 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)',
      hsla: 'hsla(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%, ' + round(a, 3) + ')',
      luminance: round(luminance, 4),
      whiteContrast: round(contrastRatio(luminance, 1), 2),
      blackContrast: round(contrastRatio(luminance, 0), 2)
    };
  }

  return { parseColor, colorFormats, hslToRgb, rgbToHsl, relativeLuminance, contrastRatio };
});
