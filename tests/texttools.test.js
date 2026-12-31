'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { diffLines, maskText, convertCase, rmbUpper, listClean } = require('../js/core/texttools.js');

test('diffLines：相同、新增、删除、替换与行尾换行', () => {
  assert.deepEqual(diffLines('a\nb\nc', 'a\nx\nc'), {
    ops: [
      { type: 'same', text: 'a' },
      { type: 'del', text: 'b' },
      { type: 'add', text: 'x' },
      { type: 'same', text: 'c' }
    ],
    added: 1, removed: 1, unchanged: 2
  });
  assert.deepEqual(diffLines('a\nb\n', 'a\nb'), {
    ops: [{ type: 'same', text: 'a' }, { type: 'same', text: 'b' }],
    added: 0, removed: 0, unchanged: 2
  });
  assert.deepEqual(diffLines('', ''), { ops: [], added: 0, removed: 0, unchanged: 0 });
  assert.equal(diffLines('a\r\nb\r\nc', 'a\nb\nc').unchanged, 3);
  const added = diffLines('a\nc', 'a\nb\nc');
  assert.deepEqual(added.ops.map((op) => op.type), ['same', 'add', 'same']);
  assert.equal(added.added, 1);
  const removed = diffLines('a\nb\nc', 'a\nc');
  assert.deepEqual(removed.ops.map((op) => op.type), ['same', 'del', 'same']);
  assert.equal(removed.removed, 1);
});

test('diffLines：忽略首尾空白与大小写', () => {
  const ws = { ignoreWhitespace: true };
  assert.equal(diffLines('a  \n b', 'a\nb ', ws).unchanged, 2);
  assert.ok(diffLines('a  \n b', 'a\nb ').removed > 0);
  const ci = { ignoreCase: true };
  assert.equal(diffLines('Hello\nWORLD', 'hello\nworld', ci).unchanged, 2);
  assert.deepEqual(diffLines('Hello', 'hello').ops.map((op) => op.type), ['del', 'add']);
});

test('diffLines：超限与非法输入给出中文错误', () => {
  assert.throws(() => diffLines('x\n'.repeat(4001), 'y'), /行数过多/);
  assert.throws(() => diffLines('x\n'.repeat(2001), 'y\n'.repeat(2001)), /行数过多/);
  assert.throws(() => diffLines(null, 'a'), /请输入要对比的文本/);
  assert.equal(diffLines('x\n'.repeat(2001), 'y').ops.length, 2002);
  assert.equal(diffLines('x\n'.repeat(1999), 'y').ops.length, 2000);
});

test('maskText：手机号、身份证、邮箱、银行卡', () => {
  assert.equal(maskText('手机 13812345678'), '手机 138****5678');
  assert.equal(maskText('11010519491231002X'), '110105********002X');
  assert.equal(maskText('11010519491231002x'), '110105********002x');
  assert.equal(maskText('130503670401001'), '130503*****1001');
  assert.equal(maskText('zhangsan@example.com'), 'z***@example.com');
  assert.equal(maskText('a.b@x.cn'), 'a***@x.cn');
  assert.equal(maskText('6222021234567890'), '6222********7890');
  assert.equal(maskText('6222021234567890123'), '6222***********0123');
});

test('maskText：混合文本里互不误伤，且不误伤普通数字', () => {
  const input = '身份证11010519491231002X电话13812345678邮箱zhangsan@example.com卡6222021234567890';
  assert.equal(
    maskText(input),
    '身份证110105********002X电话138****5678邮箱z***@example.com卡6222********7890'
  );
  assert.equal(maskText('编号 12345，订单 123456，金额 88.5'), '编号 12345，订单 123456，金额 88.5');
  assert.equal(maskText('138123456789'), '138123456789');
});

test('maskText：可单独关闭某类脱敏', () => {
  assert.equal(maskText('13812345678', { phone: false }), '13812345678');
  assert.equal(maskText('11010519491231002X', { idCard: false }), '11010519491231002X');
  assert.equal(maskText('a@b.com', { email: false }), 'a@b.com');
  assert.equal(maskText('6222021234567890', { bankCard: false }), '6222021234567890');
  assert.throws(() => maskText(123), /请输入文本/);
});

test('convertCase：大小写、标题与句首', () => {
  assert.equal(convertCase('Hello 世界', 'upper'), 'HELLO 世界');
  assert.equal(convertCase('Hello 世界', 'lower'), 'hello 世界');
  assert.equal(convertCase('hELLO wORLD 方寸', 'title'), 'Hello World 方寸');
  assert.equal(convertCase('hello. wORLD! foo', 'sentence'), 'Hello. World! Foo');
  assert.equal(convertCase('你好。abc def', 'sentence'), '你好。Abc def');
  assert.throws(() => convertCase('abc', 'nope'), /请选择转换方式/);
});

test('convertCase：驼峰、下划线、短横线与常量', () => {
  const input = 'hello world-foo_barBaz';
  assert.equal(convertCase(input, 'camel'), 'helloWorldFooBarBaz');
  assert.equal(convertCase(input, 'pascal'), 'HelloWorldFooBarBaz');
  assert.equal(convertCase(input, 'snake'), 'hello_world_foo_bar_baz');
  assert.equal(convertCase(input, 'kebab'), 'hello-world-foo-bar-baz');
  assert.equal(convertCase(input, 'constant'), 'HELLO_WORLD_FOO_BAR_BAZ');
  assert.equal(convertCase('HTTPResponse code', 'camel'), 'httpResponseCode');
  assert.equal(convertCase('HTTPResponse code', 'snake'), 'http_response_code');
  assert.equal(convertCase('foo2Bar', 'kebab'), 'foo2-bar');
  assert.equal(convertCase('  hello---world__again  ', 'snake'), 'hello_world_again');
});

test('convertCase：保留中文片段不丢字', () => {
  assert.equal(convertCase('我的 项目 name', 'camel'), '我的项目Name');
  assert.equal(convertCase('我的 项目 name', 'pascal'), '我的项目Name');
  assert.equal(convertCase('我的 项目 name', 'snake'), '我的_项目_name');
  assert.equal(convertCase('中文ABC测试', 'snake'), '中文_abc_测试');
  assert.equal(convertCase('方寸Toolbox', 'camel'), '方寸Toolbox');
});

test('rmbUpper：标准样例', () => {
  const cases = [
    [0, '零元整'],
    [0.05, '伍分'],
    [0.5, '伍角'],
    [0.01, '壹分'],
    [1.01, '壹元零壹分'],
    [1.1, '壹元壹角整'],
    [10, '壹拾元整'],
    [10.01, '壹拾元零壹分'],
    [1001.01, '壹仟零壹元零壹分'],
    [1234.56, '壹仟贰佰叁拾肆元伍角陆分'],
    [100000000, '壹亿元整'],
    [100010000, '壹亿零壹万元整'],
    [100000001, '壹亿零壹元整'],
    [100100000, '壹亿零壹拾万元整'],
    [1000000000, '壹拾亿元整'],
    [999999999999.99, '玖仟玖佰玖拾玖亿玖仟玖佰玖拾玖万玖仟玖佰玖拾玖元玖角玖分']
  ];
  for (const [input, expected] of cases) assert.equal(rmbUpper(input), expected, String(input));
});

test('rmbUpper：字符串格式、前缀、千分位与负数', () => {
  assert.equal(rmbUpper('¥1,234.56'), '壹仟贰佰叁拾肆元伍角陆分');
  assert.equal(rmbUpper(' RMB 10 '), '壹拾元整');
  assert.equal(rmbUpper('￥0.50'), '伍角');
  assert.equal(rmbUpper(-1234.56), '负壹仟贰佰叁拾肆元伍角陆分');
  assert.equal(rmbUpper('-0'), '零元整');
  assert.equal(rmbUpper('00012.30'), '壹拾贰元叁角整');
  assert.equal(rmbUpper('100000'), '壹拾万元整');
  assert.equal(rmbUpper('10000000'), '壹仟万元整');
  assert.equal(rmbUpper('101000000'), '壹亿零壹佰万元整');
});

test('rmbUpper：非法输入给出中文错误', () => {
  assert.throws(() => rmbUpper(''), /请输入金额/);
  assert.throws(() => rmbUpper('abc'), /请输入有效的金额/);
  assert.throws(() => rmbUpper('1.234'), /最多保留两位小数/);
  assert.throws(() => rmbUpper('1000000000000'), /超出支持范围/);
  assert.throws(() => rmbUpper('1e3'), /请输入有效的金额/);
  assert.throws(() => rmbUpper(Infinity), /请输入有效的金额/);
  assert.throws(() => rmbUpper(null), /请输入有效的金额/);
  assert.throws(() => rmbUpper('1000000000000.00'), /超出支持范围/);
});

test('listClean：去重保序、去空白与空行', () => {
  assert.deepEqual(listClean('b\na\nb\n\nc\n'), { text: 'b\na\nc', before: 6, after: 3 });
  assert.equal(listClean('').before, 0);
  assert.deepEqual(listClean(''), { text: '', before: 0, after: 0 });
  assert.deepEqual(listClean(' a \n b '), { text: 'a\nb', before: 2, after: 2 });
  assert.deepEqual(listClean(' a \n b ', { trim: false, dedupe: false }), { text: ' a \n b ', before: 2, after: 2 });
  assert.deepEqual(listClean('a\n\nb', { dedupe: false, removeEmpty: false }), { text: 'a\n\nb', before: 3, after: 3 });
  assert.deepEqual(listClean('a\r\nb\r\na'), { text: 'a\nb', before: 3, after: 2 });
});

test('listClean：升降序与忽略大小写', () => {
  assert.equal(listClean('10\n2\n1\n20', { dedupe: false, sort: 'asc' }).text, '1\n2\n10\n20');
  assert.equal(listClean('10\n2\n1\n20', { dedupe: false, sort: 'desc' }).text, '20\n10\n2\n1');
  assert.deepEqual(listClean('A\na\nB', { ignoreCase: true }), { text: 'A\nB', before: 3, after: 2 });
  assert.equal(listClean('b\nA\na', { ignoreCase: true, sort: 'asc' }).text, 'A\nb');
  assert.equal(listClean('b\nA\na', { ignoreCase: true, sort: 'desc' }).text, 'b\nA');
  assert.equal(listClean('a\nc\nb', { sort: 'bogus' }).text, 'a\nc\nb');
});
