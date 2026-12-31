// 工具注册表与界面：每个工具负责把 FangcunCore 的纯函数接到表单上。
(function () {
  'use strict';

  const C = globalThis.FangcunCore;
  const registry = [];

  /* ================================================================ DOM 助手 */

  let seq = 0;
  const nextId = (prefix) => prefix + '-' + (++seq);

  function appendChildren(node, children) {
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) appendChildren(node, child);
      else node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
  }

  function h(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [key, value] of Object.entries(props)) {
        if (value === null || value === undefined || value === false) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key === 'dataset') Object.assign(node.dataset, value);
        else if (key === 'style') node.style.cssText = value;
        else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
        else if (value === true) node.setAttribute(key, '');
        else node.setAttribute(key, value);
      }
    }
    appendChildren(node, children);
    return node;
  }

  function messageOf(error) {
    return error && error.message ? error.message : '处理失败，请检查输入后重试';
  }

  /* ================================================================ 表单控件 */

  function makeTextarea(opts = {}) {
    const el = document.createElement('textarea');
    el.className = 'textarea' + (opts.className ? ' ' + opts.className : '');
    el.rows = opts.rows || 8;
    el.placeholder = opts.placeholder || '';
    el.spellcheck = false;
    el.setAttribute('autocomplete', 'off');
    el.setAttribute('autocapitalize', 'off');
    if (opts.readOnly) el.readOnly = true;
    if (opts.value !== undefined && opts.value !== null) el.value = opts.value;
    return el;
  }

  function field(labelText, control, opts = {}) {
    if (!control.id) control.id = nextId('f');
    return h('div', { class: 'field' },
      h('div', { class: 'field-head' },
        h('label', { class: 'field-label', for: control.id }, labelText),
        opts.tools ? h('div', { class: 'field-tools' }, opts.tools) : null),
      control,
      opts.hint ? h('p', { class: 'hint' }, opts.hint) : null);
  }

  function inputField({ label = '输入', placeholder = '', sample = null, rows = 8, value = '', hint = '' } = {}) {
    const el = makeTextarea({ rows, placeholder, value });
    const tools = [];
    if (sample !== null && sample !== undefined && sample !== '') {
      tools.push(h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { el.value = sample; el.dispatchEvent(new Event('input', { bubbles: true })); el.focus(); }
      }, '填入示例'));
    }
    tools.push(h('button', {
      type: 'button', class: 'btn btn-ghost btn-small',
      onClick: () => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); el.focus(); }
    }, '清空'));
    return { el, wrap: field(label, el, { tools, hint }) };
  }

  function selectOpt(label, options, value) {
    const el = document.createElement('select');
    el.className = 'select';
    for (const option of options) el.append(h('option', { value: option.value }, option.label));
    el.value = String(value);
    el.id = nextId('opt');
    const wrap = h('div', { class: 'opt' }, h('label', { class: 'opt-label', for: el.id }, label), el);
    return { el, wrap, get: () => el.value };
  }

  function checkOpt(label, checked = false) {
    const input = h('input', { type: 'checkbox' });
    input.checked = checked;
    const wrap = h('label', { class: 'check' }, input, h('span', null, label));
    return { el: input, wrap, get: () => input.checked };
  }

  function numberOpt(label, value, attrs = {}) {
    const input = h('input', { class: 'input input-num', type: 'number' });
    if (attrs.min !== undefined) input.min = attrs.min;
    if (attrs.max !== undefined) input.max = attrs.max;
    if (attrs.step !== undefined) input.step = attrs.step;
    input.value = value;
    input.id = nextId('num');
    const wrap = h('div', { class: 'opt' }, h('label', { class: 'opt-label', for: input.id }, label), input);
    const raw = () => input.value.trim();
    return {
      el: input, wrap, get: raw,
      num: () => (raw() === '' ? NaN : Number(raw()))
    };
  }

  function textOpt(label, value, attrs = {}) {
    const input = h('input', {
      class: 'input' + (attrs.wide ? ' input-wide' : ''),
      type: 'text', autocomplete: 'off', spellcheck: 'false'
    });
    if (attrs.placeholder) input.placeholder = attrs.placeholder;
    if (attrs.inputmode) input.inputMode = attrs.inputmode;
    if (attrs.maxlength) input.maxLength = attrs.maxlength;
    input.value = value;
    input.id = nextId('txt');
    const wrap = h('div', { class: 'opt' }, h('label', { class: 'opt-label', for: input.id }, label), input);
    return { el: input, wrap, get: () => input.value.trim() };
  }

  function outputArea(ui, { label = '结果', rows = 8, downloadName = 'result.txt', placeholder = '结果会显示在这里', hint = '' } = {}) {
    const el = makeTextarea({ rows, placeholder, readOnly: true, className: 'output' });
    const copyBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', disabled: true }, '复制');
    const downloadBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', disabled: true }, '下载');
    copyBtn.addEventListener('click', () => { if (el.value) ui.copy(el.value, '已复制到剪贴板'); });
    downloadBtn.addEventListener('click', () => {
      if (!el.value) return;
      ui.download(typeof downloadName === 'function' ? downloadName() : downloadName, el.value);
    });
    const set = (text) => {
      el.value = text === null || text === undefined ? '' : String(text);
      const has = el.value.length > 0;
      copyBtn.disabled = !has;
      downloadBtn.disabled = !has;
    };
    const wrap = field(label, el, { tools: [copyBtn, downloadBtn], hint });
    wrap.classList.add('field-output');
    return { el, wrap, set, clear: () => set(''), get: () => el.value };
  }

  function errorBox() {
    return h('p', { class: 'error', role: 'alert', hidden: true });
  }

  function clearError(el) { el.textContent = ''; el.hidden = true; }
  function showError(el, message) { el.textContent = message; el.hidden = false; }

  function safeRun(run, err) {
    clearError(err);
    try {
      run();
    } catch (error) {
      showError(err, messageOf(error));
    }
  }

  function runButton(label, run, err) {
    const btn = h('button', { type: 'button', class: 'btn btn-primary' }, label);
    btn.addEventListener('click', () => safeRun(run, err));
    return btn;
  }

  function resultActions(ui, getText, filename) {
    const copyBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', disabled: true }, '复制');
    const downloadBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', disabled: true }, '下载');
    copyBtn.addEventListener('click', () => {
      const text = getText();
      if (text) ui.copy(text, '已复制到剪贴板');
    });
    downloadBtn.addEventListener('click', () => {
      const text = getText();
      if (text) ui.download(filename, text);
    });
    return {
      el: h('div', { class: 'field-tools' }, copyBtn, downloadBtn),
      enable: (on) => { copyBtn.disabled = !on; downloadBtn.disabled = !on; }
    };
  }

  function simpleTool(ui, host, cfg) {
    const input = inputField(cfg.input || {});
    const options = cfg.options || [];
    const out = outputArea(ui, {
      label: cfg.outputLabel || '结果',
      rows: cfg.outputRows || 8,
      downloadName: cfg.downloadName || 'result.txt',
      placeholder: cfg.outputPlaceholder || '结果会显示在这里'
    });
    const err = errorBox();
    const run = () => {
      let text;
      try {
        text = cfg.run(input.el.value);
      } catch (error) {
        out.clear();
        throw error;
      }
      out.set(text);
    };
    const btn = runButton(cfg.actionLabel || '转换', run, err);
    host.append(input.wrap);
    if (options.length) host.append(h('div', { class: 'options-bar' }, options.map((option) => option.wrap)));
    host.append(h('div', { class: 'actions' }, btn), err, out.wrap);
    if (cfg.note) host.append(h('p', { class: 'tool-note' }, cfg.note));
    return { input, out, run, button: btn };
  }

  function pad2(value) { return String(value).padStart(2, '0'); }
  function dateToInput(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }
  function todayInput() { return dateToInput(new Date()); }
  function plusDaysInput(base, days) {
    const [year, month, day] = base.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    date.setDate(date.getDate() + days);
    return dateToInput(date);
  }
  function formatBytes(bytes) {
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(2) + ' MB';
    return (bytes / 1024).toFixed(1) + ' KB';
  }

  function formatUnitNumber(value) {
    if (value === 0) return '0';
    const abs = Math.abs(value);
    if (abs >= 1e15 || abs < 1e-9) return value.toExponential(6).replace(/\.?0+e/, 'e');
    const rounded = Number(value.toPrecision(10));
    return rounded.toLocaleString('zh-CN', { maximumFractionDigits: 10, useGrouping: false });
  }

  function secureRng() {
    const c = globalThis.crypto;
    if (c && typeof c.getRandomValues === 'function') {
      const buffer = new Uint32Array(1);
      return () => {
        c.getRandomValues(buffer);
        return buffer[0] / 4294967296;
      };
    }
    return Math.random;
  }

  /* ================================================================ 示例数据 */

  const SAMPLE = {
    textStats: '方寸工具箱，把常用的小工具装进方寸之间。\nFangcun Toolbox keeps small tools close at hand.',
    diffA: '第一行：原文\n第二行：保持不变\n第三行：旧内容\n第五行：结束',
    diffB: '第一行：原文\n第二行：保持不变\n第三行：新内容\n第四行：新增的一行\n第五行：结束',
    mask: '联系人：张三，手机 13812345678，邮箱 zhangsan@example.com，身份证 11010519491231002X，银行卡 6222021234567890123。',
    json: '{"name":"方寸工具箱","version":1,"tools":["json","base64"],"features":{"offline":true,"upload":false},"big":9007199254740993}',
    base64: '你好，方寸工具箱！ 😀',
    url: '方寸 工具箱&a=1',
    random: '张三\n李四\n王五\n赵六\n钱七\n孙八',
    jwt: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
    csv: '姓名,城市,备注\n张三,北京,"喜欢, 吃火锅"\n李四,上海,"说 ""你好"""\n王五,深圳,普通用户'
  };

  /* ================================================================ 文本工具 */

  registry.push({
    id: 'text-stats',
    name: '文本统计',
    desc: '统计字符、汉字、英文单词、数字、行数与 UTF-8 字节数。',
    category: 'text',
    icon: '字',
    keywords: ['字数', '字符', '统计', '单词', '行数', 'count', 'words'],
    render(ui, host) {
      const input = inputField({
        label: '输入文本', rows: 10, placeholder: '粘贴或输入要统计的文本…', sample: SAMPLE.textStats
      });
      const err = errorBox();
      const statDefs = [
        ['characters', '字符数（含空白）'], ['nonSpace', '非空白字符'], ['han', '汉字'], ['words', '英文单词'],
        ['digits', '数字'], ['lines', '行数'], ['bytes', 'UTF-8 字节']
      ];
      const values = {};
      const grid = h('div', { class: 'stat-grid' });
      for (const [key, label] of statDefs) {
        const value = h('span', { class: 'stat-value' }, '0');
        values[key] = value;
        grid.append(h('div', { class: 'stat' }, value, h('span', { class: 'stat-label' }, label)));
      }
      let lastStats = null;
      const copyBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', disabled: true }, '复制统计');
      copyBtn.addEventListener('click', () => {
        if (!lastStats) return;
        ui.copy(statDefs.map(([key, label]) => label + '：' + lastStats[key].toLocaleString('zh-CN')).join('\n'), '已复制统计结果');
      });
      function update() {
        clearError(err);
        if (!input.el.value) {
          lastStats = null;
          for (const [key] of statDefs) values[key].textContent = '0';
          copyBtn.disabled = true;
          return;
        }
        try {
          const stats = C.textStats(input.el.value);
          lastStats = stats;
          for (const [key] of statDefs) values[key].textContent = stats[key].toLocaleString('zh-CN');
          copyBtn.disabled = false;
        } catch (error) {
          showError(err, messageOf(error));
        }
      }
      let timer = null;
      input.el.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(update, 120);
      });
      host.append(
        input.wrap,
        err,
        h('div', { class: 'result-block' },
          h('div', { class: 'result-head' }, h('h3', null, '统计结果'), copyBtn),
          grid),
        h('p', { class: 'tool-note' }, '输入时实时统计；最多处理 1,000,000 个字符。所有统计只在本机进行。')
      );
    }
  });

  registry.push({
    id: 'text-diff',
    name: '文本对比',
    desc: '逐行比较两段文本，高亮新增与删除的行。',
    category: 'text',
    icon: '比',
    keywords: ['diff', '对比', '比较', '差异', '比对'],
    render(ui, host) {
      const a = makeTextarea({ rows: 8, placeholder: '原文，每行一条…' });
      const b = makeTextarea({ rows: 8, placeholder: '对照文本，每行一条…' });
      const err = errorBox();
      const summary = h('p', { class: 'diff-summary', hidden: true });
      const diffView = h('div', { class: 'diff-view' }, h('div', { class: 'diff-empty' }, '输入两段文本后点「对比」。'));
      const optWs = checkOpt('忽略每行首尾空白', false);
      const optCase = checkOpt('忽略大小写', false);
      let lastUnified = '';
      const actions = resultActions(ui, () => lastUnified, 'diff.txt');
      const emptyHint = () => h('div', { class: 'diff-empty' }, '输入两段文本后点「对比」。');

      const sampleBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { a.value = SAMPLE.diffA; b.value = SAMPLE.diffB; a.focus(); }
      }, '填入示例');
      const clearBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => {
          a.value = ''; b.value = '';
          diffView.replaceChildren(emptyHint());
          summary.hidden = true;
          lastUnified = '';
          actions.enable(false);
          clearError(err);
          a.focus();
        }
      }, '清空');

      function run() {
        clearError(err);
        try {
          const result = C.diffLines(a.value, b.value, { ignoreWhitespace: optWs.get(), ignoreCase: optCase.get() });
          const nodes = result.ops.map((op) => {
            const sign = op.type === 'add' ? '+' : op.type === 'del' ? '-' : ' ';
            return h('div', { class: 'diff-line diff-' + op.type },
              h('span', { class: 'diff-sign', 'aria-hidden': 'true' }, sign),
              h('code', null, op.text === '' ? '\u00a0' : op.text));
          });
          diffView.replaceChildren(...(nodes.length ? nodes : [h('div', { class: 'diff-empty' }, '两段文本都是空的。')]));
          const same = result.added === 0 && result.removed === 0;
          summary.hidden = false;
          summary.replaceChildren(same
            ? '两段文本完全一致。'
            : h('span', null,
              '新增 ', h('strong', null, String(result.added)), ' 行 · 删除 ',
              h('strong', null, String(result.removed)), ' 行 · 未变 ',
              h('strong', null, String(result.unchanged)), ' 行'));
          lastUnified = ['--- 原文', '+++ 对照文本'].concat(
            result.ops.map((op) => (op.type === 'add' ? '+' : op.type === 'del' ? '-' : ' ') + ' ' + op.text)
          ).join('\n');
          actions.enable(true);
        } catch (error) {
          lastUnified = '';
          actions.enable(false);
          diffView.replaceChildren(emptyHint());
          summary.hidden = true;
          throw error;
        }
      }
      const btn = runButton('对比', run, err);

      host.append(
        h('div', { class: 'field-head' },
          h('span', { class: 'field-label' }, '输入两段文本'),
          h('div', { class: 'field-tools' }, sampleBtn, clearBtn)),
        h('div', { class: 'diff-inputs' }, field('原文', a), field('对照文本', b)),
        h('div', { class: 'options-bar' }, optWs.wrap, optCase.wrap),
        h('div', { class: 'actions' }, btn),
        err,
        summary,
        h('div', { class: 'result-head' }, h('h3', null, '对比结果'), actions.el),
        diffView,
        h('p', { class: 'tool-note' }, '按行对比：+ 表示对照文本新增，- 表示原文中被删除的行。最多对比约 4,000 行，超出会提示拆分。')
      );
    }
  });

  registry.push({
    id: 'text-mask',
    name: '文本脱敏',
    desc: '一键隐藏文本里的手机号、身份证号、邮箱与银行卡号。',
    category: 'text',
    icon: '隐',
    keywords: ['脱敏', '隐私', '手机号', '身份证', '邮箱', '银行卡', 'mask'],
    render(ui, host) {
      const phone = checkOpt('手机号', true);
      const idCard = checkOpt('身份证号', true);
      const email = checkOpt('邮箱', true);
      const bankCard = checkOpt('银行卡号', true);
      simpleTool(ui, host, {
        input: { label: '输入文本', rows: 8, placeholder: '粘贴包含手机号、身份证号、邮箱或银行卡号的文本…', sample: SAMPLE.mask },
        options: [phone, idCard, email, bankCard],
        actionLabel: '脱敏',
        outputLabel: '脱敏结果',
        outputRows: 8,
        downloadName: 'masked.txt',
        run(text) {
          return C.maskText(text, { phone: phone.get(), idCard: idCard.get(), email: email.get(), bankCard: bankCard.get() });
        },
        note: '手机号保留前 3 后 4，身份证保留前 6 后 4，银行卡保留前 4 后 4，邮箱保留首字符与域名。结果基于文本规则匹配，请人工复核后再对外发送。'
      });
    }
  });

  registry.push({
    id: 'text-case',
    name: '命名与大小写转换',
    desc: '转换英文大小写，以及驼峰、下划线、短横线等命名风格。',
    category: 'text',
    icon: 'Aa',
    keywords: ['大小写', '驼峰', 'camel', 'snake', 'kebab', 'pascal', '命名', 'upper', 'lower'],
    render(ui, host) {
      const mode = selectOpt('转换方式', [
        { value: 'upper', label: '全部大写 UPPER' },
        { value: 'lower', label: '全部小写 lower' },
        { value: 'title', label: '单词首字母大写 Title Case' },
        { value: 'sentence', label: '句首大写 Sentence case' },
        { value: 'camel', label: '小驼峰 camelCase' },
        { value: 'pascal', label: '大驼峰 PascalCase' },
        { value: 'snake', label: '下划线 snake_case' },
        { value: 'kebab', label: '短横线 kebab-case' },
        { value: 'constant', label: '常量 CONSTANT_CASE' }
      ], 'upper');
      simpleTool(ui, host, {
        input: { label: '输入文本', rows: 6, placeholder: '输入英文单词或标识符，例如 hello world-foo_barBaz', sample: 'hello world-foo_barBaz 我的Project' },
        options: [mode],
        actionLabel: '转换',
        outputLabel: '转换结果',
        outputRows: 6,
        downloadName: 'case.txt',
        run(text) { return C.convertCase(text, mode.get()); },
        note: '驼峰 / 下划线等模式会按空白、-、_ 和驼峰边界拆词，中文片段原样保留。'
      });
    }
  });

  registry.push({
    id: 'rmb',
    name: '人民币大写',
    desc: '把金额数字转换成财务规范的中文大写。',
    category: 'text',
    icon: '¥',
    keywords: ['人民币', '金额', '大写', '财务', 'rmb', 'money'],
    render(ui, host) {
      const input = h('input', {
        class: 'input input-wide', type: 'text', placeholder: '例如 1234.56', autocomplete: 'off', spellcheck: 'false'
      });
      input.id = nextId('rmb');
      const err = errorBox();
      const out = outputArea(ui, { label: '人民币大写', rows: 3, downloadName: 'rmb.txt', placeholder: '转换结果会显示在这里' });
      const sampleBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { input.value = '1234.56'; safeRun(run, err); input.focus(); }
      }, '填入示例');
      const clearBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { input.value = ''; out.clear(); clearError(err); input.focus(); }
      }, '清空');
      function run() {
        try {
          out.set(C.rmbUpper(input.value));
        } catch (error) {
          out.clear();
          throw error;
        }
      }
      const btn = runButton('转换为大写', run, err);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); btn.click(); }
      });
      host.append(
        h('div', { class: 'field' },
          h('div', { class: 'field-head' },
            h('label', { class: 'field-label', for: input.id }, '金额（元）'),
            h('div', { class: 'field-tools' }, sampleBtn, clearBtn)),
          input,
          h('p', { class: 'hint' }, '支持 ¥ / ￥ / RMB 前缀与千分位逗号，最多两位小数，最大 999,999,999,999.99。')),
        h('div', { class: 'actions' }, btn),
        err,
        out.wrap,
        h('p', { class: 'tool-note' }, '按财务规范输出（含“壹拾”“零”等读法）；负数以“负”开头。结果仅供参考，票据用途请自行复核。')
      );
    }
  });

  registry.push({
    id: 'list-sort',
    name: '列表去重排序',
    desc: '对逐行列表去重、排序、去空白，适合整理名单和标签。',
    category: 'text',
    icon: '列',
    keywords: ['去重', '排序', '列表', '名单', 'sort', 'unique', 'dedupe'],
    render(ui, host) {
      const sort = selectOpt('排序', [
        { value: 'none', label: '保持原顺序' },
        { value: 'asc', label: '升序 A→Z / 小→大' },
        { value: 'desc', label: '降序 Z→A / 大→小' }
      ], 'none');
      const dedupe = checkOpt('去除重复行', true);
      const ignoreCase = checkOpt('忽略大小写', true);
      const trim = checkOpt('去掉首尾空白', true);
      const removeEmpty = checkOpt('去除空行', true);
      const info = h('p', { class: 'hint', hidden: true });
      const tool = simpleTool(ui, host, {
        input: { label: '输入列表（每行一条）', rows: 10, placeholder: '每行一个条目…', sample: '苹果\n香蕉\n苹果\n 橙子 \n\n10\n2\n1' },
        options: [sort, dedupe, ignoreCase, trim, removeEmpty],
        actionLabel: '处理',
        outputLabel: '处理结果',
        outputRows: 10,
        downloadName: 'list.txt',
        run(text) {
          info.hidden = true;
          const result = C.listClean(text, {
            dedupe: dedupe.get(), sort: sort.get(), ignoreCase: ignoreCase.get(), trim: trim.get(), removeEmpty: removeEmpty.get()
          });
          info.textContent = '原有 ' + result.before + ' 行，处理后 ' + result.after + ' 行。';
          info.hidden = false;
          return result.text;
        },
        note: '去重保留首次出现的条目；排序按中文区域规则，数字按数值大小比较（2 排在 10 前面）。'
      });
      tool.out.wrap.after(info);
    }
  });

  /* ================================================================ 开发工具 */

  registry.push({
    id: 'json',
    name: 'JSON 格式化',
    desc: '美化、压缩、校验 JSON，保留原始数字写法与键顺序。',
    category: 'dev',
    icon: '{}',
    keywords: ['json', '格式化', '美化', '压缩', '校验', 'format'],
    render(ui, host) {
      const mode = selectOpt('操作', [
        { value: 'pretty', label: '美化' },
        { value: 'compact', label: '压缩' },
        { value: 'validate', label: '仅校验' }
      ], 'pretty');
      const indent = selectOpt('缩进', [
        { value: '2', label: '2 个空格' },
        { value: '4', label: '4 个空格' },
        { value: 'tab', label: 'Tab' }
      ], '2');
      simpleTool(ui, host, {
        input: { label: 'JSON 内容', rows: 10, placeholder: '粘贴 JSON…', sample: SAMPLE.json },
        options: [mode, indent],
        actionLabel: '处理',
        outputLabel: '输出',
        outputRows: 10,
        downloadName: 'formatted.json',
        run(text) {
          return C.jsonText(text, mode.get(), indent.get() === 'tab' ? '\t' : Number(indent.get()));
        },
        note: '使用原生 JSON 解析器校验，再按原始词法排版：长整数 ID、重复键、转义与 1.0e3 这类写法都会原样保留，不会被重新序列化。'
      });
    }
  });

  registry.push({
    id: 'base64',
    name: 'Base64 编解码',
    desc: '对 UTF-8 文本做 Base64 编码与解码，支持中文和表情。',
    category: 'dev',
    icon: '64',
    keywords: ['base64', '编码', '解码', 'encode', 'decode'],
    render(ui, host) {
      const op = selectOpt('操作', [
        { value: 'encode', label: '编码（文本 → Base64）' },
        { value: 'decode', label: '解码（Base64 → 文本）' }
      ], 'encode');
      simpleTool(ui, host, {
        input: { label: '输入', rows: 8, placeholder: '输入文本或 Base64 字符串…', sample: SAMPLE.base64 },
        options: [op],
        actionLabel: '执行',
        outputLabel: '输出',
        outputRows: 8,
        downloadName: 'base64.txt',
        run(text) { return op.get() === 'encode' ? C.base64Encode(text) : C.base64Decode(text); },
        note: '按 UTF-8 处理文本；解码时会忽略换行与空格，非法字符和非 UTF-8 内容会给出中文提示。'
      });
    }
  });

  registry.push({
    id: 'url',
    name: 'URL 编解码',
    desc: '编码或解码 URL 组件与完整地址，处理中文和特殊字符。',
    category: 'dev',
    icon: '链',
    keywords: ['url', 'uri', '编码', '解码', '链接', '百分号'],
    render(ui, host) {
      const op = selectOpt('操作', [
        { value: 'encode', label: '编码' },
        { value: 'decode', label: '解码' }
      ], 'encode');
      const scope = selectOpt('处理范围', [
        { value: 'component', label: '组件（encodeURIComponent）' },
        { value: 'full', label: '完整地址（encodeURI）' }
      ], 'component');
      const plus = checkOpt('解码时把 + 当作空格（仅组件模式）', false);
      simpleTool(ui, host, {
        input: { label: '输入', rows: 6, placeholder: '输入文本或已编码的 URL…', sample: SAMPLE.url },
        options: [op, scope, plus],
        actionLabel: '执行',
        outputLabel: '输出',
        outputRows: 6,
        downloadName: 'url.txt',
        run(text) {
          return op.get() === 'encode'
            ? C.urlEncode(text, scope.get())
            : C.urlDecode(text, scope.get(), plus.get());
        },
        note: '组件模式会转义 &、=、? 等保留字符，适合处理查询参数的值；完整地址模式只转义非保留字符。'
      });
    }
  });

  registry.push({
    id: 'timestamp',
    name: '时间戳转换',
    desc: '时间戳与日期时间互转，同时给出秒、毫秒、本地、UTC 与 ISO 时间。',
    category: 'dev',
    icon: '时',
    keywords: ['时间戳', 'timestamp', 'unix', '日期', '时间', 'utc', 'iso'],
    render(ui, host) {
      const input = h('input', {
        class: 'input input-wide', type: 'text', placeholder: '如 1735600000、1735600000000 或 2026-12-31 09:30:00', autocomplete: 'off', spellcheck: 'false'
      });
      input.id = nextId('ts');
      const err = errorBox();
      const out = outputArea(ui, { label: '转换结果', rows: 7, downloadName: 'timestamp.txt', placeholder: '转换结果会显示在这里' });
      const nowBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { input.value = C.formatTimestamp(Date.now(), 'local'); safeRun(run, err); input.focus(); }
      }, '填入当前时间');
      const clearBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { input.value = ''; out.clear(); clearError(err); input.focus(); }
      }, '清空');
      function run() {
        try {
          const result = C.convertTimestamp(input.value);
          const sourceLabel = { seconds: '秒级时间戳', milliseconds: '毫秒级时间戳', date: '日期时间' }[result.source];
          out.set([
            '识别为：' + sourceLabel,
            '秒级时间戳：' + result.seconds,
            '毫秒级时间戳：' + result.millis,
            '本地时间：' + result.local,
            'UTC 时间：' + result.utc,
            'ISO 8601：' + result.iso,
            '星期：' + result.weekday
          ].join('\n'));
        } catch (error) {
          out.clear();
          throw error;
        }
      }
      const btn = runButton('转换', run, err);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); btn.click(); }
      });
      host.append(
        h('div', { class: 'field' },
          h('div', { class: 'field-head' },
            h('label', { class: 'field-label', for: input.id }, '时间戳或日期时间'),
            h('div', { class: 'field-tools' }, nowBtn, clearBtn)),
          input,
          h('p', { class: 'hint' }, '10 位数字按秒、11–13 位按毫秒解析；日期可写 2026-12-31 09:30:00，带 Z 或 +08:00 时按对应时区解析。')),
        h('div', { class: 'actions' }, btn),
        err,
        out.wrap,
        h('p', { class: 'tool-note' }, '本地时间使用这台设备的时区；UTC 与 ISO 时间不受时区影响。')
      );
    }
  });

  registry.push({
    id: 'uuid',
    name: 'UUID 生成',
    desc: '批量生成 RFC 4122 版本 4 的随机 UUID。',
    category: 'dev',
    icon: 'ID',
    keywords: ['uuid', 'guid', '唯一', '标识', '随机'],
    render(ui, host) {
      const count = numberOpt('生成数量', '5', { min: 1, max: 100, step: 1 });
      const upper = checkOpt('大写字母', false);
      const noHyphen = checkOpt('去掉连字符', false);
      const err = errorBox();
      const out = outputArea(ui, { label: '生成的 UUID', rows: 8, downloadName: 'uuids.txt', placeholder: '点击「生成」后显示' });
      function run() {
        let text;
        try {
          const list = C.generateUuids(Number(count.get()));
          text = list.map((id) => {
            let value = noHyphen.get() ? id.replace(/-/g, '') : id;
            if (upper.get()) value = value.toUpperCase();
            return value;
          }).join('\n');
        } catch (error) {
          out.clear();
          throw error;
        }
        out.set(text);
      }
      const btn = runButton('生成', run, err);
      const again = h('button', { type: 'button', class: 'btn', onClick: () => btn.click() }, '换一批');
      host.append(
        h('div', { class: 'options-bar' }, count.wrap, upper.wrap, noHyphen.wrap),
        h('div', { class: 'actions' }, btn, again),
        err,
        out.wrap,
        h('p', { class: 'tool-note' }, '使用密码学安全随机数生成版本 4 UUID；每次点击都会重新生成。')
      );
      safeRun(run, err);
    }
  });

  registry.push({
    id: 'password',
    name: '密码生成器',
    desc: '在本机生成高强度随机密码，可自定义长度和字符类型。',
    category: 'dev',
    icon: '钥',
    keywords: ['密码', 'password', '随机', '强密码', '生成'],
    render(ui, host) {
      const length = numberOpt('长度', '16', { min: 8, max: 128, step: 1 });
      const upper = checkOpt('大写字母 A-Z', true);
      const lower = checkOpt('小写字母 a-z', true);
      const digits = checkOpt('数字 0-9', true);
      const symbols = checkOpt('符号 !@#…', true);
      const ambiguous = checkOpt('排除易混淆字符（0 O o 1 l I）', false);
      const err = errorBox();
      const out = outputArea(ui, {
        label: '生成的密码', rows: 3, downloadName: 'password.txt',
        hint: ''
      });
      const entropyNote = h('p', { class: 'hint', hidden: true });
      out.wrap.append(entropyNote);
      const AMBIGUOUS = '0Oo1lI|';
      const SETS = [
        [upper, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
        [lower, 'abcdefghijklmnopqrstuvwxyz'],
        [digits, '0123456789'],
        [symbols, '!@#$%^&*()-_=+[]{};:,.?']
      ];
      function run() {
        entropyNote.hidden = true;
        let password;
        try {
          password = C.generatePassword({
            length: Number(length.get()),
            upper: upper.get(), lower: lower.get(), digits: digits.get(), symbols: symbols.get(),
            excludeAmbiguous: ambiguous.get()
          });
        } catch (error) {
          out.clear();
          throw error;
        }
        out.set(password);
        let pool = 0;
        for (const [enabled, chars] of SETS) {
          if (!enabled.get()) continue;
          pool += Array.from(chars).filter((ch) => !(ambiguous.get() && AMBIGUOUS.includes(ch))).length;
        }
        entropyNote.textContent = '字符池 ' + pool + ' 个字符，约 ' + Math.round(password.length * Math.log2(pool)) + ' 位熵。';
        entropyNote.hidden = false;
      }
      const btn = runButton('生成密码', run, err);
      const again = h('button', { type: 'button', class: 'btn', onClick: () => btn.click() }, '换一个');
      host.append(
        h('div', { class: 'options-bar' }, length.wrap, upper.wrap, lower.wrap, digits.wrap, symbols.wrap, ambiguous.wrap),
        h('div', { class: 'actions' }, btn, again),
        err,
        out.wrap,
        h('p', { class: 'tool-note' }, '密码使用密码学安全随机数在本机生成，不会保存或上传；请用密码管理器妥善保管。')
      );
      safeRun(run, err);
    }
  });

  registry.push({
    id: 'hash',
    name: '哈希计算',
    desc: '计算文本的 MD5 或 SHA-256 十六进制摘要，本地同步完成。',
    category: 'dev',
    icon: '#',
    keywords: ['哈希', 'md5', 'sha256', 'sha-256', '摘要', 'hash', '校验'],
    render(ui, host) {
      const algorithm = selectOpt('算法', [
        { value: 'sha256', label: 'SHA-256' },
        { value: 'md5', label: 'MD5' }
      ], 'sha256');
      simpleTool(ui, host, {
        input: { label: '输入文本', rows: 8, placeholder: '输入要计算哈希的文本…', sample: '方寸工具箱 Fangcun Toolbox' },
        options: [algorithm],
        actionLabel: '计算哈希',
        outputLabel: '哈希值（十六进制）',
        outputRows: 3,
        downloadName: 'hash.txt',
        run(text) { return algorithm.get() === 'md5' ? C.md5(text) : C.sha256(text); },
        note: '文本按 UTF-8 编码后计算，全部在浏览器本地完成。MD5 仅适合完整性校验，不要用于密码存储或安全签名。'
      });
    }
  });

  registry.push({
    id: 'qr',
    name: '二维码生成',
    desc: '把文本或网址生成二维码，可设置尺寸、容错级别与配色并下载 PNG。',
    category: 'dev',
    icon: '码',
    keywords: ['二维码', 'qrcode', 'qr', '生成', '扫码'],
    render(ui, host) {
      const input = inputField({
        label: '二维码内容', rows: 4, placeholder: '输入网址或任意文本…', sample: 'https://example.com/fangcun-toolbox'
      });
      const level = selectOpt('容错级别', [
        { value: 'L', label: 'L（约 7%）' },
        { value: 'M', label: 'M（约 15%）' },
        { value: 'Q', label: 'Q（约 25%）' },
        { value: 'H', label: 'H（约 30%）' }
      ], 'M');
      const size = selectOpt('图片尺寸', [
        { value: '160', label: '160 × 160' },
        { value: '224', label: '224 × 224' },
        { value: '288', label: '288 × 288' },
        { value: '384', label: '384 × 384' }
      ], '224');
      const fg = h('input', { type: 'color', value: '#1f1c18', 'aria-label': '前景色' });
      const bg = h('input', { type: 'color', value: '#ffffff', 'aria-label': '背景色' });
      const err = errorBox();
      const canvas = h('canvas');
      const meta = h('p', { class: 'qr-meta' }, '输入内容后点「生成二维码」。');
      const downloadBtn = h('button', { type: 'button', class: 'btn btn-small', disabled: true }, '下载 PNG');
      const stage = h('div', { class: 'qr-stage', hidden: true },
        h('div', { class: 'qr-canvas-wrap' }, canvas), meta, downloadBtn);
      let hasQr = false;
      downloadBtn.addEventListener('click', () => {
        if (!hasQr) return;
        canvas.toBlob((blob) => {
          if (blob) ui.downloadBlob('qrcode.png', blob);
          else ui.toast('导出失败，请重试', 'error');
        }, 'image/png');
      });
      function draw() {
        hasQr = false;
        downloadBtn.disabled = true;
        stage.hidden = true;
        const qr = C.qrMatrix(input.el.value, level.get());
        const target = Number(size.get());
        const quiet = 4;
        const total = qr.size + quiet * 2;
        const cell = Math.max(2, Math.floor(target / total));
        const pixels = cell * total;
        canvas.width = pixels;
        canvas.height = pixels;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('当前浏览器无法绘制二维码');
        ctx.fillStyle = bg.value;
        ctx.fillRect(0, 0, pixels, pixels);
        ctx.fillStyle = fg.value;
        for (let row = 0; row < qr.size; row++) {
          for (let col = 0; col < qr.size; col++) {
            if (qr.modules[row][col]) ctx.fillRect((col + quiet) * cell, (row + quiet) * cell, cell, cell);
          }
        }
        meta.textContent = '版本 ' + qr.version + ' · ' + qr.size + ' × ' + qr.size + ' 模块 · 导出 ' + pixels + ' × ' + pixels + ' px';
        stage.hidden = false;
        hasQr = true;
        downloadBtn.disabled = false;
      }
      const btn = runButton('生成二维码', draw, err);
      host.append(
        input.wrap,
        h('div', { class: 'options-bar' },
          level.wrap, size.wrap,
          h('div', { class: 'opt' }, h('span', { class: 'opt-label' }, '前景色'), h('div', { class: 'color-opt' }, fg)),
          h('div', { class: 'opt' }, h('span', { class: 'opt-label' }, '背景色'), h('div', { class: 'color-opt' }, bg))),
        h('div', { class: 'actions' }, btn),
        err,
        stage,
        h('p', { class: 'tool-note' }, '二维码使用开源库 qrcode.js（MIT）在本机生成，内容不会上传。扫码前请确认内容来源可信。')
      );
    }
  });

  /* ================================================================ 图片工具 */

  registry.push({
    id: 'image',
    name: '图片压缩与格式转换',
    desc: '在浏览器本地压缩、缩放图片并转换 JPEG / PNG / WebP 格式。',
    category: 'image',
    icon: '图',
    keywords: ['图片', '压缩', '格式转换', 'jpg', 'png', 'webp', '缩放', 'image', 'compress'],
    render(ui, host) {
      const fileInput = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml' });
      fileInput.id = nextId('file');
      const drop = h('label', { class: 'dropzone', for: fileInput.id },
        h('span', { class: 'dropzone-icon', 'aria-hidden': 'true' }, '⇪'),
        h('span', null, '点击选择图片，或把图片拖到这里'),
        h('small', null, '支持 PNG / JPEG / WebP / GIF / BMP / SVG · 最多 40 MB · 图片不会离开本机'));
      const format = selectOpt('输出格式', [
        { value: 'auto', label: '保持原格式' },
        { value: 'image/jpeg', label: 'JPEG' },
        { value: 'image/png', label: 'PNG' },
        { value: 'image/webp', label: 'WebP' }
      ], 'auto');
      const quality = numberOpt('质量（JPEG / WebP）', '0.8', { min: 0.1, max: 1, step: 0.05 });
      const maxEdge = numberOpt('最长边不超过（px，0 = 不缩放）', '0', { min: 0, max: 8192, step: 1 });
      quality.el.style.width = '90px';
      maxEdge.el.style.width = '150px';
      const err = errorBox();
      const pills = h('div', { class: 'pills' });
      const previewBefore = h('img', { alt: '原图预览' });
      const previewAfter = h('img', { alt: '处理后预览' });
      const metaBefore = h('div', { class: 'preview-meta' });
      const metaAfter = h('div', { class: 'preview-meta' });
      const downloadBtn = h('button', { type: 'button', class: 'btn btn-small btn-primary', disabled: true }, '下载处理后图片');
      const againBtn = h('button', { type: 'button', class: 'btn btn-small', onClick: () => fileInput.click() }, '重新选择');
      const resultBlock = h('div', { hidden: true },
        h('div', { class: 'result-head' }, h('h3', null, '处理结果'), h('div', { class: 'field-tools' }, downloadBtn, againBtn)),
        pills,
        h('div', { class: 'preview-pair' },
          h('div', { class: 'preview-card' }, h('div', { class: 'preview-title' }, '原图'), previewBefore, metaBefore),
          h('div', { class: 'preview-card' }, h('div', { class: 'preview-title' }, '处理后'), previewAfter, metaAfter)));
      let originalUrl = null;
      let resultUrl = null;
      let resultBlob = null;
      let resultName = '';
      function revokeUrls() {
        if (originalUrl) URL.revokeObjectURL(originalUrl);
        if (resultUrl) URL.revokeObjectURL(resultUrl);
        originalUrl = null;
        resultUrl = null;
      }
      function cleanup() {
        revokeUrls();
        resultBlob = null;
        resultName = '';
        resultBlock.hidden = true;
        downloadBtn.disabled = true;
        drop.removeAttribute('data-drag');
      }
      function loadImage(file) {
        return new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => resolve({ img, url });
          img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片解码失败，请换一张图片试试')); };
          img.src = url;
        });
      }
      async function process(file) {
        clearError(err);
        if (!file || !file.type || !file.type.startsWith('image/')) {
          showError(err, '请选择图片文件（PNG、JPEG、WebP 等）');
          return;
        }
        if (file.size > 40 * 1024 * 1024) {
          showError(err, '图片过大（超过 40 MB），请先压缩后再试');
          return;
        }
        cleanup();
        let loaded = null;
        try {
          loaded = await loadImage(file);
          originalUrl = loaded.url;
          const img = loaded.img;
          const width = img.naturalWidth || img.width;
          const height = img.naturalHeight || img.height;
          if (!width || !height) throw new Error('无法读取图片尺寸');
          const limit = Number(maxEdge.get());
          let targetWidth = width;
          let targetHeight = height;
          if (Number.isFinite(limit) && limit > 0 && Math.max(width, height) > limit) {
            const scale = limit / Math.max(width, height);
            targetWidth = Math.max(1, Math.round(width * scale));
            targetHeight = Math.max(1, Math.round(height * scale));
          }
          const rawQuality = Number(quality.get());
          const q = Number.isFinite(rawQuality) ? Math.min(1, Math.max(0.1, rawQuality)) : 0.8;
          let mime = format.get();
          if (mime === 'auto') {
            mime = file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/png';
          }
          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('当前浏览器无法处理图片');
          if (mime === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, targetWidth, targetHeight);
          }
          ctx.imageSmoothingEnabled = true;
          if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, mime === 'image/png' ? undefined : q));
          if (!blob) throw new Error('图片导出失败，请换一种输出格式或降低尺寸');
          const actualMime = blob.type || mime;
          resultBlob = blob;
          resultUrl = URL.createObjectURL(blob);
          const ext = actualMime === 'image/jpeg' ? 'jpg' : actualMime === 'image/webp' ? 'webp' : 'png';
          resultName = (file.name.replace(/\.[^.]+$/, '') || 'image') + '-fangcun.' + ext;
          previewBefore.src = originalUrl;
          previewAfter.src = resultUrl;
          previewBefore.alt = '原图预览：' + file.name;
          metaBefore.textContent = width + ' × ' + height + ' px · ' + formatBytes(file.size) + ' · ' + (file.type || '未知格式');
          metaAfter.textContent = targetWidth + ' × ' + targetHeight + ' px · ' + formatBytes(blob.size) + ' · ' + actualMime;
          const saved = file.size > 0 ? Math.round((1 - blob.size / file.size) * 100) : 0;
          pills.replaceChildren(
            h('span', { class: 'pill' }, '原始 ' + formatBytes(file.size)),
            h('span', { class: 'pill' }, '输出 ' + formatBytes(blob.size)),
            h('span', { class: 'pill' }, saved >= 0 ? '体积减少 ' + saved + '%' : '体积增加 ' + Math.abs(saved) + '%'),
            h('span', { class: 'pill' }, targetWidth + ' × ' + targetHeight + ' px'),
            file.type === 'image/gif' ? h('span', { class: 'pill' }, 'GIF 只保留第一帧') : null,
            (rawQuality !== q && actualMime !== 'image/png') ? h('span', { class: 'pill' }, '质量已取 ' + q) : null
          );
          resultBlock.hidden = false;
          downloadBtn.disabled = false;
        } catch (error) {
          if (loaded && loaded.url && loaded.url !== originalUrl) URL.revokeObjectURL(loaded.url);
          cleanup();
          showError(err, messageOf(error));
        }
      }
      const syncQuality = () => {
        quality.el.disabled = format.get() === 'image/png';
        quality.wrap.style.opacity = quality.el.disabled ? '0.5' : '';
      };
      format.el.addEventListener('change', syncQuality);
      syncQuality();
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (file) process(file);
        fileInput.value = '';
      });
      for (const type of ['dragenter', 'dragover']) {
        drop.addEventListener(type, (event) => { event.preventDefault(); drop.dataset.drag = 'true'; });
      }
      for (const type of ['dragleave', 'drop']) {
        drop.addEventListener(type, (event) => { event.preventDefault(); drop.removeAttribute('data-drag'); });
      }
      drop.addEventListener('drop', (event) => {
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
        if (file) process(file);
      });
      downloadBtn.addEventListener('click', () => { if (resultBlob) ui.downloadBlob(resultName, resultBlob); });
      host.append(
        drop,
        fileInput,
        h('div', { class: 'options-bar' }, format.wrap, quality.wrap, maxEdge.wrap),
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn btn-primary', onClick: () => fileInput.click() }, '选择图片'),
          h('button', {
            type: 'button', class: 'btn',
            onClick: () => { cleanup(); clearError(err); }
          }, '清空')),
        err,
        resultBlock,
        h('p', { class: 'tool-note' }, '图片不会上传：解码、缩放、压缩和格式转换全部在本机浏览器中完成。GIF 只保留第一帧；SVG 会栅格化为位图；输出 JPEG 时透明区域会填充白色。')
      );
    }
  });

  /* ================================================================ 计算工具 */

  registry.push({
    id: 'date',
    name: '日期计算',
    desc: '计算两个日期相差多少天，或推算某个日期加 / 减若干天。',
    category: 'calc',
    icon: '历',
    keywords: ['日期', '天数', '相差', '推算', 'date', '日历'],
    render(ui, host) {
      const today = todayInput();
      const mode = selectOpt('计算方式', [
        { value: 'diff', label: '两个日期相差多少天' },
        { value: 'add', label: '某个日期加 / 减若干天' }
      ], 'diff');
      function dateField(label, value) {
        const el = h('input', { class: 'input', type: 'date' });
        el.value = value;
        el.id = nextId('date');
        return { el, wrap: h('div', { class: 'opt' }, h('label', { class: 'opt-label', for: el.id }, label), el) };
      }
      const start = dateField('开始日期', today);
      const end = dateField('结束日期', plusDaysInput(today, 30));
      const base = dateField('基准日期', today);
      const amount = numberOpt('增减数量（可为负数）', '7', { step: 1 });
      const unit = selectOpt('单位', [
        { value: 'day', label: '天' },
        { value: 'week', label: '周' },
        { value: 'month', label: '月' },
        { value: 'year', label: '年' }
      ], 'day');
      const err = errorBox();
      const out = outputArea(ui, { label: '计算结果', rows: 4, downloadName: 'date.txt', placeholder: '计算结果会显示在这里' });
      const diffBar = h('div', { class: 'options-bar' }, start.wrap, end.wrap);
      const addBar = h('div', { class: 'options-bar' }, base.wrap, amount.wrap, unit.wrap);
      const sync = () => {
        const isDiff = mode.get() === 'diff';
        diffBar.hidden = !isDiff;
        addBar.hidden = isDiff;
      };
      mode.el.addEventListener('change', sync);
      sync();
      function run() {
        let text;
        try {
          if (mode.get() === 'diff') {
            const result = C.dateDiff(start.el.value, end.el.value);
            text = [
              '共相差 ' + Math.abs(result.days) + ' 天' + (result.swapped ? '（结束日期早于开始日期）' : ''),
              '约 ' + result.weeks + ' 周',
              '按日历：' + result.breakdown.years + ' 年 ' + result.breakdown.months + ' 个月 ' + result.breakdown.days + ' 天',
              '开始：' + start.el.value + '　结束：' + end.el.value
            ].join('\n');
          } else {
            const raw = amount.get();
            if (raw === '') throw new Error('请输入增减数量');
            const result = C.dateAdd(base.el.value, Number(raw), unit.get());
            text = ['结果日期：' + result.date, '星期：' + result.weekday].join('\n');
          }
        } catch (error) {
          out.clear();
          throw error;
        }
        out.set(text);
      }
      const btn = runButton('计算', run, err);
      host.append(
        h('div', { class: 'options-bar' }, mode.wrap),
        diffBar,
        addBar,
        h('div', { class: 'actions' }, btn),
        err,
        out.wrap,
        h('p', { class: 'tool-note' }, '按日历日计算：天 / 周为精确天数，月 / 年按日历推算，目标月没有该日时取当月最后一天（如 1 月 31 日加 1 个月为 2 月最后一天）；不受时区和夏令时影响。')
      );
    }
  });

  registry.push({
    id: 'loan',
    name: '贷款计算',
    desc: '按等额本息或等额本金计算月供、总利息与完整还款明细。',
    category: 'calc',
    icon: '贷',
    keywords: ['贷款', '房贷', '月供', '利息', '等额本息', '等额本金', 'loan', 'mortgage'],
    render(ui, host) {
      const amount = textOpt('贷款金额（元）', '1000000', { inputmode: 'decimal', wide: true });
      const rate = textOpt('年利率（%）', '4.9', { inputmode: 'decimal' });
      const years = textOpt('期限（年）', '30', { inputmode: 'numeric' });
      const method = selectOpt('还款方式', [
        { value: 'equal-installment', label: '等额本息（每月还款相同）' },
        { value: 'equal-principal', label: '等额本金（每月本金相同）' }
      ], 'equal-installment');
      const err = errorBox();
      const summary = h('div', { class: 'summary-grid' });
      const tableWrap = h('div', { class: 'table-wrap' });
      const copyBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', disabled: true }, '复制汇总');
      const csvBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', disabled: true }, '下载明细 CSV');
      const resultBlock = h('div', { hidden: true },
        h('div', { class: 'result-head' }, h('h3', null, '计算结果'), h('div', { class: 'field-tools' }, copyBtn, csvBtn)),
        summary,
        h('div', { class: 'result-head' }, h('h3', null, '还款明细'), null),
        tableWrap);
      let last = null;
      const money = (value) => Number(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      function parseNumber(option, label) {
        const raw = option.get().replace(/,/g, '');
        if (raw === '') throw new Error('请输入' + label);
        const value = Number(raw);
        if (!Number.isFinite(value)) throw new Error(label + '格式不正确');
        return value;
      }
      function summaryText(res) {
        const isInstallment = res.method === 'equal-installment';
        return [
          '贷款本金：' + money(res.principal) + ' 元',
          '年利率：' + res.annualRate + '%',
          '期限：' + res.years + ' 年（' + res.months + ' 期）',
          '还款方式：' + (isInstallment ? '等额本息' : '等额本金'),
          isInstallment ? '每月还款：' + money(res.monthlyPayment) + ' 元' : '首月还款：' + money(res.firstPayment) + ' 元',
          isInstallment ? null : '末月还款：' + money(res.lastPayment) + ' 元',
          '支付利息合计：' + money(res.totalInterest) + ' 元',
          '还款总额：' + money(res.totalRepayment) + ' 元'
        ].filter(Boolean).join('\n');
      }
      function csvText(res) {
        const rows = [['期数', '月供', '本金', '利息', '剩余本金']];
        for (const row of res.schedule) {
          rows.push([row.month, row.payment.toFixed(2), row.principal.toFixed(2), row.interest.toFixed(2), row.remaining.toFixed(2)]);
        }
        return rows.map((row) => row.join(',')).join('\n');
      }
      function run() {
        last = null;
        resultBlock.hidden = true;
        copyBtn.disabled = true;
        csvBtn.disabled = true;
        summary.replaceChildren();
        tableWrap.replaceChildren();
        const principal = parseNumber(amount, '贷款金额');
        const annualRate = parseNumber(rate, '年利率');
        const yearsValue = parseNumber(years, '贷款期限');
        const res = C.loanCalc({ principal, annualRate, years: yearsValue, method: method.get() });
        last = res;
        const isInstallment = res.method === 'equal-installment';
        const cards = [
          ['贷款本金', money(res.principal) + ' 元'],
          [isInstallment ? '每月还款' : '首月还款', money(isInstallment ? res.monthlyPayment : res.firstPayment) + ' 元']
        ];
        if (!isInstallment) cards.push(['末月还款', money(res.lastPayment) + ' 元']);
        cards.push(
          ['支付利息合计', money(res.totalInterest) + ' 元'],
          ['还款总额', money(res.totalRepayment) + ' 元'],
          ['还款期数', res.months + ' 期（' + res.years + ' 年）']
        );
        summary.replaceChildren(...cards.map(([label, value]) => h('div', { class: 'stat' },
          h('span', { class: 'stat-value', style: 'font-size: 19px' }, value),
          h('span', { class: 'stat-label' }, label))));
        const head = h('thead', null, h('tr', null, ['期数', '月供（元）', '本金（元）', '利息（元）', '剩余本金（元）'].map((title) => h('th', { scope: 'col' }, title))));
        const body = h('tbody', null, res.schedule.map((row) => h('tr', null,
          h('td', null, row.month),
          h('td', null, money(row.payment)),
          h('td', null, money(row.principal)),
          h('td', null, money(row.interest)),
          h('td', null, money(row.remaining)))));
        tableWrap.replaceChildren(h('table', { class: 'schedule' }, head, body));
        resultBlock.hidden = false;
        copyBtn.disabled = false;
        csvBtn.disabled = false;
      }
      copyBtn.addEventListener('click', () => { if (last) ui.copy(summaryText(last), '已复制汇总'); });
      csvBtn.addEventListener('click', () => {
        if (last) ui.download('loan-schedule.csv', '\uFEFF' + csvText(last));
      });
      const btn = runButton('计算', run, err);
      host.append(
        h('div', { class: 'options-bar' }, amount.wrap, rate.wrap, years.wrap, method.wrap),
        h('div', { class: 'actions' }, btn),
        err,
        resultBlock,
        h('p', { class: 'tool-note' }, '按等额本息 / 等额本金的通用公式计算，金额四舍五入到分，最后一期会调整尾差；结果仅供参考，以贷款机构实际还款计划为准。')
      );
      safeRun(run, err);
    }
  });

  registry.push({
    id: 'idcard',
    name: '身份证号校验',
    desc: '按 GB 11643 校验 18 位身份证校验码，解析出生日期、性别、年龄与省份。',
    category: 'calc',
    icon: '证',
    keywords: ['身份证', '校验', '校验码', 'idcard', '出生日期', '性别'],
    render(ui, host) {
      const input = h('input', {
        class: 'input input-wide', type: 'text', placeholder: '输入 18 位或 15 位身份证号', autocomplete: 'off', spellcheck: 'false', maxlength: '24'
      });
      input.id = nextId('idcard');
      const err = errorBox();
      const badge = h('span', { class: 'badge' });
      const kv = h('dl', { class: 'kv' });
      const copyBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', disabled: true }, '复制结果');
      const resultBlock = h('div', { hidden: true },
        h('div', { class: 'result-head' }, h('h3', null, '校验结果'), h('div', { class: 'field-tools' }, badge, copyBtn)),
        kv);
      let lastText = '';
      const row = (key, value) => h('div', { class: 'kv-row' }, h('dt', { class: 'kv-key' }, key), h('dd', { class: 'kv-val' }, value));
      function run() {
        lastText = '';
        copyBtn.disabled = true;
        resultBlock.hidden = true;
        const result = C.checkIdCard(input.value);
        if (!result.valid) {
          badge.className = 'badge badge-err';
          badge.textContent = '✕ 无效：' + result.reason;
          kv.replaceChildren(row('校验结果', '未通过（' + result.reason + '）'));
          lastText = '校验未通过：' + result.reason;
        } else {
          badge.className = 'badge badge-ok';
          badge.textContent = '✓ 校验通过';
          kv.replaceChildren(
            row('出生日期', result.birthDate),
            row('性别', result.gender),
            row('年龄', result.age + ' 岁'),
            row('地区', result.province + '（按前两位地区码）'));
          lastText = ['校验结果：通过', '出生日期：' + result.birthDate, '性别：' + result.gender, '年龄：' + result.age + ' 岁', '地区：' + result.province].join('\n');
        }
        copyBtn.disabled = false;
        resultBlock.hidden = false;
      }
      const sampleBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { input.value = '11010519491231002X'; safeRun(run, err); input.focus(); }
      }, '填入示例');
      const clearBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { input.value = ''; resultBlock.hidden = true; clearError(err); input.focus(); }
      }, '清空');
      copyBtn.addEventListener('click', () => { if (lastText) ui.copy(lastText, '已复制校验结果'); });
      const btn = runButton('校验', run, err);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); btn.click(); }
      });
      host.append(
        h('div', { class: 'field' },
          h('div', { class: 'field-head' },
            h('label', { class: 'field-label', for: input.id }, '身份证号'),
            h('div', { class: 'field-tools' }, sampleBtn, clearBtn)),
          input,
          h('p', { class: 'hint' }, '支持 18 位（含校验码）与 15 位旧号码；校验码算错的 18 位号码会被判为无效。')),
        h('div', { class: 'actions' }, btn),
        err,
        resultBlock,
        h('p', { class: 'tool-note' }, '校验完全在本机进行，不会保存或上传号码。地区仅按前两位省份码判断；18 位号码校验码正确不代表号码真实存在。')
      );
    }
  });

  registry.push({
    id: 'random',
    name: '随机抽签与分组',
    desc: '从名单中随机抽取，或把名单随机分成若干组。',
    category: 'calc',
    icon: '抽',
    keywords: ['随机', '抽签', '抽奖', '分组', '分组抽签', 'random', 'draw', 'group'],
    render(ui, host) {
      const input = inputField({
        label: '候选列表（每行一个）', rows: 8, placeholder: '每行写一个名字或选项…', sample: SAMPLE.random
      });
      const mode = selectOpt('模式', [
        { value: 'draw', label: '抽签（随机抽取）' },
        { value: 'group', label: '分组（随机均分）' }
      ], 'draw');
      const drawCount = numberOpt('抽取数量', '1', { min: 1, step: 1 });
      const groupBy = selectOpt('分组依据', [
        { value: 'groups', label: '按组数' },
        { value: 'perGroup', label: '按每组人数' }
      ], 'groups');
      const groupCount = numberOpt('组数', '2', { min: 1, step: 1 });
      const perGroup = numberOpt('每组人数', '2', { min: 1, step: 1 });
      const err = errorBox();
      const out = outputArea(ui, { label: '结果', rows: 10, downloadName: 'random-result.txt', placeholder: '点击「随机抽取 / 分组」后显示' });
      const rng = secureRng();
      const sync = () => {
        const draw = mode.get() === 'draw';
        drawCount.wrap.hidden = !draw;
        groupBy.wrap.hidden = draw;
        groupCount.wrap.hidden = draw || groupBy.get() !== 'groups';
        perGroup.wrap.hidden = draw || groupBy.get() !== 'perGroup';
      };
      mode.el.addEventListener('change', sync);
      groupBy.el.addEventListener('change', sync);
      sync();
      function run() {
        const items = input.el.value.split(/\r\n|\r|\n/).map((line) => line.trim()).filter(Boolean);
        if (!items.length) throw new Error('请先输入候选列表（每行一个）');
        let text;
        try {
          if (mode.get() === 'draw') {
            const picked = C.randomDraw(items, Number(drawCount.get()), rng);
            text = ['从 ' + items.length + ' 个候选中抽取 ' + picked.length + ' 个：', ...picked.map((item, index) => (index + 1) + '. ' + item)].join('\n');
          } else {
            const options = groupBy.get() === 'groups' ? { groups: Number(groupCount.get()) } : { perGroup: Number(perGroup.get()) };
            const groups = C.randomGroup(items, options, rng);
            text = ['共 ' + items.length + ' 个候选，分为 ' + groups.length + ' 组：', '']
              .concat(groups.map((group, index) => '第 ' + (index + 1) + ' 组（' + group.length + ' 人）：\n' + group.map((item) => '· ' + item).join('\n')))
              .join('\n');
          }
        } catch (error) {
          out.clear();
          throw error;
        }
        out.set(text);
      }
      const btn = runButton('随机抽取 / 分组', run, err);
      host.append(
        input.wrap,
        h('div', { class: 'options-bar' }, mode.wrap, drawCount.wrap, groupBy.wrap, groupCount.wrap, perGroup.wrap),
        h('div', { class: 'actions' }, btn),
        err,
        out.wrap,
        h('p', { class: 'tool-note' }, '使用密码学安全随机数在本机洗牌，结果不可预测且不会上传；重复点击会重新抽取。分组时若不整除，各组人数最多相差 1。')
      );
    }
  });

  /* ================================================================ v1.1 新增工具 */

  registry.push({
    id: 'regex',
    name: '正则表达式测试',
    desc: '测试正则匹配与替换，高亮匹配内容并列出位置与分组。',
    category: 'dev',
    icon: '.*',
    keywords: ['正则', 'regex', 'regexp', '匹配', '替换', '分组'],
    render(ui, host) {
      const pattern = h('input', {
        class: 'input input-full', type: 'text', placeholder: '例如 \\d+ 或 [\\w.]+@[\\w.]+\\.\\w+', autocomplete: 'off', spellcheck: 'false'
      });
      pattern.value = '\\d+';
      pattern.id = nextId('regex');
      const flagDefs = [
        ['g', 'g 全局', true], ['i', 'i 忽略大小写', false], ['m', 'm 多行', false], ['s', 's 点匹配换行', false], ['u', 'u Unicode', false]
      ];
      const flags = flagDefs.map(([key, label, checked]) => [key, checkOpt(label, checked)]);
      const text = makeTextarea({ rows: 8, placeholder: '输入要测试的文本…', value: '订单 20261231，电话 13812345678，金额 99.50' });
      text.id = nextId('regex-text');
      const replacement = h('input', {
        class: 'input input-full', type: 'text', placeholder: '替换为…（支持 $1、$<name>；留空则删除匹配）', autocomplete: 'off', spellcheck: 'false'
      });
      replacement.id = nextId('regex-rep');
      const err = errorBox();
      const summary = h('p', { class: 'diff-summary', hidden: true });
      const highlight = h('div', { class: 'diff-view regex-view', hidden: true });
      const matchesList = h('ol', { class: 'match-list', hidden: true });
      const out = outputArea(ui, { label: '替换结果', rows: 6, downloadName: 'replaced.txt', placeholder: '点击「替换」后显示结果' });

      function currentFlags() {
        return flags.filter(([, option]) => option.get()).map(([key]) => key).join('');
      }
      function resetResult() {
        summary.hidden = true;
        highlight.hidden = true;
        matchesList.hidden = true;
        matchesList.replaceChildren();
      }
      function runTest() {
        resetResult();
        const result = C.regexTest(pattern.value, currentFlags(), text.value);
        const nodes = [];
        let cursor = 0;
        for (const match of result.matches) {
          if (match.value === '') continue;
          if (match.index > cursor) nodes.push(document.createTextNode(text.value.slice(cursor, match.index)));
          nodes.push(h('mark', { class: 'regex-mark' }, match.value));
          cursor = match.index + match.value.length;
        }
        if (cursor < text.value.length) nodes.push(document.createTextNode(text.value.slice(cursor)));
        if (!nodes.length) nodes.push(document.createTextNode(text.value === '' ? '（文本为空）' : '（没有高亮的匹配）'));
        highlight.replaceChildren(...nodes);
        highlight.hidden = false;
        summary.hidden = false;
        summary.textContent = result.truncated
          ? '匹配超过 ' + result.matches.length + ' 个，仅显示前 ' + result.matches.length + ' 个（请收窄范围）。'
          : '共 ' + result.count + ' 个匹配。';
        if (result.matches.length) {
          result.matches.slice(0, 200).forEach((match) => {
            const groups = match.groups.length
              ? ' 分组：' + match.groups.map((group) => (group === null ? '未匹配' : '“' + group + '”')).join('、')
              : '';
            matchesList.append(h('li', null,
              h('code', null, match.value === '' ? '（空匹配）' : match.value),
              h('span', { class: 'match-index' }, '位置 ' + match.index + groups)));
          });
          if (result.matches.length > 200) matchesList.append(h('li', { class: 'match-more' }, '仅列出前 200 个匹配…'));
          matchesList.hidden = false;
        }
      }
      function runReplace() {
        let value;
        try {
          value = C.regexReplace(pattern.value, currentFlags(), text.value, replacement.value);
        } catch (error) {
          out.clear();
          throw error;
        }
        out.set(value);
      }
      const testBtn = runButton('测试匹配', runTest, err);
      const replaceBtn = runButton('替换', runReplace, err);
      const textClear = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { text.value = ''; resetResult(); clearError(err); text.focus(); }
      }, '清空');
      host.append(
        h('div', { class: 'field' },
          h('div', { class: 'field-head' }, h('label', { class: 'field-label', for: pattern.id }, '正则表达式')),
          pattern),
        h('div', { class: 'options-bar' }, flags.map(([, option]) => option.wrap)),
        h('div', { class: 'field' },
          h('div', { class: 'field-head' },
            h('label', { class: 'field-label', for: text.id }, '测试文本'),
            h('div', { class: 'field-tools' }, textClear)),
          text),
        h('div', { class: 'field' },
          h('div', { class: 'field-head' }, h('label', { class: 'field-label', for: replacement.id }, '替换为（可选）')),
          replacement),
        h('div', { class: 'actions' }, testBtn, replaceBtn),
        err,
        summary,
        highlight,
        matchesList,
        out.wrap,
        h('p', { class: 'tool-note' }, '只在本机测试，不上传正则或文本；文本上限 200,000 字符，最多显示 5,000 个匹配。复杂正则（如嵌套量词）在大文本上可能较慢，请留意。')
      );
    }
  });

  registry.push({
    id: 'radix',
    name: '进制转换',
    desc: '在 2–36 进制之间转换整数，大整数不丢精度。',
    category: 'dev',
    icon: '10',
    keywords: ['进制', '二进制', '十六进制', 'radix', 'base', '转换'],
    render(ui, host) {
      const value = h('input', {
        class: 'input input-wide', type: 'text', placeholder: '例如 255、ff、0x10 或 1010', autocomplete: 'off', spellcheck: 'false'
      });
      value.value = '255';
      value.id = nextId('radix');
      const fromBase = selectOpt('原进制', [
        { value: '2', label: '二进制 (2)' }, { value: '8', label: '八进制 (8)' }, { value: '10', label: '十进制 (10)' },
        { value: '16', label: '十六进制 (16)' }, { value: '36', label: '三十六进制 (36)' }
      ], '10');
      const customBase = numberOpt('自定义目标进制（2–36）', '16', { min: 2, max: 36, step: 1 });
      const upper = checkOpt('输出使用大写字母', false);
      const err = errorBox();
      const out = outputArea(ui, { label: '转换结果', rows: 8, downloadName: 'radix.txt', placeholder: '转换结果会显示在这里' });
      const sampleBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { value.value = '255'; fromBase.el.value = '10'; safeRun(run, err); value.focus(); }
      }, '填入示例');
      const clearBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { value.value = ''; out.clear(); clearError(err); value.focus(); }
      }, '清空');
      function run() {
        let text;
        try {
          const base = Number(fromBase.get());
          const options = { uppercase: upper.get() };
          const table = C.radixTable(value.value, base, options);
          const lines = [
            '二进制 (2)：' + table[2],
            '八进制 (8)：' + table[8],
            '十进制 (10)：' + table[10],
            '十六进制 (16)：' + table[16],
            '三十二进制 (32)：' + table[32],
            '三十六进制 (36)：' + table[36]
          ];
          const rawTarget = customBase.get();
          if (rawTarget !== '') {
            const target = Number(rawTarget);
            if (![2, 8, 10, 16, 32, 36].includes(target)) {
              lines.push('自定义进制 (' + target + ')：' + C.convertBase(value.value, base, target, options));
            }
          }
          text = lines.join('\n');
        } catch (error) {
          out.clear();
          throw error;
        }
        out.set(text);
      }
      const btn = runButton('转换', run, err);
      value.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); btn.click(); } });
      host.append(
        h('div', { class: 'field' },
          h('div', { class: 'field-head' },
            h('label', { class: 'field-label', for: value.id }, '数字'),
            h('div', { class: 'field-tools' }, sampleBtn, clearBtn)),
          value,
          h('p', { class: 'hint' }, '支持 0x / 0b / 0o 前缀、下划线与空格分隔；使用 BigInt 计算，任意长度的整数都不丢精度。')),
        h('div', { class: 'options-bar' }, fromBase.wrap, customBase.wrap, upper.wrap),
        h('div', { class: 'actions' }, btn),
        err,
        out.wrap,
        h('p', { class: 'tool-note' }, '只支持整数；负数请以 - 开头。所有计算都在本机完成。')
      );
      safeRun(run, err);
    }
  });

  registry.push({
    id: 'color',
    name: '颜色转换',
    desc: 'HEX、RGB、HSL 互转，并给出相对亮度与 WCAG 对比度。',
    category: 'dev',
    icon: '色',
    keywords: ['颜色', 'color', 'hex', 'rgb', 'hsl', '对比度', '调色'],
    render(ui, host) {
      const input = h('input', {
        class: 'input input-wide', type: 'text', placeholder: '例如 #c8502e、rgb(200, 80, 46) 或 hsl(15, 58%, 48%)', autocomplete: 'off', spellcheck: 'false'
      });
      input.value = '#c8502e';
      input.id = nextId('color');
      const picker = h('input', { type: 'color', value: '#c8502e', 'aria-label': '用取色器选择颜色' });
      picker.id = nextId('picker');
      const err = errorBox();
      const swatch = h('div', { class: 'color-swatch', 'aria-hidden': 'true' });
      const out = outputArea(ui, { label: '颜色值', rows: 9, downloadName: 'color.txt', placeholder: '转换结果会显示在这里' });
      const sampleBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { input.value = '#c8502e'; safeRun(run, err); input.focus(); }
      }, '填入示例');
      const clearBtn = h('button', {
        type: 'button', class: 'btn btn-ghost btn-small',
        onClick: () => { input.value = ''; out.clear(); swatch.style.background = ''; clearError(err); input.focus(); }
      }, '清空');
      function run() {
        let info;
        try {
          info = C.colorFormats(input.value.trim());
        } catch (error) {
          out.clear();
          swatch.style.background = '';
          throw error;
        }
        swatch.style.background = info.hex;
        picker.value = info.hex;
        out.set([
          'HEX：' + info.hex,
          'HEX（含透明度）：' + info.hex8,
          'RGB：' + info.rgb,
          'RGBA：' + info.rgba,
          'HSL：' + info.hsl,
          'HSLA：' + info.hsla,
          '相对亮度：' + info.luminance,
          '与白色对比度：' + info.whiteContrast + ' : 1',
          '与黑色对比度：' + info.blackContrast + ' : 1'
        ].join('\n'));
      }
      picker.addEventListener('input', () => { input.value = picker.value; safeRun(run, err); });
      const btn = runButton('转换', run, err);
      input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); btn.click(); } });
      host.append(
        h('div', { class: 'field' },
          h('div', { class: 'field-head' },
            h('label', { class: 'field-label', for: input.id }, '颜色值'),
            h('div', { class: 'field-tools' },
              h('label', { class: 'opt-label', for: picker.id }, '取色器'), picker, sampleBtn, clearBtn)),
          input),
        h('div', { class: 'actions' }, btn),
        err,
        h('div', { class: 'result-block' },
          h('div', { class: 'result-head' }, h('h3', null, '颜色预览'), null),
          swatch),
        out.wrap,
        h('p', { class: 'tool-note' }, '支持 #rgb、#rgba、#rrggbb、#rrggbbaa、rgb()/rgba()、hsl()/hsla()；相对亮度与对比度按 WCAG 公式计算，选定文字颜色时可参考（正文建议 ≥ 4.5 : 1）。')
      );
      safeRun(run, err);
    }
  });

  registry.push({
    id: 'jwt',
    name: 'JWT 解码',
    desc: '解码 JWT 的 Header 与 Payload，查看签发、过期时间与状态。',
    category: 'dev',
    icon: 'JWT',
    keywords: ['jwt', 'token', 'jws', '解码', '令牌', 'base64url'],
    render(ui, host) {
      const input = inputField({ label: 'JWT 令牌', rows: 4, placeholder: '粘贴 JWT（header.payload.signature）…', sample: SAMPLE.jwt });
      const err = errorBox();
      const status = h('div', { class: 'result-head', hidden: true }, h('h3', null, '令牌状态'));
      const badge = h('span', { class: 'badge' });
      status.append(badge);
      const out = outputArea(ui, { label: '解码结果', rows: 14, downloadName: 'jwt-decoded.txt', placeholder: '解码结果会显示在这里' });
      function run() {
        let result;
        try {
          result = C.decodeJwt(input.el.value);
        } catch (error) {
          out.clear();
          status.hidden = true;
          throw error;
        }
        const lines = [
          'Header：',
          JSON.stringify(result.header, null, 2),
          '',
          'Payload：',
          JSON.stringify(result.payload, null, 2),
          '',
          '签名：' + (result.signature || '（空）'),
          '',
          '算法：' + (result.algorithm || '未声明') + '　类型：' + (result.type || '未声明')
        ];
        if (result.expiresAt !== null) {
          lines.push('过期时间：' + C.formatTimestamp(result.expiresAt * 1000, 'local') + '（本地时间）' + (result.expired ? '　已过期' : '　未过期'));
        }
        if (result.issuedAt !== null) lines.push('签发时间：' + C.formatTimestamp(result.issuedAt * 1000, 'local') + '（本地时间）');
        if (result.notBefore !== null) lines.push('生效时间：' + C.formatTimestamp(result.notBefore * 1000, 'local') + '（本地时间）' + (result.notYetValid ? '　尚未生效' : ''));
        out.set(lines.join('\n'));
        if (result.expired) {
          badge.className = 'badge badge-err';
          badge.textContent = '✕ 已过期';
        } else if (result.notYetValid) {
          badge.className = 'badge badge-err';
          badge.textContent = '✕ 尚未生效';
        } else if (result.expiresAt !== null) {
          badge.className = 'badge badge-ok';
          badge.textContent = '✓ 在有效期内';
        } else {
          badge.className = 'badge badge-neutral';
          badge.textContent = '未设置过期时间';
        }
        status.hidden = false;
      }
      const btn = runButton('解码', run, err);
      host.append(
        input.wrap,
        h('div', { class: 'actions' }, btn),
        err,
        status,
        out.wrap,
        h('p', { class: 'tool-note' }, '仅解码，不验证签名，也不能判断令牌是否被篡改；过期时间来自令牌自带的 exp 声明。请勿把真实登录令牌粘贴到不受信任的页面。')
      );
    }
  });

  registry.push({
    id: 'csv',
    name: 'CSV 转 JSON / Markdown',
    desc: '解析 CSV（支持引号、换行与多种分隔符），转换为 JSON 或 Markdown 表格。',
    category: 'text',
    icon: 'CSV',
    keywords: ['csv', 'json', 'markdown', '表格', '转换', 'tsv'],
    render(ui, host) {
      const format = selectOpt('输出格式', [
        { value: 'json', label: 'JSON' }, { value: 'markdown', label: 'Markdown 表格' }
      ], 'json');
      const delimiter = selectOpt('分隔符', [
        { value: 'auto', label: '自动识别' }, { value: ',', label: '逗号 ,' }, { value: ';', label: '分号 ;' },
        { value: '\t', label: 'Tab' }, { value: '|', label: '竖线 |' }
      ], 'auto');
      const header = checkOpt('首行作为表头', true);
      const info = h('p', { class: 'hint', hidden: true });
      const tool = simpleTool(ui, host, {
        input: { label: 'CSV 内容', rows: 10, placeholder: '粘贴 CSV 内容…', sample: SAMPLE.csv },
        options: [format, delimiter, header],
        actionLabel: '转换',
        outputLabel: '转换结果',
        outputRows: 10,
        downloadName: () => (format.get() === 'json' ? 'data.json' : 'table.md'),
        run(text) {
          info.hidden = true;
          const options = { delimiter: delimiter.get(), header: header.get() };
          const result = format.get() === 'json' ? C.csvToJson(text, options) : C.csvToMarkdown(text, options);
          info.textContent = '共 ' + result.rows + ' 行 × ' + result.columns + ' 列（' + (format.get() === 'json' ? 'JSON' : 'Markdown') + '）。';
          info.hidden = false;
          return result.text;
        },
        note: '按 RFC 4180 风格解析：支持引号包裹、引号内逗号与换行、"" 转义、BOM 与 CRLF；表头为空或重复时会自动命名为「列N」/追加 _2。所有处理都在本机完成。'
      });
      tool.out.wrap.after(info);
    }
  });

  registry.push({
    id: 'units',
    name: '单位换算',
    desc: '长度、重量、温度、面积、体积、速度、存储与时间的常用单位换算。',
    category: 'calc',
    icon: '换',
    keywords: ['单位', '换算', 'km', 'kg', '温度', '面积', '体积', '速度', '存储', 'unit'],
    render(ui, host) {
      const categories = C.UNIT_CATEGORIES;
      const PRESET = {
        length: ['km', 'm'], weight: ['kg', 'g'], temperature: ['c', 'f'], area: ['m2', 'mu'],
        volume: ['l', 'ml'], speed: ['kmh', 'ms'], data: ['GB', 'MB'], time: ['h', 'min']
      };
      const category = selectOpt('类别', categories.map((item) => ({ value: item.id, label: item.label })), 'length');
      const value = h('input', {
        class: 'input input-num', type: 'text', inputmode: 'decimal', placeholder: '数值', autocomplete: 'off'
      });
      value.value = '1';
      value.id = nextId('unit-value');
      const from = selectOpt('从', [], 'km');
      const to = selectOpt('到', [], 'm');
      function fillUnits() {
        const current = categories.find((item) => item.id === category.get()) || categories[0];
        const oldFrom = from.el.value;
        const oldTo = to.el.value;
        from.el.replaceChildren(...current.units.map((unit) => h('option', { value: unit.id }, unit.label)));
        to.el.replaceChildren(...current.units.map((unit) => h('option', { value: unit.id }, unit.label)));
        const has = (id) => current.units.some((unit) => unit.id === id);
        const preset = PRESET[current.id] || [current.units[0].id, current.units[1].id];
        from.el.value = has(oldFrom) ? oldFrom : preset[0];
        to.el.value = has(oldTo) ? oldTo : preset[1];
      }
      const err = errorBox();
      const out = outputArea(ui, { label: '换算结果', rows: 10, downloadName: 'units.txt', placeholder: '换算结果会显示在这里' });
      function run() {
        let text;
        try {
          const raw = value.value.trim().replace(/,/g, '');
          if (raw === '') throw new Error('请输入数值');
          const number = Number(raw);
          if (!Number.isFinite(number)) throw new Error('请输入有效的数值');
          const categoryId = category.get();
          const current = categories.find((item) => item.id === categoryId);
          if (!current) throw new Error('请选择有效的换算类别');
          const fromUnit = current.units.find((unit) => unit.id === from.get());
          const toUnit = current.units.find((unit) => unit.id === to.get());
          if (!fromUnit || !toUnit) throw new Error('请选择有效的单位');
          const converted = C.convertUnit(number, categoryId, fromUnit.id, toUnit.id);
          const all = C.convertAll(number, categoryId, fromUnit.id);
          text = [
            formatUnitNumber(number) + ' ' + fromUnit.label + ' = ' + formatUnitNumber(converted) + ' ' + toUnit.label,
            '',
            '同类别换算：',
            ...all.map((item) => '  ' + formatUnitNumber(item.value) + ' ' + item.label)
          ].join('\n');
        } catch (error) {
          out.clear();
          throw error;
        }
        out.set(text);
      }
      const btn = runButton('换算', run, err);
      category.el.addEventListener('change', () => { fillUnits(); safeRun(run, err); });
      from.el.addEventListener('change', () => safeRun(run, err));
      to.el.addEventListener('change', () => safeRun(run, err));
      value.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); btn.click(); } });
      fillUnits();
      host.append(
        h('div', { class: 'options-bar' },
          category.wrap,
          h('div', { class: 'opt' }, h('label', { class: 'opt-label', for: value.id }, '数值'), value),
          from.wrap, to.wrap),
        h('div', { class: 'actions' }, btn),
        err,
        out.wrap,
        h('p', { class: 'tool-note' }, '换算系数：长度 / 重量以国际单位制为准，1 斤 = 500 克、1 两 = 50 克、1 亩 = 2000/3 平方米；数据存储按 1 KB = 1024 B；温度为仿射换算。结果按 10 位有效数字显示。')
      );
      safeRun(run, err);
    }
  });

  registry.push({
    id: 'watermark',
    name: '图片加水印',
    desc: '给图片加上文字水印，可选位置、平铺、字号、颜色与透明度，导出 PNG / JPEG。',
    category: 'image',
    icon: '印',
    keywords: ['水印', '图片', 'watermark', '版权', '标记'],
    render(ui, host) {
      const POSITION_LABELS = {
        'bottom-right': '右下角', 'bottom-left': '左下角', 'top-right': '右上角',
        'top-left': '左上角', center: '居中', tile: '平铺'
      };
      const fileInput = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp' });
      fileInput.id = nextId('wm-file');
      const drop = h('label', { class: 'dropzone', for: fileInput.id },
        h('span', { class: 'dropzone-icon', 'aria-hidden': 'true' }, '⇪'),
        h('span', null, '点击选择图片，或把图片拖到这里'),
        h('small', null, '支持 PNG / JPEG / WebP / GIF / BMP · 最多 40 MB · 图片不会离开本机'));
      const wmText = textOpt('水印文字', '方寸工具箱', { placeholder: '输入水印文字', wide: true });
      const position = selectOpt('位置', [
        { value: 'bottom-right', label: '右下角' }, { value: 'bottom-left', label: '左下角' },
        { value: 'top-right', label: '右上角' }, { value: 'top-left', label: '左上角' },
        { value: 'center', label: '居中' }, { value: 'tile', label: '平铺（斜向重复）' }
      ], 'bottom-right');
      const scale = numberOpt('字号（占图片短边 %）', '5', { min: 1, max: 20, step: 1 });
      const color = h('input', { type: 'color', value: '#ffffff', 'aria-label': '水印颜色' });
      color.id = nextId('wm-color');
      const opacity = numberOpt('不透明度', '0.7', { min: 0.1, max: 1, step: 0.05 });
      const format = selectOpt('输出格式', [
        { value: 'image/png', label: 'PNG' }, { value: 'image/jpeg', label: 'JPEG' }
      ], 'image/png');
      const err = errorBox();
      const sourceInfo = h('p', { class: 'hint', hidden: true });
      const applyBtn = h('button', { type: 'button', class: 'btn btn-primary', disabled: true }, '添加水印');
      const clearBtn = h('button', { type: 'button', class: 'btn' }, '清空');
      const pills = h('div', { class: 'pills' });
      const previewBefore = h('img', { alt: '原图预览' });
      const previewAfter = h('img', { alt: '加水印后的预览' });
      const metaBefore = h('div', { class: 'preview-meta' });
      const metaAfter = h('div', { class: 'preview-meta' });
      const downloadBtn = h('button', { type: 'button', class: 'btn btn-small btn-primary', disabled: true }, '下载加水印图片');
      const resultBlock = h('div', { hidden: true },
        h('div', { class: 'result-head' }, h('h3', null, '处理结果'), h('div', { class: 'field-tools' }, downloadBtn)),
        pills,
        h('div', { class: 'preview-pair' },
          h('div', { class: 'preview-card' }, h('div', { class: 'preview-title' }, '原图'), previewBefore, metaBefore),
          h('div', { class: 'preview-card' }, h('div', { class: 'preview-title' }, '加水印后'), previewAfter, metaAfter)));
      let source = null;
      let originalUrl = null;
      let resultUrl = null;
      let resultBlob = null;
      let resultName = '';

      function revoke() {
        if (originalUrl) URL.revokeObjectURL(originalUrl);
        if (resultUrl) URL.revokeObjectURL(resultUrl);
        originalUrl = null;
        resultUrl = null;
      }
      function cleanup() {
        revoke();
        source = null;
        resultBlob = null;
        resultName = '';
        resultBlock.hidden = true;
        downloadBtn.disabled = true;
        applyBtn.disabled = true;
        sourceInfo.hidden = true;
        sourceInfo.textContent = '';
        previewBefore.removeAttribute('src');
        previewAfter.removeAttribute('src');
        drop.removeAttribute('data-drag');
      }
      function loadImage(file) {
        return new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => resolve({ img, url });
          img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片解码失败，请换一张图片试试')); };
          img.src = url;
        });
      }
      async function selectFile(file) {
        clearError(err);
        if (!file || !file.type || !file.type.startsWith('image/')) {
          showError(err, '请选择图片文件（PNG、JPEG、WebP 等）');
          return;
        }
        if (file.size > 40 * 1024 * 1024) {
          showError(err, '图片过大（超过 40 MB），请先压缩后再试');
          return;
        }
        cleanup();
        try {
          const loaded = await loadImage(file);
          const width = loaded.img.naturalWidth || loaded.img.width;
          const height = loaded.img.naturalHeight || loaded.img.height;
          if (!width || !height) {
            URL.revokeObjectURL(loaded.url);
            throw new Error('无法读取图片尺寸');
          }
          source = { img: loaded.img, url: loaded.url, name: file.name, size: file.size, type: file.type, width, height };
          originalUrl = loaded.url;
          sourceInfo.textContent = '已选择：' + file.name + '（' + width + ' × ' + height + ' px · ' + formatBytes(file.size) + '）。调整选项后点「添加水印」。';
          sourceInfo.hidden = false;
          applyBtn.disabled = false;
        } catch (error) {
          cleanup();
          showError(err, messageOf(error));
        }
      }
      function drawWatermark() {
        if (!source) throw new Error('请先选择图片');
        const text = wmText.get();
        if (!text) throw new Error('请输入水印文字');
        const { img, width, height } = source;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('当前浏览器无法处理图片');
        const mime = format.get();
        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        const shortSide = Math.min(width, height);
        const sizePct = Number(scale.get());
        const fontSize = Math.max(10, Math.round(shortSide * (Number.isFinite(sizePct) ? Math.min(20, Math.max(1, sizePct)) : 5) / 100));
        ctx.font = '700 ' + fontSize + 'px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillStyle = color.value;
        const alphaRaw = Number(opacity.get());
        ctx.globalAlpha = Number.isFinite(alphaRaw) ? Math.min(1, Math.max(0.05, alphaRaw)) : 0.7;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.12));
        ctx.shadowOffsetY = Math.max(1, Math.round(fontSize * 0.05));
        const margin = Math.max(4, Math.round(shortSide * 0.03));
        const mode = position.get();
        if (mode === 'tile') {
          const textWidth = ctx.measureText(text).width;
          const spacingX = textWidth + fontSize * 2;
          const spacingY = fontSize * 3;
          const diagonal = Math.sqrt(width * width + height * height);
          ctx.save();
          ctx.translate(width / 2, height / 2);
          ctx.rotate(-Math.PI / 6);
          ctx.textAlign = 'center';
          for (let y = -diagonal; y <= diagonal; y += spacingY) {
            for (let x = -diagonal; x <= diagonal; x += spacingX) {
              ctx.fillText(text, x, y);
            }
          }
          ctx.restore();
        } else {
          const textWidth = ctx.measureText(text).width;
          let x = margin;
          let y = margin;
          if (mode === 'bottom-right') { x = width - margin - textWidth; y = height - margin - fontSize; }
          else if (mode === 'bottom-left') { x = margin; y = height - margin - fontSize; }
          else if (mode === 'top-right') { x = width - margin - textWidth; y = margin; }
          else if (mode === 'center') { x = (width - textWidth) / 2; y = (height - fontSize) / 2; }
          ctx.fillText(text, x, y);
        }
        ctx.globalAlpha = 1;
        return new Promise((resolve, reject) => {
          canvas.toBlob((blob) => {
            if (!blob) {
              reject(new Error('图片导出失败，请换一种输出格式或降低尺寸'));
              return;
            }
            resolve(blob);
          }, mime, mime === 'image/jpeg' ? 0.9 : undefined);
        });
      }
      async function apply() {
        clearError(err);
        if (resultUrl) {
          URL.revokeObjectURL(resultUrl);
          resultUrl = null;
        }
        resultBlob = null;
        downloadBtn.disabled = true;
        try {
          if (!source) throw new Error('请先选择图片');
          const blob = await drawWatermark();
          resultBlob = blob;
          resultUrl = URL.createObjectURL(blob);
          const actualMime = blob.type || format.get();
          const ext = actualMime === 'image/jpeg' ? 'jpg' : 'png';
          resultName = (source.name.replace(/\.[^.]+$/, '') || 'image') + '-watermark.' + ext;
          previewBefore.src = originalUrl;
          previewAfter.src = resultUrl;
          previewBefore.alt = '原图预览：' + source.name;
          metaBefore.textContent = source.width + ' × ' + source.height + ' px · ' + formatBytes(source.size) + ' · ' + (source.type || '未知格式');
          metaAfter.textContent = source.width + ' × ' + source.height + ' px · ' + formatBytes(blob.size) + ' · ' + actualMime;
          pills.replaceChildren(
            h('span', { class: 'pill' }, '水印：' + wmText.get()),
            h('span', { class: 'pill' }, '位置：' + (POSITION_LABELS[position.get()] || position.get())),
            h('span', { class: 'pill' }, '原始 ' + formatBytes(source.size)),
            h('span', { class: 'pill' }, '输出 ' + formatBytes(blob.size))
          );
          resultBlock.hidden = false;
          downloadBtn.disabled = false;
        } catch (error) {
          resultBlock.hidden = true;
          showError(err, messageOf(error));
        }
      }
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (file) selectFile(file);
        fileInput.value = '';
      });
      for (const type of ['dragenter', 'dragover']) {
        drop.addEventListener(type, (event) => { event.preventDefault(); drop.dataset.drag = 'true'; });
      }
      for (const type of ['dragleave', 'drop']) {
        drop.addEventListener(type, (event) => { event.preventDefault(); drop.removeAttribute('data-drag'); });
      }
      drop.addEventListener('drop', (event) => {
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
        if (file) selectFile(file);
      });
      applyBtn.addEventListener('click', () => { apply(); });
      clearBtn.addEventListener('click', () => { cleanup(); clearError(err); });
      downloadBtn.addEventListener('click', () => { if (resultBlob) ui.downloadBlob(resultName, resultBlob); });
      host.append(
        drop,
        fileInput,
        h('div', { class: 'options-bar' },
          wmText.wrap, position.wrap, scale.wrap,
          h('div', { class: 'opt' }, h('label', { class: 'opt-label', for: color.id }, '水印颜色'), h('div', { class: 'color-opt' }, color)),
          opacity.wrap, format.wrap),
        sourceInfo,
        h('div', { class: 'actions' }, applyBtn, clearBtn),
        err,
        resultBlock,
        h('p', { class: 'tool-note' }, '图片不会上传：读取、绘制、导出全部在本机浏览器中完成。GIF 只处理第一帧；输出 JPEG 时透明区域会填充白色；水印一旦导出无法在本工具内撤销，请保留原图。')
      );
    }
  });

  globalThis.FangcunTools = { list: registry };
})();
