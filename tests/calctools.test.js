'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../js/core/calctools.js');
const { dateDiff, dateAdd, loanCalc, checkIdCard, randomDraw, randomGroup } = core;

const DATE_ERROR = '请输入有效日期（格式 YYYY-MM-DD）';
const RANGE_ERROR = '日期超出支持范围（公元 1–9999 年）';
const round2 = value => Math.round((value + Number.EPSILON) * 100) / 100;
const roundedSum = (rows, key) => round2(rows.reduce((sum, row) => sum + row[key], 0));

function assertThrowsMessage(fn, message) {
  assert.throws(fn, { name: 'Error', message });
}

function assertLoanConsistency(result) {
  assert.equal(result.schedule.length, result.months);
  assert.equal(result.schedule[0].month, 1);
  assert.equal(result.schedule.at(-1).month, result.months);
  assert.equal(result.schedule.at(-1).remaining, 0);
  assert.equal(roundedSum(result.schedule, 'principal'), round2(result.principal));
  assert.equal(result.totalInterest, roundedSum(result.schedule, 'interest'));
  assert.equal(result.totalRepayment, roundedSum(result.schedule, 'payment'));
  assert.ok(Math.abs(result.totalRepayment - result.totalInterest - result.principal) <= 0.01);
  assert.equal(result.firstPayment, result.schedule[0].payment);
  assert.equal(result.lastPayment, result.schedule.at(-1).payment);
  for (const row of result.schedule) {
    for (const key of ['payment', 'principal', 'interest', 'remaining']) {
      assert.ok(Number.isFinite(row[key]));
      assert.ok(row[key] >= 0);
      assert.equal(row[key], round2(row[key]));
    }
  }
}

function idWithChecksum(first17) {
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const sum = [...first17].reduce((total, digit, index) => total + Number(digit) * weights[index], 0);
  return first17 + '10X98765432'[sum % 11];
}

function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test('模块严格导出约定的六个 API', () => {
  assert.deepEqual(Object.keys(core).sort(), [
    'checkIdCard', 'dateAdd', 'dateDiff', 'loanCalc', 'randomDraw', 'randomGroup'
  ]);
});

test('dateDiff 固定指定样例、反向日期和周数', () => {
  assert.deepEqual(dateDiff('2024-01-01', '2024-12-31'), {
    days: 365,
    breakdown: { years: 0, months: 11, days: 30 },
    weeks: 52.1,
    swapped: false
  });
  const expected = {
    days: 30,
    breakdown: { years: 0, months: 1, days: 1 },
    weeks: 4.3,
    swapped: false
  };
  assert.deepEqual(dateDiff('2024-01-31', '2024-03-01'), expected);
  assert.deepEqual(dateDiff('2024-03-01', '2024-01-31'), {
    ...expected, days: -30, swapped: true
  });
});

test('dateDiff 接受不补零格式并处理闰年、跨年和月末', () => {
  assert.equal(dateDiff('2024/2/28', '2024-3-1').days, 2);
  assert.equal(dateDiff('2023-02-28', '2023-03-01').days, 1);
  assert.equal(dateDiff('2023-12-31', '2024-1-1').days, 1);
  assert.deepEqual(dateDiff('2024-02-29', '2025-02-28').breakdown, {
    years: 1, months: 0, days: 0
  });
  assert.deepEqual(dateDiff('2024-01-31', '2024-03-31').breakdown, {
    years: 0, months: 2, days: 0
  });
  assert.deepEqual(dateDiff('2024-01-01', '2024-01-01'), {
    days: 0, breakdown: { years: 0, months: 0, days: 0 }, weeks: 0, swapped: false
  });
  assert.equal(dateDiff('0001-01-01', '9999-12-31').days, 3652058);
});

test('dateDiff 拒绝虚假日期、混合格式和非法类型', () => {
  const invalid = [
    '', '20240101', '2024-02-30', '2023-02-29', '2024-13-01',
    '2024-00-10', '2024-01-00', '2024/02-03', '2024-1-1x',
    '0000-01-01', '10000-01-01', null, undefined, 20240101, {}
  ];
  for (const value of invalid) assertThrowsMessage(() => dateDiff(value, '2024-01-01'), DATE_ERROR);
  assertThrowsMessage(() => dateDiff('2024-01-01', 'not-a-date'), DATE_ERROR);
});

test('dateAdd 按 UTC 日历处理日、周、跨年和中文星期', () => {
  assert.deepEqual(dateAdd('2024-02-28', 1, 'day'), { date: '2024-02-29', weekday: '星期四' });
  assert.deepEqual(dateAdd('2024-02-28', 1, 'week'), { date: '2024-03-06', weekday: '星期三' });
  assert.deepEqual(dateAdd('2024-01-01', -1, 'day'), { date: '2023-12-31', weekday: '星期日' });
  assert.deepEqual(dateAdd('2024-12-31', 1, 'day'), { date: '2025-01-01', weekday: '星期三' });
  assert.deepEqual(dateAdd('2024-01-01', 2, 'week'), { date: '2024-01-15', weekday: '星期一' });
  assert.deepEqual(dateAdd('0001-01-01', 0, 'day'), { date: '0001-01-01', weekday: '星期一' });
});

test('dateAdd 月年加法夹取到目标月最后一天', () => {
  assert.deepEqual(dateAdd('2024/1/31', 1, 'month'), { date: '2024-02-29', weekday: '星期四' });
  assert.deepEqual(dateAdd('2023-01-31', 1, 'month'), { date: '2023-02-28', weekday: '星期二' });
  assert.deepEqual(dateAdd('2024-02-29', 1, 'year'), { date: '2025-02-28', weekday: '星期五' });
  assert.deepEqual(dateAdd('2024-03-31', -1, 'month'), { date: '2024-02-29', weekday: '星期四' });
  assert.deepEqual(dateAdd('2024-02-29', 4, 'year'), { date: '2028-02-29', weekday: '星期二' });
});

test('dateAdd 校验整数、单位和公元 1–9999 年范围', () => {
  for (const amount of [0.5, NaN, Infinity, -Infinity, '1', null, undefined]) {
    assertThrowsMessage(() => dateAdd('2024-01-01', amount, 'day'), '请输入整数');
  }
  for (const unit of ['days', '', null, undefined]) {
    assertThrowsMessage(() => dateAdd('2024-01-01', 1, unit), '请选择有效的日期单位');
  }
  const outOfRange = [
    () => dateAdd('0001-01-01', -1, 'day'),
    () => dateAdd('9999-12-31', 1, 'day'),
    () => dateAdd('0001-01-01', -1, 'year'),
    () => dateAdd('9999-12-31', 1, 'month'),
    () => dateAdd('2024-01-01', Number.MAX_SAFE_INTEGER, 'day'),
    () => dateAdd('2024-01-01', Number.MAX_VALUE, 'year')
  ];
  for (const fn of outOfRange) assertThrowsMessage(fn, RANGE_ERROR);
  assertThrowsMessage(() => dateAdd('2024-02-30', 1, 'day'), DATE_ERROR);
});

test('loanCalc 等额本息匹配百万贷款样例且尾期结清', () => {
  const result = loanCalc({ principal: 1000000, annualRate: 4.9, years: 30 });
  assert.equal(result.method, 'equal-installment');
  assert.equal(result.months, 360);
  assert.ok(Math.abs(result.monthlyPayment - 5307.27) <= 0.01);
  assert.equal(result.firstPayment, result.monthlyPayment);
  assert.ok(result.schedule.slice(0, -1).every(row => row.payment === result.monthlyPayment));
  assertLoanConsistency(result);
});

test('loanCalc 等额本金首月匹配样例、monthlyPayment 为 null', () => {
  const result = loanCalc({ principal: 1000000, annualRate: 4.9, years: 30, method: 'equal-principal' });
  assert.equal(result.monthlyPayment, null);
  assert.equal(result.months, 360);
  assert.ok(Math.abs(result.firstPayment - 6861.11) <= 0.01);
  assert.equal(result.schedule[0].principal, 2777.78);
  assert.equal(result.schedule[0].interest, 4083.33);
  assert.ok(result.firstPayment > result.lastPayment);
  assertLoanConsistency(result);
});

test('loanCalc 两种方式支持零利率并调整最后一期本金', () => {
  for (const method of ['equal-installment', 'equal-principal']) {
    const result = loanCalc({ principal: 100, annualRate: 0, years: 1, method });
    assert.equal(result.monthlyPayment, method === 'equal-installment' ? 8.33 : null);
    assert.equal(result.firstPayment, 8.33);
    assert.equal(result.lastPayment, 8.37);
    assert.equal(result.totalInterest, 0);
    assert.equal(result.totalRepayment, 100);
    assert.ok(result.schedule.every(row => row.interest === 0));
    assertLoanConsistency(result);
  }
});

test('loanCalc 校验贷款金额与年利率', () => {
  for (const principal of [0, -1, 1e12 + 1, NaN, Infinity, '1000000', null, undefined]) {
    assertThrowsMessage(() => loanCalc({ principal, annualRate: 4.9, years: 30 }), '请输入有效的贷款金额');
  }
  assertThrowsMessage(() => loanCalc(), '请输入有效的贷款金额');
  for (const annualRate of [-0.01, 100.01, NaN, Infinity, '4.9', null, undefined]) {
    assertThrowsMessage(
      () => loanCalc({ principal: 1000000, annualRate, years: 30 }),
      '年利率需在 0 到 100 之间'
    );
  }
});

test('loanCalc 校验贷款期限与还款方式', () => {
  for (const years of [0, 51, 1.5, NaN, Infinity, '30', null, undefined]) {
    assertThrowsMessage(
      () => loanCalc({ principal: 1000000, annualRate: 4.9, years }),
      '贷款期限需为 1 到 50 年的整数'
    );
  }
  for (const method of ['', 'other', null, 0]) {
    assertThrowsMessage(
      () => loanCalc({ principal: 1000000, annualRate: 4.9, years: 30, method }),
      '请选择还款方式'
    );
  }
});

test('checkIdCard 处理空值、任意非字符串类型与格式错误', () => {
  for (const id of ['', '   \n', null, undefined, 123, {}, []]) {
    assert.deepEqual(checkIdCard(id), { valid: false, reason: '请输入身份证号' });
  }
  for (const id of ['123', '11010519491231002', '11010519491231002Y', '11010519491231002XX', '1101051949123100 2X']) {
    assert.deepEqual(checkIdCard(id), { valid: false, reason: '身份证号格式不正确' });
  }
});

test('checkIdCard 验证标准 18 位样例、小写 x 和校验码', () => {
  const now = new Date(2025, 0, 1);
  const expected = {
    valid: true, birthDate: '1949-12-31', gender: '女', age: 75, province: '北京'
  };
  assert.deepEqual(checkIdCard(' 11010519491231002X \n', now), expected);
  assert.deepEqual(checkIdCard('11010519491231002x', now), expected);
  assert.equal(idWithChecksum('11010519491231002'), '11010519491231002X');
  assert.deepEqual(checkIdCard('110105194912310021', now), { valid: false, reason: '校验码不正确' });
});

test('checkIdCard 按生日计算周岁并支持 15 位号码与性别', () => {
  const id = '11010519491231002X';
  assert.equal(checkIdCard(id, new Date(2024, 11, 30)).age, 74);
  assert.equal(checkIdCard(id, new Date(2024, 11, 31)).age, 75);
  assert.deepEqual(checkIdCard('110105491231002', new Date(2025, 0, 1)), {
    valid: true, birthDate: '1949-12-31', gender: '女', age: 75, province: '北京'
  });
  assert.deepEqual(checkIdCard('110105491231003', new Date(2025, 0, 1)), {
    valid: true, birthDate: '1949-12-31', gender: '男', age: 75, province: '北京'
  });
  const male18 = idWithChecksum('11010519491231003');
  assert.equal(checkIdCard(male18, new Date(2025, 0, 1)).gender, '男');
  const guangdong = idWithChecksum('44010519491231002');
  assert.equal(checkIdCard(guangdong, new Date(2025, 0, 1)).province, '广东');
});

test('checkIdCard 分别报告地区、出生日期、未来出生和校验码问题', () => {
  const now = new Date(2025, 0, 1);
  assert.deepEqual(checkIdCard(idWithChecksum('99010519491231002'), now), {
    valid: false, reason: '地区码无效'
  });
  assert.deepEqual(checkIdCard(idWithChecksum('11010520230230002'), now), {
    valid: false, reason: '出生日期无效'
  });
  assert.deepEqual(checkIdCard('110105490230002', now), {
    valid: false, reason: '出生日期无效'
  });
  assert.deepEqual(checkIdCard(idWithChecksum('11010520990101002'), now), {
    valid: false, reason: '出生日期晚于今天'
  });
});

test('randomDraw 用固定 RNG 可复现、不重复且不修改原数组', () => {
  const items = ['甲', '乙', '丙', '丁'];
  const snapshot = items.slice();
  assert.deepEqual(randomDraw(items, 3, () => 0), ['乙', '丙', '丁']);
  assert.deepEqual(items, snapshot);
  const first = randomDraw(items, 3, seededRandom(42));
  const second = randomDraw(items, 3, seededRandom(42));
  assert.deepEqual(first, second);
  assert.equal(new Set(first).size, 3);
  assert.deepEqual(items, snapshot);
});

test('randomDraw 校验候选列表与包含实际 N 的数量错误', () => {
  for (const items of [[], null, undefined, 'abc', {}, ['甲', 2], new Array(2)]) {
    assertThrowsMessage(() => randomDraw(items, 1), '请先输入候选列表');
  }
  for (const count of [0, 5, 1.5, NaN, Infinity, '1', null, undefined]) {
    assertThrowsMessage(() => randomDraw(['甲', '乙', '丙', '丁'], count), '抽取数量需在 1 到 4 之间');
  }
});

test('randomGroup 按 groups 轮流分配且各组人数差不超过一', () => {
  const items = ['A', 'B', 'C', 'D', 'E'];
  const snapshot = items.slice();
  assert.deepEqual(randomGroup(items, { groups: 2 }, () => 0), [
    ['B', 'D', 'A'], ['C', 'E']
  ]);
  assert.deepEqual(items, snapshot);
  for (let groups = 1; groups <= items.length; groups++) {
    const result = randomGroup(items, { groups }, seededRandom(groups));
    const sizes = result.map(group => group.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.deepEqual(result.flat().sort(), snapshot.slice().sort());
  }
});

test('randomGroup 按 perGroup 分组并使用向上取整的组数', () => {
  const items = ['A', 'B', 'C', 'D', 'E'];
  assert.deepEqual(randomGroup(items, { perGroup: 2 }, () => 0), [
    ['B', 'C'], ['D', 'E'], ['A']
  ]);
  const result = randomGroup(items, { perGroup: 4 }, seededRandom(7));
  assert.equal(result.length, 2);
  assert.ok(result.every(group => group.length > 0 && group.length <= 4));
  assert.deepEqual(result.flat().sort(), items.slice().sort());
  assert.deepEqual(items, ['A', 'B', 'C', 'D', 'E']);
});

test('randomGroup 校验候选列表及 groups/perGroup 参数', () => {
  for (const items of [[], null, 'abc', ['A', false]]) {
    assertThrowsMessage(() => randomGroup(items, { groups: 1 }), '请先输入候选列表');
  }
  const invalidOptions = [
    {}, null, { groups: 0 }, { groups: 6 }, { groups: 1.5 }, { groups: '2' },
    { groups: null }, { perGroup: 0 }, { perGroup: 6 }, { perGroup: 1.5 },
    { perGroup: '2' }, { perGroup: NaN }
  ];
  for (const options of invalidOptions) {
    assertThrowsMessage(() => randomGroup(['A', 'B', 'C', 'D', 'E'], options), '请输入有效的分组数量');
  }
});
