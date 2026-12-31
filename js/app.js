// 方寸工具箱 — 路由、搜索、收藏、主题与全局交互
(function () {
  'use strict';

  const registry = (globalThis.FangcunTools && globalThis.FangcunTools.list) || [];
  const byId = new Map(registry.map((tool) => [tool.id, tool]));
  const CATEGORIES = [
    { id: 'text', label: '文本' },
    { id: 'dev', label: '开发' },
    { id: 'image', label: '图片' },
    { id: 'calc', label: '计算' }
  ];
  const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((category) => [category.id, category.label]));
  const KEYS = {
    favorites: 'fangcun.favorites.v1',
    recent: 'fangcun.recent.v1',
    theme: 'fangcun.theme'
  };

  const view = document.getElementById('view');
  const main = document.getElementById('main');
  const searchInput = document.getElementById('search');
  const searchResults = document.getElementById('search-results');
  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const toastEl = document.getElementById('toast');

  const state = {
    query: '',
    category: 'all',
    favorites: new Set(),
    recent: [],
    dropdownItems: [],
    dropdownIndex: -1
  };

  /* ================================================================ 存储 */

  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function loadState() {
    const favorites = readStore(KEYS.favorites, []);
    if (Array.isArray(favorites)) {
      state.favorites = new Set(favorites.filter((id) => typeof id === 'string' && byId.has(id)));
    }
    const recent = readStore(KEYS.recent, []);
    if (Array.isArray(recent)) {
      state.recent = recent.filter((id) => typeof id === 'string' && byId.has(id)).slice(0, 6);
    }
  }

  /* ================================================================ DOM 助手 */

  function appendChildren(node, children) {
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) appendChildren(node, child);
      else node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
  }

  function el(tag, props, ...children) {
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

  /* ================================================================ 全局交互 */

  let toastTimer = null;
  function toast(message, kind = 'ok') {
    toastEl.textContent = message;
    toastEl.classList.toggle('is-error', kind === 'error');
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2200);
  }

  async function copyText(text, okMessage = '已复制') {
    if (!text) {
      toast('没有可复制的内容', 'error');
      return;
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        toast(okMessage);
        return;
      }
    } catch (error) {
      // 继续走下面的兜底方案
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.left = '-9999px';
    helper.style.top = '0';
    document.body.append(helper);
    helper.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }
    helper.remove();
    toast(ok ? okMessage : '复制失败，请手动选择文本复制', ok ? 'ok' : 'error');
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('已开始下载 ' + filename);
  }

  function downloadText(filename, text) {
    downloadBlob(filename, new Blob([text], { type: 'text/plain;charset=utf-8' }));
  }

  const ui = { toast, copy: copyText, download: downloadText, downloadBlob };

  /* ================================================================ 主题 */

  function currentTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';
    themeIcon.textContent = dark ? '☀' : '☾';
    themeToggle.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
    themeToggle.setAttribute('title', dark ? '切换到浅色主题' : '切换到深色主题');
  }

  themeToggle.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem(KEYS.theme, next);
    } catch (error) { /* 忽略存储失败 */ }
  });

  const themeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  if (themeMedia) {
    const onThemeChange = (event) => {
      let stored = null;
      try {
        stored = localStorage.getItem(KEYS.theme);
      } catch (error) { /* 忽略 */ }
      if (stored !== 'dark' && stored !== 'light') applyTheme(event.matches ? 'dark' : 'light');
    };
    if (themeMedia.addEventListener) themeMedia.addEventListener('change', onThemeChange);
  }

  /* ================================================================ 搜索 */

  function matches(tool, query) {
    if (!query) return true;
    const haystack = [
      tool.name, tool.desc, tool.id, CATEGORY_LABEL[tool.category] || '', ...(tool.keywords || [])
    ].join(' ').toLowerCase();
    return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
  }

  function searchTools(query) {
    return registry.filter((tool) => matches(tool, query));
  }

  function closeDropdown() {
    searchResults.hidden = true;
    searchResults.replaceChildren();
    state.dropdownItems = [];
    state.dropdownIndex = -1;
    searchInput.setAttribute('aria-expanded', 'false');
  }

  function renderDropdown() {
    const query = state.query.trim();
    if (!query) {
      closeDropdown();
      return;
    }
    const results = searchTools(query).slice(0, 8);
    state.dropdownItems = results;
    state.dropdownIndex = -1;
    searchResults.replaceChildren();
    if (!results.length) {
      searchResults.append(el('div', { class: 'search-empty', text: '没有找到相关工具' }));
    } else {
      results.forEach((tool) => {
        searchResults.append(el('a', {
          class: 'search-item', role: 'option', href: '#/tool/' + tool.id, 'aria-selected': 'false',
          onClick: () => { clearSearch(false); closeDropdown(); }
        },
          el('span', { class: 'search-item-icon', 'data-cat': tool.category, 'aria-hidden': 'true', text: tool.icon }),
          el('span', { text: tool.name }),
          el('span', { class: 'search-item-cat', text: CATEGORY_LABEL[tool.category] })));
      });
    }
    searchResults.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
  }

  function clearSearch(rerender = true) {
    state.query = '';
    searchInput.value = '';
    closeDropdown();
    if (rerender && parseRoute().name === 'home') renderHome();
  }

  function goToTool(id) {
    clearSearch(false);
    const target = '#/tool/' + id;
    if (location.hash === target) render();
    else location.hash = target;
  }

  searchInput.setAttribute('aria-expanded', 'false');
  searchInput.setAttribute('aria-controls', 'search-results');
  searchInput.setAttribute('aria-autocomplete', 'list');

  searchInput.addEventListener('input', () => {
    state.query = searchInput.value;
    state.category = 'all';
    renderDropdown();
    if (parseRoute().name === 'home') renderHome();
  });

  searchInput.addEventListener('focus', () => {
    if (state.query.trim()) renderDropdown();
  });

  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (searchResults.hidden) renderDropdown();
      if (!state.dropdownItems.length) return;
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      state.dropdownIndex = (state.dropdownIndex + delta + state.dropdownItems.length) % state.dropdownItems.length;
      const options = searchResults.querySelectorAll('.search-item');
      options.forEach((node, index) => node.setAttribute('aria-selected', String(index === state.dropdownIndex)));
      if (options[state.dropdownIndex]) options[state.dropdownIndex].scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const tool = state.dropdownItems[state.dropdownIndex] || state.dropdownItems[0];
      if (tool) goToTool(tool.id);
    } else if (event.key === 'Escape') {
      clearSearch();
      searchInput.blur();
    }
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.search')) closeDropdown();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    const tag = target && target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;
    event.preventDefault();
    searchInput.focus();
    searchInput.select();
  });

  /* ================================================================ 收藏 / 最近 */

  function toggleFavorite(id, button) {
    if (state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    writeStore(KEYS.favorites, Array.from(state.favorites));
    const favorited = state.favorites.has(id);
    if (button) {
      button.setAttribute('aria-pressed', String(favorited));
      button.textContent = favorited ? '★ 已收藏' : '☆ 收藏';
    }
    toast(favorited ? '已加入收藏' : '已取消收藏');
  }

  function addRecent(id) {
    state.recent = [id, ...state.recent.filter((item) => item !== id)].slice(0, 6);
    writeStore(KEYS.recent, state.recent);
  }

  /* ================================================================ 视图 */

  function setActiveNav(name) {
    document.querySelectorAll('.topnav a').forEach((link) => {
      if (name && link.dataset.nav === name) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function toolCard(tool) {
    return el('a', { class: 'tool-card', href: '#/tool/' + tool.id },
      el('span', { class: 'tool-icon', 'data-cat': tool.category, 'aria-hidden': 'true', text: tool.icon }),
      el('span', { class: 'tool-body' },
        el('span', { class: 'tool-name' },
          tool.name,
          state.favorites.has(tool.id) ? el('span', { class: 'fav-mark', 'aria-hidden': 'true', text: '★' }) : null),
        el('span', { class: 'tool-desc', text: tool.desc })),
      el('span', { class: 'tool-arrow', 'aria-hidden': 'true', text: '→' }));
  }

  function emptyState({ seal = '方', title, text, actionLabel, onAction, href = null }) {
    const action = href
      ? el('a', { class: 'btn btn-primary', href }, actionLabel)
      : el('button', { type: 'button', class: 'btn btn-primary', onClick: onAction }, actionLabel);
    return el('div', { class: 'empty' },
      el('div', { class: 'empty-seal', 'aria-hidden': 'true', text: seal }),
      el('h3', { text: title }),
      el('p', { text }),
      action);
  }

  function hero() {
    return el('section', { class: 'hero' },
      el('p', { class: 'hero-eyebrow', text: 'FANGCUN TOOLBOX · 本地优先' }),
      el('h1', null, '顺手的小工具，', el('br'), '都在', el('em', null, '方寸之间'), '。'),
      el('p', { class: 'hero-desc', text: '无需登录、无需安装、不上传数据。所有处理都在浏览器本地完成，断网也能用。' }),
      el('ul', { class: 'hero-meta' },
        el('li', null, el('strong', null, String(registry.length)), '个工具'),
        el('li', null, el('strong', null, '0'), '数据上传'),
        el('li', null, el('strong', null, 'MIT'), '开源协议')));
  }

  function recentSection() {
    const tools = state.recent.map((id) => byId.get(id)).filter(Boolean);
    if (!tools.length) return null;
    return el('section', { class: 'recent', 'aria-label': '最近使用' },
      el('span', { class: 'recent-label', text: '最近使用' }),
      el('ul', { class: 'recent-list' }, tools.map((tool) => el('li', null,
        el('a', { class: 'recent-link', href: '#/tool/' + tool.id },
          el('span', { 'aria-hidden': 'true', text: tool.icon }),
          tool.name)))));
  }

  function chipButton(id, label, count) {
    return el('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(state.category === id),
      onClick: () => {
        state.category = id;
        if (state.query) clearSearch(false);
        renderHome();
      }
    }, label, el('span', { class: 'chip-count', text: String(count) }));
  }

  function renderHome() {
    document.title = '方寸工具箱 — 本地优先的中文小工具集';
    setActiveNav('home');
    const query = state.query.trim();
    const searching = query.length > 0;
    const matched = searching ? searchTools(query) : registry;
    const tools = state.category === 'all' ? matched : matched.filter((tool) => tool.category === state.category);
    const fragment = document.createDocumentFragment();
    fragment.append(hero());
    const recent = searching ? null : recentSection();
    if (recent) fragment.append(recent);

    const heading = searching
      ? '搜索结果'
      : state.category === 'all' ? '全部工具' : CATEGORY_LABEL[state.category];
    const countText = searching ? '共 ' + tools.length + ' 个匹配' : '共 ' + tools.length + ' 个工具';
    const chips = el('div', { class: 'chips', role: 'group', 'aria-label': '按分类筛选' },
      chipButton('all', '全部', registry.length),
      el('a', { class: 'chip', href: '#/favorites' }, '收藏', el('span', { class: 'chip-count', text: String(state.favorites.size) })),
      CATEGORIES.map((category) => chipButton(category.id, category.label, registry.filter((tool) => tool.category === category.id).length)));

    const explore = el('section', { 'aria-labelledby': 'tools-title' },
      el('div', { class: 'explore-head' },
        el('h2', { id: 'tools-title', text: heading }),
        el('span', { class: 'result-count', text: countText })),
      searching ? null : chips);

    if (tools.length) {
      explore.append(el('div', { class: 'tool-grid' }, tools.map(toolCard)));
    } else if (searching) {
      explore.append(emptyState({
        seal: '搜',
        title: '没有找到相关工具',
        text: '换个关键词试试，例如「json」「脱敏」「密码」或「贷款」。',
        actionLabel: '清除搜索',
        onAction: () => { clearSearch(false); renderHome(); searchInput.focus(); }
      }));
    } else {
      explore.append(emptyState({
        seal: '空',
        title: '这个分类下暂时没有工具',
        text: '看看其他分类，或者回到全部工具。',
        actionLabel: '查看全部工具',
        onAction: () => { state.category = 'all'; renderHome(); }
      }));
    }
    fragment.append(explore);
    view.replaceChildren(fragment);
  }

  function renderFavorites() {
    document.title = '我的收藏 — 方寸工具箱';
    setActiveNav('favorites');
    const tools = registry.filter((tool) => state.favorites.has(tool.id));
    const fragment = document.createDocumentFragment();
    fragment.append(
      el('nav', { class: 'breadcrumb', 'aria-label': '面包屑' },
        el('a', { href: '#/', text: '← 全部工具' }),
        el('span', { 'aria-hidden': 'true', text: '/' }),
        el('span', { 'aria-current': 'page', text: '收藏' })),
      el('header', { class: 'tool-head' },
        el('span', { class: 'tool-icon tool-icon-lg', 'aria-hidden': 'true', text: '藏' }),
        el('div', { class: 'tool-head-text' },
          el('h1', { text: '我的收藏' }),
          el('p', { text: '收藏的工具保存在这台设备的浏览器里，随时回来就能找到。' }))));
    const body = el('div', { style: 'margin-top: 24px' });
    if (tools.length) body.append(el('div', { class: 'tool-grid' }, tools.map(toolCard)));
    else {
      body.append(emptyState({
        seal: '藏',
        title: '还没有收藏任何工具',
        text: '在工具页点一下「☆ 收藏」，常用的小工具就会出现在这里。',
        actionLabel: '去逛逛全部工具',
        href: '#/'
      }));
    }
    fragment.append(body);
    view.replaceChildren(fragment);
  }

  function renderTool(id) {
    const tool = byId.get(id);
    setActiveNav('');
    document.title = tool.name + ' — 方寸工具箱';
    addRecent(id);
    const favorited = state.favorites.has(id);
    const favBtn = el('button', {
      type: 'button', class: 'btn btn-ghost fav-btn', 'aria-pressed': String(favorited),
      'aria-label': favorited ? '取消收藏' : '收藏该工具'
    }, favorited ? '★ 已收藏' : '☆ 收藏');
    favBtn.addEventListener('click', () => {
      toggleFavorite(id, favBtn);
      favBtn.setAttribute('aria-label', state.favorites.has(id) ? '取消收藏' : '收藏该工具');
    });
    const head = el('header', { class: 'tool-head' },
      el('span', { class: 'tool-icon tool-icon-lg', 'data-cat': tool.category, 'aria-hidden': 'true', text: tool.icon }),
      el('div', { class: 'tool-head-text' },
        el('h1', { text: tool.name }),
        el('p', { text: tool.desc })),
      favBtn);
    const panel = el('section', { class: 'tool-panel', 'aria-label': tool.name + ' 工具' });
    const fragment = document.createDocumentFragment();
    fragment.append(
      el('nav', { class: 'breadcrumb', 'aria-label': '面包屑' },
        el('a', { href: '#/', text: '← 全部工具' }),
        el('span', { 'aria-hidden': 'true', text: '/' }),
        el('span', { text: CATEGORY_LABEL[tool.category] || tool.category }),
        el('span', { 'aria-hidden': 'true', text: '/' }),
        el('span', { 'aria-current': 'page', text: tool.name })),
      head,
      panel);
    view.replaceChildren(fragment);
    try {
      tool.render(ui, panel);
    } catch (error) {
      panel.append(el('p', { class: 'error', text: '工具加载失败：' + (error && error.message ? error.message : '未知错误') }));
    }
  }

  function renderNotFound() {
    document.title = '未找到工具 — 方寸工具箱';
    setActiveNav('');
    view.replaceChildren(el('div', { style: 'margin-top: 24px' },
      emptyState({
        seal: '？',
        title: '没有找到这个工具',
        text: '链接可能写错了，或者这个工具已经改名。回首页看看全部工具吧。',
        actionLabel: '回到全部工具',
        href: '#/'
      })));
  }

  /* ================================================================ 路由 */

  function parseRoute() {
    const raw = location.hash.replace(/^#\/?/, '');
    if (!raw) return { name: 'home' };
    if (raw === 'favorites') return { name: 'favorites' };
    const match = /^tool\/([\w-]+)$/.exec(raw);
    if (match && byId.has(match[1])) return { name: 'tool', id: match[1] };
    return { name: 'notfound' };
  }

  function render() {
    const route = parseRoute();
    if (route.name === 'home') renderHome();
    else if (route.name === 'favorites') renderFavorites();
    else if (route.name === 'tool') renderTool(route.id);
    else renderNotFound();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function resetHome() {
    state.category = 'all';
    if (state.query) clearSearch(false);
    if (parseRoute().name === 'home') {
      renderHome();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  window.addEventListener('hashchange', () => {
    closeDropdown();
    render();
  });

  document.querySelectorAll('.topnav a').forEach((link) => {
    link.addEventListener('click', () => {
      if (link.dataset.nav === 'home') resetHome();
    });
  });
  const brandLink = document.querySelector('.brand');
  if (brandLink) brandLink.addEventListener('click', resetHome);

  /* ================================================================ PWA / 启动 */

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && document.querySelector('link[rel="manifest"]')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* 离线能力是加分项，注册失败不影响使用 */ });
    });
  }

  applyTheme(currentTheme());
  loadState();
  render();
})();
