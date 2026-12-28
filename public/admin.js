(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = v => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const clone = v => structuredClone(v);
  const state = { content: null, published: null, draftUpdatedAt: null, publishedAt: null, version: 1, dirty: false, active: { type: 'module', id: 'hero' }, user: null, mustChange: false, newsSearch: '' };
  const NEWS_CATEGORIES = { company: '公司动态', industry: '行业观察', tech: '技术分享', events: '活动与展会' };

  async function api(url, options = {}) {
    const response = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.error || `请求失败 (${response.status})`); error.status = response.status; throw error; }
    return data;
  }
  let toastTimer;
  function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('is-visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2800); }
  function fmt(iso) { if (!iso) return '—'; const d = new Date(iso); return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }

  function getPath(obj, path) { return path.split('.').reduce((value, key) => value == null ? undefined : value[key], obj); }
  function setPath(obj, path, value) { const keys = path.split('.'); let cur = obj; keys.slice(0, -1).forEach(key => { if (cur[key] == null) cur[key] = /^\d+$/.test(keys[keys.indexOf(key) + 1]) ? [] : {}; cur = cur[key]; }); cur[keys.at(-1)] = value; }
  const hasPath = (obj, path) => getPath(obj, path) !== undefined;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function newsStatus(item) {
    const online = (state.published.news || []).find(n => n.id === item.id);
    if (!online) return { key: 'draft', label: '仅草稿' };
    return JSON.stringify(online) === JSON.stringify(item) ? { key: 'online', label: '已上线' } : { key: 'modified', label: '有修改' };
  }

  /* login and session */
  async function checkSession() {
    const session = await api('/api/session');
    if (!session.authenticated) return showLogin();
    state.user = session.username; state.mustChange = session.mustChange;
    await loadContent();
  }
  function showLogin() { $('#loginView').hidden = false; $('#appView').hidden = true; }
  function showApp() { $('#loginView').hidden = true; $('#appView').hidden = false; $('#userName').textContent = state.user; $('#passwordNotice').hidden = !state.mustChange; }
  $('#loginForm').addEventListener('submit', async event => {
    event.preventDefault(); $('#loginError').textContent = ''; const button = $('button[type=submit]', event.currentTarget); button.disabled = true;
    try { const result = await api('/api/login', { method: 'POST', body: JSON.stringify({ username: $('#loginUser').value.trim(), password: $('#loginPass').value }) }); state.user = result.username; state.mustChange = result.mustChange; await loadContent(); }
    catch (error) { $('#loginError').textContent = error.message; }
    finally { button.disabled = false; }
  });

  async function loadContent() {
    const data = await api('/api/admin/content');
    state.content = data.draft; state.published = data.published; state.draftUpdatedAt = data.draftUpdatedAt; state.publishedAt = data.publishedAt; state.version = data.version; state.dirty = false;
    if (!Array.isArray(state.content.news)) state.content.news = [];
    if (!Array.isArray(state.published.news)) state.published.news = [];
    if (state.active.type === 'page' && !state.content.pages.some(p => p.path === state.active.id)) state.active = { type: 'module', id: 'hero' };
    if (state.active.type === 'news-edit' && !state.content.news.some(n => n.id === state.active.id)) state.active = { type: 'module', id: 'hero' };
    showApp(); renderAll();
  }

  /* form builders */
  const field = (label, path, opts = {}) => `<label class="field ${opts.full ? 'field--full' : ''}"><span>${esc(label)}${opts.hintText ? `<small>${esc(opts.hintText)}</small>` : ''}</span><input type="text" data-path="${esc(path)}" value="${esc(getPath(state.content, path) || '')}" placeholder="${esc(opts.placeholder || '')}">${opts.hint ? `<span class="field-hint">${esc(opts.hint)}</span>` : ''}</label>`;
  const area = (label, path, opts = {}) => `<label class="field ${opts.full ? 'field--full' : ''}"><span>${esc(label)}${opts.hintText ? `<small>${esc(opts.hintText)}</small>` : ''}</span><textarea data-path="${esc(path)}" rows="${opts.rows || 3}" placeholder="${esc(opts.placeholder || '')}">${esc(getPath(state.content, path) || '')}</textarea>${opts.hint ? `<span class="field-hint">${esc(opts.hint)}</span>` : ''}</label>`;
  const section = (title, code, inner = '') => inner ? `<section class="form-section"><div class="form-section__head"><h3>${esc(title)}</h3><span>${esc(code)}</span></div>${inner}</section>` : '';
  const nested = (title, meta, inner, action = '') => `<div class="nested-card"><div class="nested-card__head"><span>${esc(title)}</span><div class="nested-card__tools"><span>${esc(meta)}</span>${action}</div></div><div class="form-grid">${inner}</div></div>`;

  function imageField(label, path, hint = '建议使用横向或纵向高清图片，上传支持 JPG / PNG / WebP，最大 10 MB。') {
    const value = getPath(state.content, path) || '';
    return `<div class="field field--full"><label>${esc(label)}</label><div class="image-upload"><img class="image-upload__preview" data-preview="${esc(path)}" src="${esc(value || '/assets/banner.webp')}" alt=""><div class="image-upload__actions"><input type="text" data-path="${esc(path)}" data-image-input="${esc(path)}" value="${esc(value)}" placeholder="/assets/banner.webp"><label class="upload-btn">上传图片<input type="file" accept="image/jpeg,image/png,image/webp" data-upload="${esc(path)}"></label><span class="image-upload__meta">${esc(hint)}</span></div></div></div>`;
  }

  function titleFields(prefix) {
    const accent = hasPath(state.content, `${prefix}.titleAccent`);
    return field('标题第一行', `${prefix}.titleLine1`) + (accent ? field('标题第二行前缀', `${prefix}.titleLine2`, { hint: '会以黑色显示，与下方强调文字连在同一行。' }) + field('标题强调文字', `${prefix}.titleAccent`, { hint: '会以品牌橙色显示。' }) : field('标题第二行', `${prefix}.titleLine2`));
  }

  function footerFields() { return section('页脚文案', 'FOOTER', `<div class="form-grid">${area('页脚说明', 'footer.statement', { full: true, rows: 2 })}${field('版权主体', 'footer.copyright')}</div>`); }

  function renderHero() { const p = 'hero'; return section('首屏 Banner', 'HERO') + `<section class="form-section"><div class="form-grid">${field('顶部小标题', `${p}.eyebrow`, { full: true })}${titleFields(p)}${area('说明文字', `${p}.description`, { full: true, rows: 4 })}${field('主按钮文字', `${p}.primaryLabel`)}${field('主按钮链接', `${p}.primaryLink`, { placeholder: '/about' })}${field('次按钮文字', `${p}.secondaryLabel`)}${field('次按钮链接', `${p}.secondaryLink`, { placeholder: '/products' })}${field('方向标签 01', `${p}.pillars.0`)}${field('方向标签 02', `${p}.pillars.1`)}${field('方向标签 03', `${p}.pillars.2`)}${imageField('Banner 背景图', `${p}.image`)}</div></section>`; }

  function renderAbout() { const p = 'about', d = state.content.about; return section('栏目标题与简介', 'ABOUT') + `<section class="form-section"><div class="form-grid">${field('小标题', `${p}.eyebrow`)}${titleFields(p)}${area('导语', `${p}.lead`, { full: true, rows: 4 })}${field('引言标题', `${p}.quoteTitle`, { full: true })}${area('引言说明', `${p}.quoteBody`, { full: true })}${imageField('关于我们图片', `${p}.image`)}</div></section>` + section('使命 · 愿景 · 价值观', 'VALUES', `<div class="form-grid">${d.values.map((_, i) => area(`价值项 ${i + 1} 标题`, `${p}.values.${i}.title`, { full: true, rows: 2 }) + area(`价值项 ${i + 1} 说明`, `${p}.values.${i}.description`, { full: true, rows: 2 })).join('')}</div>`); }

  function renderProducts() { const p = 'products', d = state.content.products; return section('栏目标题', 'PRODUCTS') + `<section class="form-section"><div class="form-grid">${field('小标题', `${p}.eyebrow`)}${titleFields(p)}${area('导语', `${p}.lead`, { full: true })}</div></section>` + section('三张产品卡片', 'CARDS', d.cards.map((card, i) => nested(`产品卡片 ${i + 1}`, `CARD 0${i + 1}`, field('上标签', `${p}.cards.${i}.tag`) + field('标题', `${p}.cards.${i}.title`) + area('说明', `${p}.cards.${i}.description`, { full: true }) + field('链接文字', `${p}.cards.${i}.linkLabel`) + field('链接地址', `${p}.cards.${i}.href`) + imageField('卡片图片', `${p}.cards.${i}.image`))).join('')); }

  function renderSolutions() { const p = 'solutions', d = state.content.solutions; return section('栏目标题', 'SOLUTIONS') + `<section class="form-section"><div class="form-grid">${field('小标题', `${p}.eyebrow`)}${titleFields(p)}${area('导语', `${p}.lead`, { full: true })}</div></section>` + section('四个行业场景', 'TABS', d.tabs.map((tab, i) => nested(`场景 ${i + 1} · ${tab.label}`, `TAB 0${i + 1}`, field('标签名称', `${p}.tabs.${i}.label`) + field('英文小标题', `${p}.tabs.${i}.english`) + field('面板标题', `${p}.tabs.${i}.title`) + area('说明', `${p}.tabs.${i}.description`, { full: true }) + field('要点 01', `${p}.tabs.${i}.points.0`) + field('要点 02', `${p}.tabs.${i}.points.1`) + field('要点 03', `${p}.tabs.${i}.points.2`) + field('详情入口文字', `${p}.tabs.${i}.ctaLabel`) + field('详情页地址', `${p}.tabs.${i}.href`) + imageField('场景图片', `${p}.tabs.${i}.image`))).join('')); }

  function renderServices() { const p = 'services', d = state.content.services; return section('栏目标题', 'SERVICES') + `<section class="form-section"><div class="form-grid">${field('小标题', `${p}.eyebrow`)}${titleFields(p)}${area('导语', `${p}.lead`, { full: true })}</div></section>` + section('五项服务', 'ITEMS', d.items.map((item, i) => nested(`服务 ${i + 1}`, `ITEM 0${i + 1}`, field('标题', `${p}.items.${i}.title`) + area('说明', `${p}.items.${i}.description`, { full: true }))).join('')) + section('底部行动区', 'CTA', `<div class="form-grid">${field('标题', `${p}.ctaTitle`, { full: true })}${field('说明', `${p}.ctaText`)}${field('按钮文字', `${p}.ctaButton`)}${field('按钮链接', `${p}.ctaHref`)}</div></section>`); }

  function renderLearning() { const p = 'learning', d = state.content.learning; return section('栏目标题', 'LEARNING') + `<section class="form-section"><div class="form-grid">${field('小标题', `${p}.eyebrow`)}${titleFields(p)}${area('导语', `${p}.lead`, { full: true })}</div></section>` + section('三张内容卡片', 'STORIES', d.stories.map((story, i) => nested(`内容卡片 ${i + 1}`, `STORY 0${i + 1}`, field('栏目标签', `${p}.stories.${i}.meta`) + field('英文编号', `${p}.stories.${i}.code`) + field('标题', `${p}.stories.${i}.title`, { full: true }) + area('说明', `${p}.stories.${i}.description`, { full: true }) + field('链接文字', `${p}.stories.${i}.linkLabel`) + field('链接地址', `${p}.stories.${i}.href`))).join('')) + section('新闻动态条', 'NEWS STRIP', `<div class="form-grid">${field('新闻标题', `${p}.newsTitle`)}${field('新闻副标题', `${p}.newsSubtitle`)}${d.newsChannels.map((_, i) => field(`新闻栏目 ${i + 1}`, `${p}.newsChannels.${i}.label`) + field(`栏目 ${i + 1} 地址`, `${p}.newsChannels.${i}.href`)).join('')}</div></section>`); }

  function renderCareers() { const p = 'careers'; return section('招聘内容', 'CAREERS') + `<section class="form-section"><div class="form-grid">${field('小标题', `${p}.eyebrow`)}${titleFields(p)}${area('导语', `${p}.lead`, { full: true, rows: 4 })}${field('主按钮文字', `${p}.primaryLabel`)}${area('主按钮提示（点击后展示）', `${p}.primaryHint`, { rows: 2 })}${field('次按钮文字', `${p}.secondaryLabel`)}${field('次按钮链接', `${p}.secondaryLink`)}${area('岗位方向标签', `${p}.roles`, { full: true, rows: 2 })}${field('图片角标', `${p}.imageTag`, { full: true })}${imageField('招聘主图', `${p}.image`)}</div></section>`; }

  function renderContact() { const p = 'contact'; return section('联系页面', 'CONTACT') + `<section class="form-section"><div class="form-grid">${field('小标题', `${p}.eyebrow`)}${titleFields(p)}${area('导语', `${p}.lead`, { full: true })}${field('公司名称', `${p}.companyName`, { full: true })}${field('所在地', `${p}.location`)}${field('办公地址', `${p}.address`)}${field('联系电话', `${p}.phone`)}${field('商务邮箱', `${p}.email`)}${field('商务合作', `${p}.partner`, { full: true })}${area('联系信息说明', `${p}.note`, { full: true })}${field('表单标题', `${p}.formTitle`)}${field('提交按钮文字', `${p}.submitLabel`)}${area('表单说明', `${p}.formIntro`, { full: true, rows: 2 })}${area('原型提示', `${p}.prototypeNote`, { full: true, rows: 2 })}</div></section>` + footerFields(); }

  function renderNewsEditor(item) {
    const index = state.content.news.findIndex(n => n.id === item.id); const p = `news.${index}`; const status = newsStatus(item);
    const options = Object.entries(NEWS_CATEGORIES).map(([value, label]) => `<option value="${value}" ${item.category === value ? 'selected' : ''}>${esc(label)}</option>`).join('');
    return `<div class="editor-intro"><div><h2>${esc(item.title || '未命名新闻')}</h2><p>新闻管理 · 官网路径：/news/${esc(item.slug)}</p></div><span class="level-pill">${status.label}</span></div>
      <div class="news-editor-note"><strong>正文格式：</strong>普通段落直接输入，段落之间空一行；如需小标题，在单独一行写 <code>## 小标题</code>。保存草稿后可点击右上角“预览草稿”查看效果。</div>
      <section class="form-section"><div class="form-section__head"><h3>基本信息</h3><span>NEWS META</span></div><div class="form-grid">
        ${field('新闻标题 *', `${p}.title`, { full: true, placeholder: '请输入新闻标题' })}
        ${field('链接标识 *', `${p}.slug`, { hint: '只能使用小写字母、数字和短横线，例如 company-annual-meeting。' })}
        <label class="field"><span>新闻分类 *</span><select data-path="${p}.category">${options}</select></label>
        <label class="field"><span>发布日期 *</span><input type="date" data-path="${p}.date" value="${esc(item.date)}"></label>
        ${field('作者 / 来源', `${p}.author`, { placeholder: '源研汇' })}
        ${area('新闻摘要', `${p}.summary`, { full: true, rows: 3, placeholder: '用于列表卡片与分享摘要的简短说明' })}
        ${imageField('新闻封面图', `${p}.coverImage`, '建议 16:9 或 3:2 横图。不设置时会使用栏目默认背景。')}
      </div></section>
      <section class="form-section"><div class="form-section__head"><h3>新闻正文</h3><span>ARTICLE BODY</span></div><div class="form-grid">${area('正文内容', `${p}.body`, { full: true, rows: 16, placeholder: '在这里输入新闻正文……\n\n## 小标题\n\n继续输入段落内容。' })}</div></section>`;
  }

  function renderModuleEditor(id) { return ({ hero: renderHero, about: renderAbout, products: renderProducts, solutions: renderSolutions, services: renderServices, learning: renderLearning, careers: renderCareers, contact: renderContact }[id] || renderHero)(); }

  function renderPageEditor(page) {
    const prefix = page.path;
    const index = state.content.pages.findIndex(p => p.path === prefix);
    const p = `pages.${index}`;
    const level = page.level === 2 ? '二级页面' : '三级页面';
    let html = `<div class="editor-intro"><div><h2>${esc(page.title)}</h2><p>路径：${esc(page.path)} · 该页面与首页共用导航、页脚和内容发布机制。</p></div><span class="level-pill">${level}</span></div>`;
    if (page.kind === 'contact') {
      html += section('页面标题', 'PAGE HEADER', `<div class="form-grid">${field('小标题', `${p}.eyebrow`)}${field('页面标题', `${p}.title`, { full: true })}${area('页面导语', `${p}.lead`, { full: true })}</div>`);
      html += section('联系信息与表单', 'CONTACT', `<div class="form-grid">${field('公司名称', `${p}.companyName`, { full: true })}${field('所在地', `${p}.location`)}${field('办公地址', `${p}.address`)}${field('联系电话', `${p}.phone`)}${field('商务邮箱', `${p}.email`)}${field('商务合作', `${p}.partner`)}${area('联系说明', `${p}.note`, { full: true })}</div>`);
      return html + footerFields();
    }
    html += section('页面头部 Banner', 'PAGE HEADER', `<div class="form-grid">${field('小标题', `${p}.eyebrow`)}${field('页面标题', `${p}.title`, { full: true })}${area('页面导语', `${p}.lead`, { full: true, rows: 4 })}${imageField('头图', `${p}.heroImage`)}</div>`);
    const removeButton = (action, index, label) => `<button class="nested-remove" type="button" data-page-action="${action}" data-index="${index}" aria-label="删除${esc(label)}">删除</button>`;
    if (hasPath(page, 'overviewTitle')) html += section('概览内容', 'OVERVIEW', `<div class="form-grid">${field('概览标题', `${p}.overviewTitle`, { full: true })}${area('概览正文', `${p}.overview`, { full: true, rows: 4 })}${hasPath(page, 'highlights') ? (page.highlights || []).map((_, i) => nested(`亮点 ${i + 1}`, `HIGHLIGHT ${String(i + 1).padStart(2, '0')}`, field('标题', `${p}.highlights.${i}.title`) + field('说明', `${p}.highlights.${i}.description`), removeButton('remove-highlight', i, `亮点 ${i + 1}`))).join('') + `<button class="add-item-btn" type="button" data-page-action="add-highlight">＋ 添加亮点</button>` : ''}</div>`);
    if (Array.isArray(page.cards)) html += section('内容卡片', 'CARDS', (page.cards.length ? page.cards.map((item, i) => nested(`卡片 ${i + 1}`, `CARD ${String(i + 1).padStart(2, '0')}`, field('标签', `${p}.cards.${i}.tag`) + field('标题', `${p}.cards.${i}.title`) + area('说明', `${p}.cards.${i}.description`, { full: true }) + field('链接文字', `${p}.cards.${i}.linkLabel`) + field('链接地址', `${p}.cards.${i}.href`) + imageField('卡片图片', `${p}.cards.${i}.image`, '可留空，留空时只显示文字卡片。'), removeButton('remove-card', i, `卡片 ${i + 1}`))).join('') : '<div class="empty-state" style="padding:1.5rem">目前没有卡片，点击下方按钮添加第一张。</div>') + `<button class="add-item-btn" type="button" data-page-action="add-card">＋ 添加卡片</button>`);
    if (Array.isArray(page.steps)) html += section('步骤 / 流程', 'STEPS', (page.steps.length ? page.steps.map((_, i) => nested(`步骤 ${i + 1}`, `STEP ${String(i + 1).padStart(2, '0')}`, field('标题', `${p}.steps.${i}.title`) + area('说明', `${p}.steps.${i}.description`, { full: true }), removeButton('remove-step', i, `步骤 ${i + 1}`))).join('') : '<div class="empty-state" style="padding:1.5rem">目前没有步骤，点击下方按钮添加第一步。</div>') + `<button class="add-item-btn" type="button" data-page-action="add-step">＋ 添加步骤</button>`);
    html += section('提示与行动区', 'NOTICE & CTA', `<div class="form-grid">${area('提示文字', `${p}.notice`, { full: true, rows: 2 })}${hasPath(page, 'cta.title') ? field('行动区标题', `${p}.cta.title`, { full: true }) + area('行动区说明', `${p}.cta.text`, { full: true, rows: 2 }) + field('按钮文字', `${p}.cta.label`) + field('按钮链接', `${p}.cta.href`) : '<p class="field-hint field--full">当前页面没有单独的行动区。</p>'}</div>`);
    return html;
  }

  function renderSidebar() {
    $('#moduleList').innerHTML = state.content.modules.map((module, index) => `<div class="module-item ${state.active.type === 'module' && state.active.id === module.id ? 'is-active' : ''} ${module.visible ? '' : 'is-hidden'}" data-module="${esc(module.id)}"><span class="module-index">${String(index + 1).padStart(2, '0')}</span><button class="module-name" type="button">${esc(module.label)}</button><div class="module-controls"><button type="button" data-action="up" aria-label="上移" ${index === 0 ? 'disabled' : ''}>↑</button><button type="button" data-action="down" aria-label="下移" ${index === state.content.modules.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="visibility-btn ${module.visible ? 'is-on' : ''}" data-action="visible" aria-label="切换显示" title="${module.visible ? '当前显示' : '当前隐藏'}">${module.visible ? '●' : '○'}</button></div></div>`).join('');
    const hubs = state.content.pages.filter(p => p.level === 2), details = state.content.pages.filter(p => p.level === 3);
    $('#pageCount').textContent = `${hubs.length} 个二级 · ${details.length} 个三级`;
    const group = (label, items) => `<optgroup label="${esc(label)}">${items.map(p => `<option value="${esc(p.path)}" ${state.active.type === 'page' && state.active.id === p.path ? 'selected' : ''}>${esc(p.label || p.title)} · ${esc(p.path)}</option>`).join('')}</optgroup>`;
    $('#pageSelect').innerHTML = `<option value="">选择要编辑的页面…</option>${group('二级页面', hubs)}${group('三级页面', details)}`;
    const allNews = [...state.content.news].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const query = state.newsSearch.trim().toLowerCase();
    const visibleNews = query ? allNews.filter(item => `${item.title} ${item.summary} ${NEWS_CATEGORIES[item.category] || ''}`.toLowerCase().includes(query)) : allNews;
    $('#newsCount').textContent = `${state.content.news.length} 篇`;
    const onlineCount = allNews.filter(item => newsStatus(item).key === 'online').length;
    $('#newsAdminList').innerHTML = visibleNews.length ? visibleNews.map(item => { const status = newsStatus(item); return `<button type="button" class="news-admin-item ${state.active.type === 'news-edit' && state.active.id === item.id ? 'is-active' : ''}" data-news-id="${esc(item.id)}"><strong>${esc(item.title || '未命名新闻')}</strong><span><em>${esc(NEWS_CATEGORIES[item.category] || '未分类')} · ${esc(item.date || '未设日期')}</em><em class="news-status-dot is-${status.key}">${status.label}</em></span></button>`; }).join('') : `<div class="news-admin-empty">${allNews.length ? '没有匹配的新闻。' : '还没有新闻，点击上方“新建新闻”添加第一篇。'}</div>`;
    $('#newsSearch').value = state.newsSearch;
  }

  function renderEditor() {
    if (state.active.type === 'news-edit') {
      const item = state.content.news.find(n => n.id === state.active.id); if (!item) return;
      $('#editorTitle').textContent = '新闻编辑'; $('#editorSubtitle').textContent = `${NEWS_CATEGORIES[item.category] || '新闻'} · /news/${item.slug}`;
      $('#previewBtn').href = `/news/${encodeURIComponent(item.slug)}?preview=1&t=${Date.now()}`;
      $('#editor').innerHTML = `<div class="editor-inner">${renderNewsEditor(item)}<div class="editor-footer"><button class="btn btn-danger" type="button" data-editor-action="delete-news">删除此新闻</button><button class="btn btn-ghost" type="button" data-editor-action="discard">放弃修改</button><button class="btn btn-secondary" type="button" data-editor-action="save">保存草稿</button></div></div>`;
    } else if (state.active.type === 'module') {
      const module = state.content.modules.find(m => m.id === state.active.id) || state.content.modules[0];
      $('#editorTitle').textContent = module.label; $('#editorSubtitle').textContent = '首页模块 · 可修改文案、链接与图片，并在左侧调整模块顺序和显隐。';
      $('#previewBtn').href = '/site.html?preview=1';
      $('#editor').innerHTML = `<div class="editor-inner">${renderModuleEditor(module.id)}<div class="editor-footer"><button class="btn btn-ghost" type="button" data-editor-action="discard">放弃修改</button><button class="btn btn-secondary" type="button" data-editor-action="save">保存草稿</button></div></div>`;
    } else {
      const page = state.content.pages.find(p => p.path === state.active.id); if (!page) return;
      $('#editorTitle').textContent = page.label || page.title; $('#editorSubtitle').textContent = `${page.level === 2 ? '二级页面' : '三级页面'} · ${page.path}`;
      $('#previewBtn').href = `${page.path}?preview=1&t=${Date.now()}`;
      $('#editor').innerHTML = `<div class="editor-inner">${renderPageEditor(page)}<div class="editor-footer"><button class="btn btn-ghost" type="button" data-editor-action="discard">放弃修改</button><button class="btn btn-secondary" type="button" data-editor-action="save">保存草稿</button></div></div>`;
    }
    renderSidebar(); updateStatus();
  }

  function renderAll() { renderSidebar(); renderEditor(); updateStatus(); }
  function updateStatus() {
    const badge = $('#dirtyBadge'); badge.textContent = state.dirty ? '有未保存修改' : '已保存'; badge.classList.toggle('is-dirty', state.dirty);
    $('#draftStatus').textContent = `草稿：${fmt(state.draftUpdatedAt)}`; $('#publishedStatus').textContent = `线上：${fmt(state.publishedAt)}`; $('#versionStatus').textContent = `版本：v${state.version}`;
    $('#discardBtn').disabled = !state.dirty;
  }
  function markDirty() { state.dirty = true; updateStatus(); }

  /* interactions */
  $('#moduleList').addEventListener('click', event => {
    const item = event.target.closest('.module-item'); if (!item) return; const id = item.dataset.module; const modules = state.content.modules; const index = modules.findIndex(m => m.id === id);
    const actionButton = event.target.closest('[data-action]');
    if (actionButton) {
      const action = actionButton.dataset.action;
      if (action === 'up' && index > 0) { [modules[index - 1], modules[index]] = [modules[index], modules[index - 1]]; markDirty(); renderSidebar(); }
      if (action === 'down' && index < modules.length - 1) { [modules[index + 1], modules[index]] = [modules[index], modules[index + 1]]; markDirty(); renderSidebar(); }
      if (action === 'visible') { modules[index].visible = !modules[index].visible; markDirty(); renderSidebar(); }
      return;
    }
    state.active = { type: 'module', id }; renderEditor();
  });
  $('#pageSelect').addEventListener('change', event => { if (!event.target.value) return; state.active = { type: 'page', id: event.target.value }; renderEditor(); });
  $('#newNewsBtn').addEventListener('click', () => {
    const id = crypto.randomUUID ? crypto.randomUUID() : `news-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const item = { id, slug: `news-${Date.now().toString(36)}`, category: 'company', title: '', summary: '', coverImage: '/assets/banner.webp', date: today(), author: '源研汇', body: '' };
    state.content.news.unshift(item); state.active = { type: 'news-edit', id }; markDirty(); renderEditor(); toast('已创建新闻草稿，请填写标题和正文。');
    $('#editor').scrollTop = 0;
  });
  $('#newsSearch').addEventListener('input', event => { state.newsSearch = event.target.value; renderSidebar(); });
  $('#newsAdminList').addEventListener('click', event => { const button = event.target.closest('[data-news-id]'); if (!button) return; state.active = { type: 'news-edit', id: button.dataset.newsId }; renderEditor(); $('#editor').scrollTop = 0; });

  $('#editor').addEventListener('input', event => {
    const target = event.target; const path = target.dataset.path; if (!path || target.type === 'file') return;
    setPath(state.content, path, target.type === 'checkbox' ? target.checked : target.value); markDirty();
    if (state.active.type === 'news-edit' && path.endsWith('.title')) { const activeTitle = $('.news-admin-item.is-active strong'); if (activeTitle) activeTitle.textContent = target.value.trim() || '未命名新闻'; }
    if (target.dataset.imageInput) { const preview = $(`[data-preview="${CSS.escape(path)}"]`, target.closest('.image-upload')); if (preview) preview.src = target.value || '/assets/banner.webp'; }
  });
  $('#editor').addEventListener('change', async event => {
    const input = event.target.closest('input[type=file][data-upload]'); if (!input) return;
    const file = input.files && input.files[0]; if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast('仅支持 JPG、PNG、WebP 图片。'); input.value = ''; return; }
    if (file.size > 10 * 1024 * 1024) { toast('图片不能超过 10 MB。'); input.value = ''; return; }
    const path = input.dataset.upload; const box = input.closest('.image-upload'); toast('正在上传图片…');
    try {
      const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
      const result = await api('/api/admin/upload', { method: 'POST', body: JSON.stringify({ data: dataUrl }) });
      setPath(state.content, path, result.url); markDirty();
      const textInput = $(`[data-image-input="${CSS.escape(path)}"]`, box); const preview = $(`[data-preview="${CSS.escape(path)}"]`, box); if (textInput) textInput.value = result.url; if (preview) preview.src = result.url;
      toast('图片已上传，保存草稿后预览可见。');
    } catch (error) { toast(error.message); }
    finally { input.value = ''; }
  });
  function handlePageListAction(action, index) {
    if (state.active.type !== 'page') return;
    const page = state.content.pages.find(p => p.path === state.active.id); if (!page) return;
    const pageIndex = state.content.pages.indexOf(page); const prefix = `pages.${pageIndex}`;
    const editor = $('#editor'); const previousScroll = editor.scrollTop;
    const labels = { card: '卡片', step: '步骤', highlight: '亮点' };
    if (action.startsWith('add-')) {
      const kind = action.slice(4); const key = kind === 'highlight' ? 'highlights' : `${kind}s`; if (!Array.isArray(page[key])) page[key] = [];
      const number = page[key].length + 1;
      if (kind === 'card') page.cards.push({ tag: String(number).padStart(2, '0'), title: `新卡片 ${number}`, description: '', linkLabel: '', href: '', image: '' });
      if (kind === 'step') page.steps.push({ title: `新步骤 ${number}`, description: '' });
      if (kind === 'highlight') page.highlights.push({ title: `新亮点 ${number}`, description: '' });
      markDirty(); renderEditor();
      const newIndex = page[key].length - 1; const fieldName = kind === 'highlight' ? 'title' : kind === 'step' ? 'title' : 'title';
      setTimeout(() => { const input = document.querySelector(`#editor [data-path="${CSS.escape(`${prefix}.${key}.${newIndex}.${fieldName}`)}"]`); if (input) { input.scrollIntoView({ block: 'center', behavior: 'smooth' }); input.focus(); input.select?.(); } }, 60);
      return;
    }
    if (action.startsWith('remove-')) {
      const kind = action.slice(7); const key = kind === 'highlight' ? 'highlights' : `${kind}s`; const item = page[key]?.[index]; if (!item) return;
      if (!window.confirm(`确认删除${labels[kind]}“${item.title || `第 ${index + 1} 项`}”？删除后需要保存草稿并发布才会同步到官网。`)) return;
      page[key].splice(index, 1); markDirty(); renderEditor(); editor.scrollTop = previousScroll; toast(`${labels[kind]}已删除，请保存草稿并发布。`);
    }
  }
  $('#editor').addEventListener('click', event => {
    const pageButton = event.target.closest('[data-page-action]');
    if (pageButton) { handlePageListAction(pageButton.dataset.pageAction, Number(pageButton.dataset.index)); return; }
    const action = event.target.closest('[data-editor-action]')?.dataset.editorAction; if (action === 'save') saveDraft(); if (action === 'discard') discardDraft(); if (action === 'delete-news') deleteNews();
  });

  function deleteNews() {
    const item = state.content.news.find(n => n.id === state.active.id); if (!item) return;
    if (!window.confirm(`确认删除新闻“${item.title || '未命名新闻'}”？${newsStatus(item).key === 'online' ? '它目前仍在线上，需要发布后才会从官网下线。' : '该操作会从草稿中移除它。'}`)) return;
    state.content.news = state.content.news.filter(n => n.id !== item.id); state.active = { type: 'module', id: 'hero' }; markDirty(); renderAll(); toast('新闻已从草稿删除，发布到前端后生效。');
  }
  async function saveDraft(silent = false) {
    try { const result = await api('/api/admin/content', { method: 'PUT', body: JSON.stringify({ content: state.content }) }); state.draftUpdatedAt = result.draftUpdatedAt; state.dirty = false; updateStatus(); if (!silent) toast('草稿已保存。'); return true; }
    catch (error) { toast(error.message); return false; }
  }
  async function publish() {
    if (state.dirty && !(await saveDraft(true))) return;
    if (!window.confirm('确认把当前草稿发布到公开官网？发布后访客会立即看到新内容。')) return;
    try { const result = await api('/api/admin/publish', { method: 'POST', body: '{}' }); state.version = result.version; state.publishedAt = result.publishedAt; state.published = clone(state.content); state.dirty = false; const scrollTop = $('#editor').scrollTop; renderEditor(); $('#editor').scrollTop = scrollTop; toast(`已发布到前端，当前版本 v${result.version}。`); }
    catch (error) { toast(error.message); }
  }
  async function discardDraft() {
    if (!state.dirty && state.draftUpdatedAt === state.publishedAt) { toast('当前没有需要放弃的修改。'); return; }
    if (!window.confirm('确认放弃当前草稿，并恢复为线上已发布内容？')) return;
    try { const result = await api('/api/admin/discard', { method: 'POST', body: '{}' }); state.content = result.draft; state.draftUpdatedAt = result.draftUpdatedAt; state.dirty = false; if (!Array.isArray(state.content.news)) state.content.news = []; if (state.active.type === 'page' && !state.content.pages.some(p => p.path === state.active.id)) state.active = { type: 'module', id: 'hero' }; if (state.active.type === 'news-edit' && !state.content.news.some(n => n.id === state.active.id)) state.active = { type: 'module', id: 'hero' }; renderAll(); toast('已恢复为线上版本。'); }
    catch (error) { toast(error.message); }
  }
  async function previewDraft() {
    if (state.dirty && !(await saveDraft(true))) return;
    let href = `/site.html?preview=1&t=${Date.now()}`;
    if (state.active.type === 'page') href = `${state.active.id}?preview=1&t=${Date.now()}`;
    if (state.active.type === 'news-edit') { const item = state.content.news.find(n => n.id === state.active.id); if (item) href = `/news/${encodeURIComponent(item.slug)}?preview=1&t=${Date.now()}`; }
    window.open(href, '_blank');
  }
  $('#saveBtn').addEventListener('click', () => saveDraft()); $('#publishBtn').addEventListener('click', publish); $('#discardBtn').addEventListener('click', discardDraft); $('#previewBtn').addEventListener('click', event => { event.preventDefault(); previewDraft(); });

  /* password + logout */
  function openPassword() { $('#passwordModal').hidden = false; $('#passwordError').textContent = ''; $('#currentPassword').value = ''; $('#newPassword').value = ''; $('#confirmPassword').value = ''; $('#currentPassword').focus(); }
  function closePassword() { $('#passwordModal').hidden = true; }
  $('#changePasswordBtn').addEventListener('click', openPassword); $('#noticeChangeBtn').addEventListener('click', openPassword); $('#closePasswordBtn').addEventListener('click', closePassword); $('#passwordModal').addEventListener('click', event => { if (event.target.id === 'passwordModal') closePassword(); });
  $('#passwordForm').addEventListener('submit', async event => {
    event.preventDefault(); const errorEl = $('#passwordError'); errorEl.textContent = ''; const current = $('#currentPassword').value, next = $('#newPassword').value, confirm = $('#confirmPassword').value;
    if (next.length < 10) { errorEl.textContent = '新密码至少需要 10 位。'; return; } if (next !== confirm) { errorEl.textContent = '两次输入的新密码不一致。'; return; }
    try { await api('/api/admin/password', { method: 'POST', body: JSON.stringify({ currentPassword: current, newPassword: next }) }); state.mustChange = false; $('#passwordNotice').hidden = true; closePassword(); toast('后台密码已更新。'); }
    catch (error) { errorEl.textContent = error.message; }
  });
  $('#logoutBtn').addEventListener('click', async () => { if (state.dirty && !window.confirm('当前有未保存修改，确认退出？')) return; await api('/api/logout', { method: 'POST', body: '{}' }).catch(() => {}); state.dirty = false; showLogin(); });
  window.addEventListener('beforeunload', event => { if (state.dirty) { event.preventDefault(); event.returnValue = ''; } });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !$('#passwordModal').hidden) closePassword(); });

  checkSession().catch(error => { console.error(error); showLogin(); $('#loginError').textContent = '无法连接后台服务，请确认已运行启动脚本。'; });
})();
