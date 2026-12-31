// Core modules work as classic scripts over file:// and as CommonJS in Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root.FangcunCore ||= {}, api);
})(globalThis, function () {
  'use strict';

  const DATE_ERROR = '请输入有效日期（格式 YYYY-MM-DD）';
  const RANGE_ERROR = '日期超出支持范围（公元 1–9999 年）';
  const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const YEAR_START_DAYS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const WEEKDAYS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
  const MAX_ORDINAL = 3652058;
  const ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const ID_CHECK_CODES = '10X98765432';
  const PROVINCES = {
    11: '北京', 12: '天津', 13: '河北', 14: '山西', 15: '内蒙古',
    21: '辽宁', 22: '吉林', 23: '黑龙江', 31: '上海', 32: '江苏',
    33: '浙江', 34: '安徽', 35: '福建', 36: '江西', 37: '山东',
    41: '河南', 42: '湖北', 43: '湖南', 44: '广东', 45: '广西',
    46: '海南', 50: '重庆', 51: '四川', 52: '贵州', 53: '云南',
    54: '西藏', 61: '陕西', 62: '甘肃', 63: '青海', 64: '宁夏',
    65: '新疆', 71: '台湾', 81: '香港', 82: '澳门'
  };

  function isLeapYear(year) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  }

  function daysInMonth(year, month) {
    return month === 2 && isLeapYear(year) ? 29 : MONTH_DAYS[month - 1];
  }

  function isValidDate(date) {
    return Number.isInteger(date.year) && date.year >= 1 && date.year <= 9999 &&
      Number.isInteger(date.month) && date.month >= 1 && date.month <= 12 &&
      Number.isInteger(date.day) && date.day >= 1 && date.day <= daysInMonth(date.year, date.month);
  }

  function parseDate(value) {
    const match = typeof value === 'string'
      ? /^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/.exec(value.trim())
      : null;
    if (!match) throw new Error(DATE_ERROR);
    const date = { year: Number(match[1]), month: Number(match[3]), day: Number(match[4]) };
    if (!isValidDate(date)) throw new Error(DATE_ERROR);
    return date;
  }

  function compareDates(a, b) {
    return a.year - b.year || a.month - b.month || a.day - b.day;
  }

  // 0001-01-01 has ordinal zero; this is the same proleptic Gregorian
  // calendar used by UTC Date, without its special handling of years 0..99.
  function toOrdinal(date) {
    const previousYear = date.year - 1;
    return previousYear * 365 + Math.floor(previousYear / 4) -
      Math.floor(previousYear / 100) + Math.floor(previousYear / 400) +
      YEAR_START_DAYS[date.month - 1] + date.day - 1 +
      (date.month > 2 && isLeapYear(date.year) ? 1 : 0);
  }

  function fromOrdinal(ordinal) {
    let low = 1, high = 9999;
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      if (toOrdinal({ year: middle, month: 1, day: 1 }) <= ordinal) low = middle + 1;
      else high = middle - 1;
    }
    const year = high;
    let day = ordinal - toOrdinal({ year, month: 1, day: 1 });
    let month = 1;
    while (day >= daysInMonth(year, month)) day -= daysInMonth(year, month++);
    return { year, month, day: day + 1 };
  }

  function formatDate(date) {
    return String(date.year).padStart(4, '0') + '-' +
      String(date.month).padStart(2, '0') + '-' + String(date.day).padStart(2, '0');
  }

  function addMonthsClamped(date, amount) {
    const index = (date.year - 1) * 12 + date.month - 1 + amount;
    const year = Math.floor(index / 12) + 1;
    const month = index - (year - 1) * 12 + 1;
    return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
  }

  function calendarBreakdown(earlier, later) {
    let years = Math.max(0, later.year - earlier.year);
    let cursor = addMonthsClamped(earlier, years * 12);
    if (compareDates(cursor, later) > 0) {
      years--;
      cursor = addMonthsClamped(earlier, years * 12);
    }
    let months = 0;
    const anniversary = cursor;
    while (true) {
      const next = addMonthsClamped(anniversary, months + 1);
      if (compareDates(next, later) > 0) break;
      cursor = next;
      months++;
    }
    return { years, months, days: toOrdinal(later) - toOrdinal(cursor) };
  }

  function dateDiff(start, end) {
    const startDate = parseDate(start);
    const endDate = parseDate(end);
    const swapped = compareDates(startDate, endDate) > 0;
    const days = toOrdinal(endDate) - toOrdinal(startDate);
    return {
      days,
      breakdown: calendarBreakdown(swapped ? endDate : startDate, swapped ? startDate : endDate),
      weeks: Math.round(Math.abs(days) / 7 * 10) / 10,
      swapped
    };
  }

  function dateAdd(value, amount, unit) {
    const date = parseDate(value);
    if (!Number.isInteger(amount)) throw new Error('请输入整数');
    if (!['day', 'week', 'month', 'year'].includes(unit)) throw new Error('请选择有效的日期单位');
    if (!Number.isSafeInteger(amount)) throw new Error(RANGE_ERROR);

    let result;
    if (unit === 'month' || unit === 'year') {
      const monthAmount = unit === 'year' ? amount * 12 : amount;
      if (!Number.isSafeInteger(monthAmount)) throw new Error(RANGE_ERROR);
      const index = (date.year - 1) * 12 + date.month - 1 + monthAmount;
      if (!Number.isSafeInteger(index)) throw new Error(RANGE_ERROR);
      const year = Math.floor(index / 12) + 1;
      if (year < 1 || year > 9999) throw new Error(RANGE_ERROR);
      const month = index - (year - 1) * 12 + 1;
      result = { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
    } else {
      const offset = unit === 'week' ? amount * 7 : amount;
      if (!Number.isSafeInteger(offset)) throw new Error(RANGE_ERROR);
      const ordinal = toOrdinal(date) + offset;
      if (!Number.isSafeInteger(ordinal) || ordinal < 0 || ordinal > MAX_ORDINAL) {
        throw new Error(RANGE_ERROR);
      }
      result = fromOrdinal(ordinal);
    }
    return { date: formatDate(result), weekday: WEEKDAYS[toOrdinal(result) % 7] };
  }

  function toCents(value) {
    return Math.round((value + Number.EPSILON) * 100);
  }

  function round2(value) {
    return toCents(value) / 100;
  }

  function loanCalc(options) {
    const { principal, annualRate, years, method = 'equal-installment' } =
      options && typeof options === 'object' ? options : {};
    if (typeof principal !== 'number' || !Number.isFinite(principal) || principal <= 0 || principal > 1e12) {
      throw new Error('请输入有效的贷款金额');
    }
    if (typeof annualRate !== 'number' || !Number.isFinite(annualRate) || annualRate < 0 || annualRate > 100) {
      throw new Error('年利率需在 0 到 100 之间');
    }
    if (!Number.isInteger(years) || years < 1 || years > 50) {
      throw new Error('贷款期限需为 1 到 50 年的整数');
    }
    if (method !== 'equal-installment' && method !== 'equal-principal') {
      throw new Error('请选择还款方式');
    }

    const months = years * 12;
    const monthlyRate = annualRate / 100 / 12;
    const principalCents = toCents(principal);
    let remainingCents = principalCents;
    let monthlyPayment = null;
    let fixedPaymentCents = 0;
    let regularPrincipalCents = 0;

    if (method === 'equal-installment') {
      if (monthlyRate === 0) {
        monthlyPayment = round2(principal / months);
      } else {
        const factor = Math.pow(1 + monthlyRate, months);
        monthlyPayment = round2(principal * monthlyRate * factor / (factor - 1));
      }
      fixedPaymentCents = toCents(monthlyPayment);
    } else {
      regularPrincipalCents = toCents(principal / months);
    }

    const schedule = [];
    let totalInterestCents = 0;
    let totalRepaymentCents = 0;
    for (let month = 1; month <= months; month++) {
      const interestCents = toCents(remainingCents / 100 * monthlyRate);
      let paymentCents, monthPrincipalCents;
      if (month === months) {
        monthPrincipalCents = remainingCents;
        paymentCents = monthPrincipalCents + interestCents;
      } else {
        const scheduledPrincipalCents = method === 'equal-installment'
          ? fixedPaymentCents - interestCents
          : regularPrincipalCents;
        // Rounding a very small loan can otherwise overpay it before the last
        // month. Cap at the outstanding balance and reduce that actual payment.
        monthPrincipalCents = Math.max(0, Math.min(scheduledPrincipalCents, remainingCents));
        paymentCents = monthPrincipalCents + interestCents;
      }
      remainingCents -= monthPrincipalCents;
      totalInterestCents += interestCents;
      totalRepaymentCents += paymentCents;
      schedule.push({
        month,
        payment: paymentCents / 100,
        principal: monthPrincipalCents / 100,
        interest: interestCents / 100,
        remaining: remainingCents / 100
      });
    }

    return {
      principal,
      annualRate,
      years,
      months,
      method,
      monthlyPayment,
      firstPayment: schedule[0].payment,
      lastPayment: schedule[schedule.length - 1].payment,
      totalInterest: totalInterestCents / 100,
      totalRepayment: totalRepaymentCents / 100,
      schedule
    };
  }

  function checkIdCard(id, now = new Date()) {
    if (typeof id !== 'string' || !id.trim()) return { valid: false, reason: '请输入身份证号' };
    const value = id.trim();
    const is18 = /^\d{17}[\dXx]$/.test(value);
    const is15 = /^\d{15}$/.test(value);
    if (!is18 && !is15) return { valid: false, reason: '身份证号格式不正确' };

    const province = PROVINCES[value.slice(0, 2)];
    if (!province) return { valid: false, reason: '地区码无效' };
    const birthDate = {
      year: Number(is18 ? value.slice(6, 10) : '19' + value.slice(6, 8)),
      month: Number(value.slice(is18 ? 10 : 8, is18 ? 12 : 10)),
      day: Number(value.slice(is18 ? 12 : 10, is18 ? 14 : 12))
    };
    if (!isValidDate(birthDate)) return { valid: false, reason: '出生日期无效' };

    if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error('请输入有效的当前日期');
    const today = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
    if (compareDates(birthDate, today) > 0) return { valid: false, reason: '出生日期晚于今天' };

    if (is18) {
      let sum = 0;
      for (let i = 0; i < 17; i++) sum += Number(value[i]) * ID_WEIGHTS[i];
      if (ID_CHECK_CODES[sum % 11] !== value[17].toUpperCase()) {
        return { valid: false, reason: '校验码不正确' };
      }
    }

    let age = today.year - birthDate.year;
    if (today.month < birthDate.month ||
        (today.month === birthDate.month && today.day < birthDate.day)) age--;
    return {
      valid: true,
      birthDate: formatDate(birthDate),
      gender: Number(value[is18 ? 16 : 14]) % 2 === 1 ? '男' : '女',
      age: Math.max(0, age),
      province
    };
  }

  function validateItems(items) {
    if (!Array.isArray(items) || items.length === 0) throw new Error('请先输入候选列表');
    for (let i = 0; i < items.length; i++) {
      if (typeof items[i] !== 'string') throw new Error('请先输入候选列表');
    }
  }

  function shuffle(items, rng) {
    if (typeof rng !== 'function') throw new Error('随机数生成器无效');
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function randomDraw(items, count, rng = Math.random) {
    validateItems(items);
    if (!Number.isInteger(count) || count < 1 || count > items.length) {
      throw new Error('抽取数量需在 1 到 ' + items.length + ' 之间');
    }
    return shuffle(items, rng).slice(0, count);
  }

  function randomGroup(items, options = {}, rng = Math.random) {
    validateItems(items);
    const settings = options && typeof options === 'object' ? options : {};
    const groups = settings.groups;
    const perGroup = settings.perGroup;
    const useGroups = groups !== undefined;
    const groupSize = useGroups ? groups : perGroup;
    if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > items.length) {
      throw new Error('请输入有效的分组数量');
    }

    const mixed = shuffle(items, rng);
    if (!useGroups) {
      const result = [];
      for (let i = 0; i < mixed.length; i += perGroup) result.push(mixed.slice(i, i + perGroup));
      return result;
    }
    const result = Array.from({ length: groups }, () => []);
    mixed.forEach((item, index) => result[index % groups].push(item));
    return result;
  }

  return { dateDiff, dateAdd, loanCalc, checkIdCard, randomDraw, randomGroup };
});
