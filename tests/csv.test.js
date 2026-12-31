'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, csvToJson, csvToMarkdown, detectDelimiter } = require('../js/core/csv.js');

test('CSV 解析：基本行列、CRLF、BOM 与结尾换行', () => {
  assert.deepEqual(parseCsv('a,b\n1,2\n3,4'), { rows: [['a', 'b'], ['1', '2'], ['3', '4']], delimiter: ',' });
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n1,2\r\n').rows, [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a,b,').rows, [['a', 'b', '']]);
  assert.deepEqual(parseCsv('a,b\n').rows, [['a', 'b']]);
  assert.deepEqual(parseCsv('').rows, []);
  assert.deepEqual(parseCsv('a,,b').rows, [['a', '', 'b']]);
});

test('CSV 解析：引号、转义引号、引号内逗号与换行', () => {
  const rows = parseCsv('姓名,备注\n"张,三","说 ""你好"""\n"多行\n内容",x').rows;
  assert.deepEqual(rows, [['姓名', '备注'], ['张,三', '说 "你好"'], ['多行\n内容', 'x']]);
  assert.deepEqual(parseCsv('"a""b",c').rows, [['a"b', 'c']]);
  assert.deepEqual(parseCsv('"",x').rows, [['', 'x']]);
});

test('CSV 分隔符：自动识别逗号、分号、Tab、竖线及手动指定', () => {
  assert.equal(detectDelimiter('a;b;c\n1;2;3'), ';');
  assert.equal(detectDelimiter('a\tb\n1\t2'), '\t');
  assert.equal(detectDelimiter('a|b|c'), '|');
  assert.equal(detectDelimiter('a,b;c'), ',');
  assert.equal(detectDelimiter('"a;b",c'), ',');
  assert.equal(parseCsv('a;b\n1;2').delimiter, ';');
  assert.deepEqual(parseCsv('a,b;c', { delimiter: ';' }).rows, [['a,b', 'c']]);
  assert.throws(() => parseCsv('a,b', { delimiter: ':' }), /请选择有效的分隔符/);
});

test('CSV 解析：未闭合引号与超限', () => {
  assert.throws(() => parseCsv('a,"b'), /存在未闭合的引号/);
  assert.throws(() => parseCsv('x\n'.repeat(50001)), /行数过多/);
  assert.throws(() => parseCsv(123), /请输入文本/);
});

test('CSV 转 JSON：表头、缺列补空、多余列、重复表头', () => {
  const json = csvToJson('name,age,name\n张三,18,x\n李四\n王五,20,extra,more');
  const data = JSON.parse(json.text);
  assert.equal(json.rows, 3);
  assert.equal(json.columns, 4);
  assert.deepEqual(data[0], { name: '张三', age: '18', name_2: 'x', '列4': '' });
  assert.deepEqual(data[1], { name: '李四', age: '', name_2: '', '列4': '' });
  assert.deepEqual(data[2], { name: '王五', age: '20', name_2: 'extra', '列4': 'more' });

  const noHeader = JSON.parse(csvToJson('1,2\n3', { header: false }).text);
  assert.deepEqual(noHeader, [['1', '2'], ['3', '']]);
  const emptyHeader = JSON.parse(csvToJson(',b\n1,2').text);
  assert.deepEqual(emptyHeader[0], { '列1': '1', b: '2' });
  assert.throws(() => csvToJson(''), /请输入 CSV 内容/);
});

test('CSV 转 Markdown：表头、转义、换行与缺列', () => {
  const md = csvToMarkdown('a,b|c,d\n1,"x|y"\n"line1\nline2",z,extra');
  const lines = md.text.split('\n');
  assert.equal(lines[0], '| a | b\\|c | d |');
  assert.equal(lines[1], '| --- | --- | --- |');
  assert.equal(lines[2], '| 1 | x\\|y |  |');
  assert.equal(lines[3], '| line1<br>line2 | z | extra |');
  assert.equal(md.rows, 2);
  assert.equal(md.columns, 3);

  const noHeader = csvToMarkdown('1,2\n3,4', { header: false });
  assert.equal(noHeader.text.split('\n')[0], '| 列1 | 列2 |');
  assert.equal(noHeader.rows, 2);
  assert.throws(() => csvToMarkdown(''), /请输入 CSV 内容/);
});
