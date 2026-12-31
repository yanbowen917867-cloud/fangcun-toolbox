// CSV parsing (RFC 4180 style) and conversion to JSON / Markdown tables.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./text.js') : root.FangcunCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore, api);
})(globalThis, function (core) {
  'use strict';
  const { checkText } = core;
  const DELIMITERS = [',', ';', '\t', '|'];
  const MAX_ROWS = 50000;

  function detectDelimiter(text) {
    const counts = { ',': 0, ';': 0, '\t': 0, '|': 0 };
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') {
        if (quoted && text[i + 1] === '"') i++;
        else quoted = !quoted;
        continue;
      }
      if (quoted) continue;
      if (ch === '\n' || ch === '\r') break;
      if (Object.prototype.hasOwnProperty.call(counts, ch)) counts[ch]++;
    }
    let best = ',';
    let bestCount = 0;
    for (const delimiter of DELIMITERS) {
      if (counts[delimiter] > bestCount) {
        best = delimiter;
        bestCount = counts[delimiter];
      }
    }
    return best;
  }

  function parseCsv(text, options = {}) {
    checkText(text);
    let source = text;
    if (source.charCodeAt(0) === 0xFEFF) source = source.slice(1);
    const requested = options && options.delimiter ? options.delimiter : 'auto';
    const delimiter = requested === 'auto' ? detectDelimiter(source) : requested;
    if (!DELIMITERS.includes(delimiter)) throw new Error('请选择有效的分隔符');

    const rows = [];
    let row = [];
    let field = '';
    let fieldStarted = false;
    let quoted = false;
    let i = 0;

    const pushField = () => {
      row.push(field);
      field = '';
      fieldStarted = false;
    };
    const addRow = () => {
      pushField();
      rows.push(row);
      row = [];
      if (rows.length > MAX_ROWS) throw new Error('CSV 行数过多，请拆分后再处理');
    };

    while (i < source.length) {
      const ch = source[i];
      if (quoted) {
        if (ch === '"') {
          if (source[i + 1] === '"') {
            field += '"';
            i += 2;
            continue;
          }
          quoted = false;
          i++;
          continue;
        }
        field += ch;
        i++;
        continue;
      }
      if (ch === '"' && !fieldStarted && field === '') {
        quoted = true;
        fieldStarted = true;
        i++;
        continue;
      }
      if (ch === delimiter) {
        pushField();
        i++;
        continue;
      }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && source[i + 1] === '\n') i++;
        i++;
        addRow();
        continue;
      }
      field += ch;
      fieldStarted = true;
      i++;
    }
    if (quoted) throw new Error('CSV 格式有误：存在未闭合的引号');
    if (field !== '' || row.length > 0 || fieldStarted) addRow();
    return { rows, delimiter };
  }

  function normalizeHeader(name, index, used) {
    const base = String(name).trim() || '列' + (index + 1);
    let title = base;
    let suffix = 2;
    while (used.has(title)) {
      title = base + '_' + suffix;
      suffix++;
    }
    used.add(title);
    return title;
  }

  function csvToJson(text, options = {}) {
    const { rows } = parseCsv(text, options);
    if (!rows.length) throw new Error('请输入 CSV 内容');
    const hasHeader = options.header !== false;
    let width = 0;
    for (const row of rows) width = Math.max(width, row.length);
    let result;
    if (!hasHeader) {
      result = rows.map((row) => {
        const copy = row.slice();
        while (copy.length < width) copy.push('');
        return copy;
      });
    } else {
      const used = new Set();
      const headers = rows[0].map((name, index) => normalizeHeader(name, index, used));
      while (headers.length < width) headers.push(normalizeHeader('', headers.length, used));
      const dataRows = rows.slice(1);
      result = dataRows.map((row) => {
        const object = {};
        for (let i = 0; i < headers.length; i++) object[headers[i]] = row[i] === undefined ? '' : row[i];
        return object;
      });
    }
    const indent = options.indent === 4 || options.indent === '\t' ? options.indent : 2;
    return {
      text: JSON.stringify(result, null, indent),
      rows: hasHeader ? rows.length - 1 : rows.length,
      columns: width
    };
  }

  function escapeMarkdownCell(value) {
    return String(value)
      .replace(/\\/g, '\\\\')
      .replace(/\|/g, '\\|')
      .replace(/\r\n|\r|\n/g, '<br>')
      .trim();
  }

  function csvToMarkdown(text, options = {}) {
    const { rows } = parseCsv(text, options);
    if (!rows.length) throw new Error('请输入 CSV 内容');
    const hasHeader = options.header !== false;
    let width = 0;
    for (const row of rows) width = Math.max(width, row.length);
    const pad = (row) => {
      const copy = row.slice();
      while (copy.length < width) copy.push('');
      return copy;
    };
    let head;
    let body;
    if (hasHeader) {
      head = pad(rows[0]);
      body = rows.slice(1).map(pad);
    } else {
      head = Array.from({ length: width }, (_, index) => '列' + (index + 1));
      body = rows.map(pad);
    }
    const lines = [
      '| ' + head.map(escapeMarkdownCell).join(' | ') + ' |',
      '| ' + head.map(() => '---').join(' | ') + ' |'
    ];
    for (const row of body) lines.push('| ' + row.map(escapeMarkdownCell).join(' | ') + ' |');
    return { text: lines.join('\n'), rows: body.length, columns: width };
  }

  return { parseCsv, csvToJson, csvToMarkdown, detectDelimiter };
});
