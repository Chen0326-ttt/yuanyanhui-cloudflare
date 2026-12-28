(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = value => String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const params = new URLSearchParams(location.search);
  const preview = params.get('preview') === '1';
  const normalizedPath = () => {
    let path = location.pathname.replace(/\/+$/, '') || '/';
    if (path === '/site' || path === '/site.html' || path === '/index.html') path = '/';
    return path;
  };

  const routes = ['/about', '/products', '/solutions', '/services', '/learning', '/news', '/careers'];
  const mobileRoutes = ['/about', '/products', '/solutions', '/services', '/learning', '/careers', '/contact'];
  const NEWS_CATEGORIES = { company: '公司动态', industry: '行业观察', tech: '技术分享', events: '活动与展会' };
  const NEWS_FALLBACK_IMAGES = { company: '/assets/banner.webp', industry: '/assets/software.webp', tech: '/assets/cells.webp', events: '/assets/molecule.webp' };

  function routeStyles() {
    if ($('#route-styles')) return;
    const style = document.createElement('style');
    style.id = 'route-styles';
    style.textContent = `
      [hidden]{display:none!important}
      .route-view{background:var(--bg);color:var(--ink);padding-top:64px;min-height:70vh}
      body.route-page .site-header{background:rgba(250,250,252,.92);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-bottom-color:rgba(0,0,0,.08);color:var(--ink)}
      body.route-page .desktop-nav a{color:#424245}body.route-page .desktop-nav a:hover{color:#000}
      .route-hero{position:relative;min-height:clamp(27rem,52vw,38rem);display:flex;align-items:flex-end;padding:clamp(5rem,8vw,7.5rem) var(--pad) clamp(3.2rem,5vw,5rem);background:#090c11;color:#f5f5f7;overflow:hidden;isolation:isolate}
      .route-hero__bg{position:absolute;inset:0;z-index:-2}.route-hero__bg img{width:100%;height:100%;object-fit:cover;filter:saturate(.62) contrast(1.06) brightness(.55)}
      .route-hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(6,10,15,.93) 0%,rgba(6,10,15,.76) 44%,rgba(6,10,15,.36) 100%),linear-gradient(180deg,rgba(5,8,12,.22),rgba(5,8,12,.8))}
      .route-hero__inner{width:min(100%,1240px);margin:0 auto;text-align:left}
      .route-breadcrumb{display:flex;flex-wrap:wrap;align-items:center;gap:.55rem;margin-bottom:1.35rem;color:rgba(245,245,247,.58);font-size:12px}.route-breadcrumb a{color:rgba(245,245,247,.76);transition:color .2s}.route-breadcrumb a:hover{color:#fff}.route-breadcrumb span[aria-hidden]{opacity:.45}
      .route-hero .eyebrow{color:#ff9c72;margin-bottom:.9rem}.route-hero h1{max-width:72rem;font-size:clamp(2.8rem,5.25vw,5.25rem);line-height:1.08;letter-spacing:-.055em;font-weight:700;text-wrap:balance}.route-hero p{max-width:44rem;margin-top:1.25rem;color:rgba(245,245,247,.7);font-size:clamp(1rem,1.15vw,1.12rem);line-height:1.8}
      .route-hero__level{position:absolute;right:var(--pad);top:6.5rem;font-family:var(--mono);font-size:.66rem;letter-spacing:.12em;color:rgba(245,245,247,.45)}
      .route-body{padding:clamp(4.5rem,8vw,7.5rem) var(--pad)}.route-container{width:min(100%,1240px);margin:0 auto}
      .route-block+.route-block{margin-top:clamp(4rem,7vw,6.5rem)}.route-block__head{max-width:780px;margin-bottom:clamp(2rem,3.5vw,3.2rem)}.route-block__head .overline,.route-overline{display:block;margin-bottom:.7rem;color:var(--orange);font-family:var(--mono);font-size:.68rem;letter-spacing:.1em;text-transform:uppercase}.route-block__head h2{font-size:clamp(2rem,3.5vw,3.7rem);line-height:1.15;letter-spacing:-.045em;font-weight:680;text-wrap:balance}.route-overview{max-width:880px;color:var(--muted);font-size:clamp(1.02rem,1.3vw,1.2rem);line-height:1.88;text-wrap:pretty}
      .route-highlights{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;margin-top:2.4rem;border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--line)}.route-highlight{padding:1.6rem 1.4rem;background:var(--bg)}.route-highlight strong{display:block;font-size:clamp(1.25rem,1.8vw,1.65rem);line-height:1.25;letter-spacing:-.025em}.route-highlight span{display:block;margin-top:.45rem;color:var(--muted);font-size:13px;line-height:1.65}
      .route-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(1rem,1.5vw,1.35rem);align-items:stretch}.route-card{position:relative;display:flex;flex-direction:column;min-width:0;border-radius:clamp(1.35rem,2vw,1.8rem);overflow:hidden;background:#fff;border:1px solid rgba(0,0,0,.055);transition:transform .45s var(--ease),box-shadow .45s ease}.route-card:hover{transform:translateY(-5px);box-shadow:0 18px 45px rgba(0,0,0,.08)}.route-card__media{height:clamp(13rem,21vw,18rem);overflow:hidden;background:#ddd}.route-card__media img{width:100%;height:100%;object-fit:cover;transition:transform .8s var(--ease)}.route-card:hover .route-card__media img{transform:scale(1.035)}.route-card__body{display:flex;flex-direction:column;flex:1;padding:clamp(1.35rem,2vw,1.85rem)}.route-card__tag{color:var(--orange);font-family:var(--mono);font-size:.66rem;letter-spacing:.08em;text-transform:uppercase}.route-card h3{margin-top:.65rem;font-size:clamp(1.35rem,2vw,1.85rem);line-height:1.25;letter-spacing:-.035em;font-weight:660;text-wrap:balance}.route-card p{margin-top:.7rem;color:var(--muted);font-size:15px;line-height:1.72}.route-card__link{margin-top:auto;padding-top:1.2rem;display:inline-flex;align-items:center;gap:.3rem;color:var(--orange);font-size:14px;font-weight:600}.route-card__link i{font-style:normal;transition:transform .3s var(--ease)}.route-card:hover .route-card__link i{transform:translateX(4px)}
      .route-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(1rem,2vw,2rem);counter-reset:step}.route-step{padding-top:1.2rem;border-top:1px solid var(--ink);counter-increment:step}.route-step::before{content:counter(step,decimal-leading-zero);display:block;margin-bottom:1.4rem;color:var(--orange);font-family:var(--mono);font-size:.68rem;letter-spacing:.08em}.route-step h3{font-size:clamp(1.15rem,1.55vw,1.45rem);line-height:1.3;letter-spacing:-.025em;font-weight:650}.route-step p{margin-top:.55rem;color:var(--muted);font-size:14px;line-height:1.72}
      .route-notice{padding:1.2rem 1.4rem;border-left:3px solid var(--orange);border-radius:0 14px 14px 0;background:var(--orange-soft);color:#754a37;font-size:14px;line-height:1.75}.route-cta{display:flex;align-items:center;justify-content:space-between;gap:2rem;padding:clamp(1.7rem,3.2vw,2.8rem) clamp(1.5rem,4vw,3.5rem);border-radius:clamp(1.35rem,2vw,1.8rem);background:#1d1d1f;color:#f5f5f7}.route-cta h2{font-size:clamp(1.45rem,2.3vw,2.25rem);line-height:1.3;letter-spacing:-.035em;font-weight:650;text-wrap:balance}.route-cta p{max-width:36rem;margin-top:.5rem;color:#a1a1a6;font-size:14px;line-height:1.7}.route-cta .btn{flex:none}
      .route-related{display:grid;grid-template-columns:repeat(3,1fr);gap:1rem}.route-related a{padding:1.25rem 1.35rem;border-radius:1rem;background:#fff;border:1px solid rgba(0,0,0,.06);transition:transform .35s var(--ease),border-color .3s}.route-related a:hover{transform:translateY(-3px);border-color:var(--orange)}.route-related small{display:block;color:var(--orange);font-size:11px}.route-related strong{display:block;margin-top:.4rem;font-size:16px;line-height:1.4}.route-related span{display:-webkit-box;margin-top:.35rem;color:var(--muted);font-size:13px;line-height:1.6;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .route-view .contact-panel{margin-top:0}.route-view .form-success{display:none}.route-view .form-success.is-visible{display:flex}
      .news-toolbar{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:2rem}.news-filter{min-height:36px;padding:.45rem .9rem;border:1px solid var(--line);border-radius:99px;background:#fff;color:var(--muted);font-size:13px;font-weight:600;transition:background-color .2s,color .2s,border-color .2s}.news-filter:hover{border-color:#aaa;color:var(--ink)}.news-filter.is-active{background:var(--ink);border-color:var(--ink);color:#fff}.news-count{margin-left:auto;color:var(--muted);font-size:12px}.news-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(1rem,1.6vw,1.45rem)}.news-card{display:flex;flex-direction:column;min-width:0;border-radius:clamp(1.35rem,2vw,1.8rem);overflow:hidden;background:#fff;border:1px solid rgba(0,0,0,.055);transition:transform .4s var(--ease),box-shadow .4s}.news-card:hover{transform:translateY(-5px);box-shadow:0 18px 44px rgba(0,0,0,.09)}.news-card__cover{position:relative;height:clamp(12.5rem,19vw,16.5rem);overflow:hidden;background:#15171b}.news-card__cover img{width:100%;height:100%;object-fit:cover;transition:transform .75s var(--ease)}.news-card:hover .news-card__cover img{transform:scale(1.04)}.news-card__badge{position:absolute;left:1rem;top:1rem;padding:.34rem .62rem;border-radius:99px;background:rgba(245,245,247,.9);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:var(--ink);font-size:11px;font-weight:650}.news-card__body{display:flex;flex-direction:column;flex:1;padding:clamp(1.3rem,1.9vw,1.7rem)}.news-card__meta{display:flex;align-items:center;gap:.65rem;color:var(--muted);font-size:11px}.news-card__meta span:first-child{color:var(--orange);font-weight:650}.news-card h2{margin-top:.7rem;font-size:clamp(1.35rem,1.8vw,1.75rem);line-height:1.3;letter-spacing:-.03em;font-weight:660;text-wrap:balance}.news-card p{margin-top:.65rem;color:var(--muted);font-size:14px;line-height:1.72;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.news-card__link{margin-top:auto;padding-top:1.2rem;color:var(--orange);font-size:13px;font-weight:650}.news-empty{padding:4rem 1.5rem;border-radius:1.6rem;background:#fff;border:1px dashed #cfd0d5;text-align:center;color:var(--muted)}.news-empty strong{display:block;color:var(--ink);font-size:1.35rem;margin-bottom:.55rem}.news-article{padding-top:clamp(3.5rem,7vw,6rem)}.news-article__layout{display:grid;grid-template-columns:minmax(0,760px) 260px;gap:clamp(2rem,6vw,6rem);align-items:start;max-width:1120px;margin:0 auto}.news-article__body{min-width:0}.news-article__body p{margin:0 0 1.35rem;color:#39393d;font-size:clamp(1rem,1.15vw,1.08rem);line-height:1.95;white-space:pre-line}.news-article__body h2{margin:2.6rem 0 1rem;font-size:clamp(1.55rem,2.4vw,2.2rem);line-height:1.3;letter-spacing:-.035em;font-weight:680}.news-article__aside{position:sticky;top:86px;padding:1.2rem;border-radius:1.2rem;background:#fff;border:1px solid rgba(0,0,0,.06)}.news-article__aside small{display:block;color:var(--orange);font:650 10px var(--mono);letter-spacing:.08em}.news-article__aside h2{margin:.55rem 0 1rem;font-size:1.05rem;line-height:1.4}.news-related-link{display:block;padding:.8rem 0;border-top:1px solid var(--line);font-size:13px;line-height:1.55;font-weight:600}.news-related-link:hover{color:var(--orange)}.news-article__back{display:inline-flex;margin-top:1.4rem;color:var(--orange);font-size:13px;font-weight:650}
      .route-view.route-anim [data-route-reveal]{clip-path:inset(0 0 100% 0 round 1rem);transform:translateY(3rem);transition:clip-path 1s cubic-bezier(.16,1,.3,1),transform 1s cubic-bezier(.16,1,.3,1)}.route-view.route-anim [data-route-reveal].is-route-visible{clip-path:inset(0% 0% 0% 0% round 1rem);transform:translateY(0)}
      .route-404{min-height:60vh;display:grid;place-items:center;padding:5rem var(--pad);text-align:center}.route-404 h1{font-size:clamp(2.5rem,6vw,5rem);letter-spacing:-.05em}.route-404 p{margin:1rem 0 1.8rem;color:var(--muted)}
      @media(max-width:900px){.route-cards{grid-template-columns:repeat(2,1fr)}.route-steps{grid-template-columns:repeat(2,1fr)}.route-related{grid-template-columns:repeat(2,1fr)}}
      @media(max-width:900px){.news-grid{grid-template-columns:repeat(2,1fr)}.news-article__layout{grid-template-columns:1fr}.news-article__aside{position:static}}
      @media(max-width:760px){.route-view{padding-top:56px}.route-hero{min-height:30rem;padding:4.6rem 1.25rem 3rem}.route-hero h1{font-size:clamp(2.35rem,10.6vw,3.6rem)}.route-hero__level{display:none}.route-body{padding:4rem 1.25rem}.route-cards,.route-steps,.route-related{grid-template-columns:1fr}.route-highlights{grid-template-columns:1fr}.route-cta{align-items:flex-start;flex-direction:column;gap:1.35rem;padding:1.5rem}.route-card__media{height:13rem}.route-related a{padding:1.1rem 1.2rem}}
      @media(max-width:760px){.news-grid{grid-template-columns:1fr}.news-count{margin-left:0;flex-basis:100%}.news-article__layout{gap:2rem}.news-article__body p{font-size:16px}}
    `;
    document.head.appendChild(style);
  }

  function applyShared(content) {
    const desktopLinks = $$('.desktop-nav a');
    desktopLinks.forEach((link, index) => { link.href = routes[index] || '/'; });
    const mobileLinks = $$('.mobile-menu__link');
    mobileLinks.forEach((link, index) => { link.href = mobileRoutes[index] || '/'; });
    const footerLinks = $$('.footer-nav a');
    const footerRoutes = ['/about', '/products', '/solutions', '/services', '/learning', '/news', '/careers', '/contact'];
    footerLinks.forEach((link, index) => { link.href = footerRoutes[index] || '/'; });
    const brand = $('.nav-brand'); if (brand) brand.href = '/';
    const cta = $('.nav-cta'); if (cta) { cta.href = '/contact'; cta.textContent = '联系我们'; }
    const footerStatement = $('.footer-brand p'); if (footerStatement && content.footer) footerStatement.textContent = content.footer.statement;
  }

  function setTitle(section, data, { subtle = false } = {}) {
    if (!section) return;
    const lines = $$('.section-title__line > span', section);
    if (lines[0]) lines[0].textContent = data.titleLine1 || '';
    if (lines[1]) {
      if (data.titleAccent) lines[1].innerHTML = `${esc(data.titleLine2 || '')}<em>${esc(data.titleAccent)}</em>`;
      else if (subtle) lines[1].innerHTML = `<span class="subtle">${esc(data.titleLine2 || '')}</span>`;
      else lines[1].textContent = data.titleLine2 || '';
    }
  }

  function setImage(selector, src) {
    if (!src) return;
    const image = $(selector);
    if (image) image.src = src;
  }

  function applyHome(content) {
    // Hero
    const hero = content.hero;
    const heroNote = $('.hero__note'); if (heroNote) heroNote.innerHTML = `<i></i>${esc(hero.eyebrow)}`;
    const heroLines = $$('[data-hero-line]');
    if (heroLines[0]) heroLines[0].textContent = hero.titleLine1;
    if (heroLines[1]) {
      const chars = Array.from(hero.titleLine2 || '');
      const cut = Math.max(0, chars.length - 5);
      heroLines[1].innerHTML = `${esc(chars.slice(0, cut).join(''))}<span class="hero__mobile-break">${esc(chars.slice(cut).join(''))}</span>`;
    }
    const heroCopy = $('.hero__copy'); if (heroCopy) heroCopy.textContent = hero.description;
    const actions = $$('.hero .actions > *');
    if (actions[0]) { actions[0].href = hero.primaryLink || '/about'; actions[0].innerHTML = `${esc(hero.primaryLabel)} <span aria-hidden="true">→</span>`; }
    if (actions[1]) { actions[1].href = hero.secondaryLink || '/products'; actions[1].textContent = hero.secondaryLabel; }
    const pillars = $('.hero__pillars'); if (pillars) pillars.innerHTML = (hero.pillars || []).map(item => `<li>${esc(item)}</li>`).join('');
    setImage('.hero .hero__img', hero.image);

    // About
    const about = content.about, aboutSec = $('#about');
    const aboutEyebrow = $('.eyebrow', aboutSec); if (aboutEyebrow) aboutEyebrow.textContent = about.eyebrow;
    setTitle(aboutSec, about); $('.lead', aboutSec).textContent = about.lead;
    setImage('.about-photo img', about.image);
    const quote = $('.about-quote blockquote'); if (quote) quote.innerHTML = esc(about.quoteTitle).replace('，', '，<br>');
    const quoteBody = $('.about-quote p'); if (quoteBody) quoteBody.textContent = about.quoteBody;
    $$('.value', aboutSec).forEach((item, i) => { const value = about.values[i]; if (!value) return; $('.value__num', item).textContent = value.label; $('h3', item).textContent = value.title; $('p', item).textContent = value.description; });

    // Products
    const products = content.products, productsSec = $('#products');
    $('.eyebrow', productsSec).textContent = products.eyebrow; setTitle(productsSec, products); $('.lead', productsSec).textContent = products.lead;
    $$('.product-bento .tile', productsSec).forEach((tile, i) => { const item = products.cards[i]; if (!item) return; $('.tile__eyebrow', tile).textContent = item.tag; $('h3', tile).textContent = item.title; $('p', tile).textContent = item.description; const link = $('.tile__link', tile); link.href = item.href; link.innerHTML = `${esc(item.linkLabel)} <i>›</i>`; const img = $('img', tile); if (img && item.image) img.src = item.image; });

    // Solutions
    const solutions = content.solutions, solutionsSec = $('#solutions');
    $('.eyebrow', solutionsSec).textContent = solutions.eyebrow; setTitle(solutionsSec, solutions); $('.lead', solutionsSec).textContent = solutions.lead;
    $$('.solution-tab', solutionsSec).forEach((tab, i) => { if (solutions.tabs[i]) tab.textContent = solutions.tabs[i].label; });
    $$('.solution-panel', solutionsSec).forEach((panel, i) => { const item = solutions.tabs[i]; if (!item) return; $('.solution-copy__label', panel).textContent = item.english; $('.solution-copy h3', panel).textContent = item.title; $('.solution-copy p', panel).textContent = item.description; $$('.solution-points li', panel).forEach((li, j) => { li.textContent = item.points[j] || ''; }); const link = $('.solution-copy .text-link', panel); link.href = item.href || '/contact'; link.innerHTML = `${esc(item.ctaLabel)} <i>›</i>`; const img = $('img', panel); if (img && item.image) img.src = item.image; });

    // Services
    const services = content.services, servicesSec = $('#services');
    $('.eyebrow', servicesSec).textContent = services.eyebrow; setTitle(servicesSec, services, { subtle: true }); $('.lead', servicesSec).textContent = services.lead;
    $$('.service', servicesSec).forEach((itemEl, i) => { const item = services.items[i]; if (!item) return; $('h3', itemEl).textContent = item.title; $('p', itemEl).textContent = item.description; });
    $('.service-cta strong').textContent = services.ctaTitle; $('.service-cta span').textContent = services.ctaText; const serviceBtn = $('.service-cta .btn'); serviceBtn.textContent = services.ctaButton; serviceBtn.href = services.ctaHref || '/contact';

    // Learning and news strip
    const learning = content.learning, learnSec = $('#learning');
    $('.eyebrow', learnSec).textContent = learning.eyebrow; setTitle(learnSec, learning); $('.lead', learnSec).textContent = learning.lead;
    $$('.story-grid .story', learnSec).forEach((story, i) => { const item = learning.stories[i]; if (!item) return; $('.story__meta span:first-child', story).textContent = item.meta; $('.story__meta span:last-child', story).textContent = item.code; $('h3', story).textContent = item.title; $('p', story).textContent = item.description; const link = $('.story .text-link', story); if (link) { link.innerHTML = `${esc(item.linkLabel)} <i>›</i>`; link.dataset.toast = `即将前往：${item.linkLabel}`; link.dataset.href = item.href || ''; } const img = $('.story__media img', story); if (img && item.image) img.src = item.image; });
    $('.news-strip__head h3').textContent = learning.newsTitle; $('.news-strip__head span').textContent = learning.newsSubtitle;
    $$('.news-link', learnSec).forEach((link, i) => { const item = learning.newsChannels[i]; if (!item) return; link.querySelector('span').textContent = item.label; link.dataset.href = item.href || ''; link.dataset.toast = `即将前往：${item.label}`; });

    // Careers
    const careers = content.careers, careersSec = $('#careers');
    $('.eyebrow', careersSec).textContent = careers.eyebrow; setTitle(careersSec, careers); $('.lead', careersSec).textContent = careers.lead;
    const careerActions = $$('.careers__roles').length ? $$('.career-action-proxy') : [];
    const careerButtons = $$('#careers .actions > *');
    if (careerButtons[0]) { careerButtons[0].textContent = careers.primaryLabel; careerButtons[0].dataset.toast = careers.primaryHint; }
    if (careerButtons[1]) { careerButtons[1].href = careers.secondaryLink || '/careers/why'; careerButtons[1].innerHTML = `${esc(careers.secondaryLabel)} <i>›</i>`; }
    $('.careers__roles').textContent = careers.roles; setImage('.career-media img', careers.image); $('.career-tag').textContent = careers.imageTag;

    // Contact
    const contact = content.contact, contactSec = $('#contact');
    $('.eyebrow', contactSec).textContent = contact.eyebrow; setTitle(contactSec, contact); $('.lead', contactSec).textContent = contact.lead;
    const company = $('#contact .contact-info h3'); const companyChars = Array.from(contact.companyName || ''); const companyCut = companyChars.length > 7 ? 7 : companyChars.length; company.innerHTML = `${esc(companyChars.slice(0, companyCut).join(''))}<br>${esc(companyChars.slice(companyCut).join(''))}`;
    const detailValues = [contact.location, contact.address, contact.phone, contact.email, contact.partner];
    $$('#contact .contact-info dl dd').forEach((dd, i) => { dd.textContent = detailValues[i] || ''; dd.classList.toggle('pending', i > 0 && detailValues[i] === '待补充'); });
    $('#contact .contact-info small').textContent = contact.note; $('#contact .contact-form h3').textContent = contact.formTitle; $('#contact .contact-form > p').textContent = contact.formIntro; $('#contact .contact-form__foot p').textContent = contact.prototypeNote; $('#contact .contact-form__foot .btn').textContent = contact.submitLabel;

    // Module visibility and order.
    const map = { hero: $('#top'), about: $('#about'), products: $('#products'), solutions: $('#solutions'), services: $('#services'), learning: $('#learning'), careers: $('#careers'), contact: $('#contact') };
    const main = $('#main');
    (content.modules || []).forEach(module => { const section = map[module.id]; if (!section) return; section.hidden = !module.visible; main.appendChild(section); });
  }

  function pageHref(page) { return page === '/' ? '/' : page; }

  function breadcrumbs(page, content) {
    const parts = [`<a href="/">首页</a>`];
    if (page.level === 3) {
      const parent = content.pages.find(p => p.path === page.parentPath);
      parts.push(`<span aria-hidden="true">/</span><a href="${esc(parent?.path || page.parentPath)}">${esc(parent?.label || page.parentLabel)}</a>`);
    }
    parts.push(`<span aria-hidden="true">/</span><span aria-current="page">${esc(page.label || page.title)}</span>`);
    return parts.join('');
  }

  function renderCards(cards, level) {
    if (!cards || !cards.length) return '';
    return `<div class="route-cards">${cards.map(item => {
      const image = item.image ? `<div class="route-card__media"><img src="${esc(item.image)}" alt="${esc(item.title)}" loading="lazy"></div>` : '';
      const tag = item.tag ? `<span class="route-card__tag">${esc(item.tag)}</span>` : '';
      const link = item.href && item.linkLabel ? `<a class="route-card__link" href="${esc(item.href)}">${esc(item.linkLabel)} <i>›</i></a>` : '';
      return `<article class="route-card${item.image ? ' has-image' : ''}" data-route-reveal>${image}<div class="route-card__body">${tag}<h3>${esc(item.title)}</h3><p>${esc(item.description)}</p>${link}</div></article>`;
    }).join('')}</div>`;
  }

  function renderSteps(steps) {
    if (!steps || !steps.length) return '';
    return `<div class="route-steps">${steps.map(step => `<article class="route-step" data-route-reveal><h3>${esc(step.title)}</h3><p>${esc(step.description)}</p></article>`).join('')}</div>`;
  }

  function renderContactBlock(contact) {
    return `<div class="contact-panel" data-route-reveal>
      <div class="contact-info"><svg class="brand-logo brand-logo--light" viewBox="0 0 45.24 12.11" aria-label="源研汇 Primeworks"><use href="#yyh-logo"></use></svg><h3>${esc(contact.companyName)}</h3><dl><div><dt>所在地</dt><dd>${esc(contact.location)}</dd></div><div><dt>办公地址</dt><dd class="pending">${esc(contact.address)}</dd></div><div><dt>联系电话</dt><dd class="pending">${esc(contact.phone)}</dd></div><div><dt>商务邮箱</dt><dd class="pending">${esc(contact.email)}</dd></div><div><dt>商务合作</dt><dd class="pending">${esc(contact.partner)}</dd></div></dl><small>${esc(contact.note)}</small></div>
      <form class="contact-form" data-route-contact novalidate><h3>${esc(contact.formTitle)}</h3><p>${esc(contact.formIntro)}</p><div class="form-grid"><div class="field"><label for="route-name">姓名 *</label><input id="route-name" name="name" type="text" placeholder="如何称呼你" required></div><div class="field"><label for="route-org">单位 / 机构 *</label><input id="route-org" name="org" type="text" placeholder="学校、公司或机构名称" required></div><div class="field"><label for="route-interest">咨询方向 *</label><select id="route-interest" name="interest" required><option value="" selected disabled>请选择</option><option>产品与应用</option><option>行业解决方案</option><option>服务与支持</option><option>商务合作</option><option>其他</option></select></div><div class="field"><label for="route-contact">联系方式 *</label><input id="route-contact" name="contact" type="text" placeholder="邮箱或手机号" required></div><div class="field field--full"><label for="route-brief">需求简述</label><textarea id="route-brief" name="brief" placeholder="例如：实验室仪器选型、数据处理平台、技术咨询……"></textarea></div></div><div class="contact-form__foot"><p>${esc(contact.prototypeNote)}</p><button class="btn btn--small" type="submit">${esc(contact.submitLabel)}</button></div><div class="form-success" data-form-success role="status" aria-live="polite"><span class="form-success__icon">✓</span><h3>谢谢，<br>我们已记下这个问题。</h3><p>这是交互原型，信息尚未发送。正式上线时，表单将接入源研汇官方收件渠道。</p><button type="button" data-form-reset>返回并修改信息</button></div></form>
    </div>`;
  }

  function formatNewsDate(value) {
    const parts = String(value || '').split('-'); if (parts.length !== 3) return value || '';
    return `${parts[0]}年${Number(parts[1])}月${Number(parts[2])}日`;
  }

  function renderNewsCards(items) {
    if (!items.length) return `<div class="news-empty"><strong>还没有已发布的新闻</strong>在后台“新闻管理”中新建并保存草稿，点击“发布到前端”后会显示在这里。</div>`;
    return `<div class="news-grid">${items.map(item => {
      const category = NEWS_CATEGORIES[item.category] || '新闻';
      const cover = item.coverImage || NEWS_FALLBACK_IMAGES[item.category] || '/assets/banner.webp';
      return `<article class="news-card" data-news-category="${esc(item.category)}" data-route-reveal><a class="news-card__cover" href="/news/${encodeURIComponent(item.slug)}"><img src="${esc(cover)}" alt="${esc(item.title)}" loading="lazy"><span class="news-card__badge">${esc(category)}</span></a><div class="news-card__body"><div class="news-card__meta"><span>${esc(category)}</span><time datetime="${esc(item.date)}">${esc(formatNewsDate(item.date))}</time></div><h2><a href="/news/${encodeURIComponent(item.slug)}">${esc(item.title)}</a></h2><p>${esc(item.summary || '')}</p><a class="news-card__link" href="/news/${encodeURIComponent(item.slug)}">阅读全文 ›</a></div></article>`;
    }).join('')}</div>`;
  }

  function newsToolbarHtml(active = 'all') {
    const buttons = [['all', '全部'], ...Object.entries(NEWS_CATEGORIES)].map(([value, label]) => `<button class="news-filter ${active === value ? 'is-active' : ''}" type="button" data-news-filter="${value}">${esc(label)}</button>`).join('');
    return `<div class="news-toolbar" role="group" aria-label="按栏目筛选新闻">${buttons}</div>`;
  }

  function renderNewsBody(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const blocks = []; let paragraph = [];
    const flush = () => { if (paragraph.length) { blocks.push(`<p>${paragraph.join('<br>')}</p>`); paragraph = []; } };
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) { flush(); continue; }
      if (trimmed.startsWith('## ')) { flush(); const title = trimmed.slice(3).trim(); if (title) blocks.push(`<h2>${esc(title)}</h2>`); continue; }
      paragraph.push(esc(trimmed));
    }
    flush();
    return blocks.join('') || '<p>该新闻正文尚在整理中。</p>';
  }

  function bindNewsFilters(view) {
    const toolbar = $('.news-toolbar', view); if (!toolbar) return;
    toolbar.addEventListener('click', event => {
      const button = event.target.closest('[data-news-filter]'); if (!button) return;
      const filter = button.dataset.newsFilter;
      $$('.news-filter', toolbar).forEach(btn => btn.classList.toggle('is-active', btn === button));
      const cards = $$('.news-card', view); let shown = 0;
      cards.forEach(card => { const match = filter === 'all' || card.dataset.newsCategory === filter; card.hidden = !match; if (match) shown += 1; });
      const count = $('.news-count', view); if (count) count.textContent = `共 ${shown} 篇新闻`;
    });
  }

  function renderNewsArticle(item, content) {
    routeStyles(); document.body.classList.add('route-page');
    const main = $('#main'); if (main) main.hidden = true; const old = $('#route-view'); if (old) old.remove();
    const view = document.createElement('main'); view.id = 'route-view'; view.className = 'route-view';
    const category = NEWS_CATEGORIES[item.category] || '新闻动态'; const channelPath = `/news/${item.category}`;
    const cover = item.coverImage || NEWS_FALLBACK_IMAGES[item.category] || '/assets/banner.webp';
    const related = (content.news || []).filter(n => n.id !== item.id && n.category === item.category).slice(0, 4);
    const fallbackRelated = related.length ? related : (content.news || []).filter(n => n.id !== item.id).slice(0, 4);
    view.innerHTML = `<header class="route-hero"><div class="route-hero__bg"><img src="${esc(cover)}" alt="" fetchpriority="high"></div><div class="route-hero__inner"><nav class="route-breadcrumb" aria-label="面包屑"><a href="/">首页</a><span aria-hidden="true">/</span><a href="/news">新闻动态</a><span aria-hidden="true">/</span><a href="${channelPath}">${esc(category)}</a></nav><p class="eyebrow">${esc(category)} · ${esc(formatNewsDate(item.date))}</p><h1>${esc(item.title)}</h1><p>${esc(item.summary || '')}</p></div></header><div class="route-body news-article"><div class="news-article__layout"><article class="news-article__body" data-route-reveal>${renderNewsBody(item.body)}<a class="news-article__back" href="${channelPath}">← 返回${esc(category)}</a></article><aside class="news-article__aside" data-route-reveal><small>ARTICLE INFO</small><h2>${esc(category)}</h2><p style="color:var(--muted);font-size:13px;line-height:1.8;margin:0">发布日期：${esc(formatNewsDate(item.date))}<br>来源：${esc(item.author || '源研汇')}</p>${fallbackRelated.length ? `<div style="margin-top:1.2rem"><small>MORE STORIES</small>${fallbackRelated.map(n => `<a class="news-related-link" href="/news/${encodeURIComponent(n.slug)}">${esc(n.title)}</a>`).join('')}</div>` : ''}</aside></div></div>`;
    $('.site-footer').before(view); document.title = `${item.title} · 源研汇`; animateRoute(view);
  }

  function renderRoute(page, content) {
    routeStyles();
    document.body.classList.add('route-page');
    const main = $('#main'); if (main) main.hidden = true;
    const old = $('#route-view'); if (old) old.remove();
    const view = document.createElement('main'); view.id = 'route-view'; view.className = 'route-view';
    const heroImage = page.heroImage || '/assets/banner.webp';
    let body = '';
    const allNews = [...(content.news || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (page.path === '/news') {
      body = `<div class="route-container"><div class="news-toolbar-wrap">${newsToolbarHtml('all')}</div>${renderNewsCards(allNews)}<p class="news-count" style="margin-top:1.4rem">共 ${allNews.length} 篇已发布新闻</p></div>`;
    } else if (page.parentPath === '/news' && page.level === 3) {
      const category = page.path.split('/').pop(); const filtered = allNews.filter(item => item.category === category);
      body = `<div class="route-container">${page.overview ? `<section class="route-block" data-route-reveal><span class="route-overline">CHANNEL / 栏目说明</span><p class="route-overview">${esc(page.overview)}</p></section>` : ''}<section class="route-block"><div class="route-block__head"><span class="route-overline">LATEST / 最新发布</span><h2>${esc(NEWS_CATEGORIES[category] || page.label)}新闻</h2></div>${renderNewsCards(filtered)}</section><div class="news-article__back" style="display:inline-flex"><a href="/news">← 查看全部新闻</a></div>${page.notice ? `<section class="route-block"><div class="route-notice">${esc(page.notice)}</div></section>` : ''}</div>`;
    } else if (page.kind === 'contact') {
      body = `<div class="route-container">${renderContactBlock(content.contact)}</div>`;
    } else {
      const overview = page.overview || page.overviewTitle ? `<section class="route-block" data-route-reveal><span class="route-overline">OVERVIEW / 概览</span>${page.overviewTitle ? `<div class="route-block__head"><h2>${esc(page.overviewTitle)}</h2></div>` : ''}<p class="route-overview">${esc(page.overview || '')}</p>${page.highlights?.length ? `<div class="route-highlights">${page.highlights.map(h => `<div class="route-highlight"><strong>${esc(h.title)}</strong><span>${esc(h.description)}</span></div>`).join('')}</div>` : ''}</section>` : '';
      const cards = page.cards?.length ? `<section class="route-block"><div class="route-block__head"><span class="route-overline">${page.level === 2 ? 'EXPLORE / 内容入口' : 'CAPABILITIES / 核心内容'}</span><h2>${page.level === 2 ? '选择你关心的方向' : '围绕真实需求展开'}</h2></div>${renderCards(page.cards, page.level)}</section>` : '';
      const steps = page.steps?.length ? `<section class="route-block"><div class="route-block__head"><span class="route-overline">WORKFLOW / 工作方式</span><h2>清晰的步骤，可靠的协作。</h2></div>${renderSteps(page.steps)}</section>` : '';
      const notice = page.notice ? `<section class="route-block" data-route-reveal><div class="route-notice">${esc(page.notice)}</div></section>` : '';
      const ctaBlock = page.cta?.title ? `<section class="route-block" data-route-reveal><div class="route-cta"><div><h2>${esc(page.cta.title)}</h2><p>${esc(page.cta.text || '')}</p></div><a class="btn" href="${esc(page.cta.href || '/contact')}">${esc(page.cta.label || '联系我们')} <span aria-hidden="true">→</span></a></div></section>` : '';
      const related = page.level === 3 && page.related?.length ? `<section class="route-block"><div class="route-block__head"><span class="route-overline">RELATED / 相关内容</span><h2>继续了解同一主题。</h2></div><div class="route-related">${page.related.map(r => `<a href="${esc(r.href)}"><small>${esc(r.label || '相关页面')}</small><strong>${esc(r.title)}</strong><span>${esc(r.description || '')}</span></a>`).join('')}</div></section>` : '';
      body = `<div class="route-container">${[overview, cards, steps, notice, ctaBlock, related].filter(Boolean).join('')}</div>`;
    }
    view.innerHTML = `<header class="route-hero"><div class="route-hero__bg"><img src="${esc(heroImage)}" alt="" fetchpriority="high"></div><div class="route-hero__inner"><nav class="route-breadcrumb" aria-label="面包屑">${breadcrumbs(page, content)}</nav><p class="eyebrow">${esc(page.eyebrow || page.parentLabel || page.label)}</p><h1>${esc(page.title)}</h1><p>${esc(page.lead)}</p></div></header><div class="route-body">${body}</div>`;
    $('.site-footer').before(view);
    document.title = `${page.label || page.title} · 源研汇`;
    bindRouteContact(view);
    bindNewsFilters(view);
    animateRoute(view);
  }

  function renderNotFound() {
    routeStyles(); const main = $('#main'); if (main) main.hidden = true;
    document.body.classList.add('route-page');
    const view = document.createElement('main'); view.id = 'route-view'; view.className = 'route-view';
    view.innerHTML = `<div class="route-404"><div><span class="route-overline">404 / NOT FOUND</span><h1>这个页面暂时不存在。</h1><p>可能是链接已经调整，返回首页或查看产品与应用。</p><a class="btn" href="/">返回首页</a></div></div>`;
    $('.site-footer').before(view);
  }

  function bindRouteContact(view) {
    const form = $('[data-route-contact]', view); if (!form) return;
    const success = $('[data-form-success]', form);
    form.addEventListener('submit', event => {
      event.preventDefault(); let firstInvalid = null;
      $$('[required]', form).forEach(field => { const valid = field.checkValidity() && String(field.value || '').trim(); field.classList.toggle('field-invalid', !valid); field.setAttribute('aria-invalid', String(!valid)); if (!valid && !firstInvalid) firstInvalid = field; });
      if (firstInvalid) { firstInvalid.focus(); return; }
      success.classList.add('is-visible'); success.setAttribute('aria-hidden', 'false');
    });
    $$('input,select,textarea', form).forEach(field => { const clear = () => { if (field.getAttribute('aria-invalid') === 'true' && field.checkValidity()) { field.classList.remove('field-invalid'); field.setAttribute('aria-invalid', 'false'); } }; field.addEventListener('input', clear); field.addEventListener('change', clear); });
    const reset = $('[data-form-reset]', form); if (reset) reset.addEventListener('click', () => { success.classList.remove('is-visible'); success.setAttribute('aria-hidden', 'true'); $('#route-name').focus(); });
  }

  function animateRoute(view) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.gsap) return;
    const items = $$('[data-route-reveal]', view);
    items.forEach((item, index) => {
      gsap.fromTo(item, { y: 54, clipPath: 'inset(0 0 100% 0 round 1rem)' }, { y: 0, clipPath: 'inset(0% 0% 0% 0% round 1rem)', duration: 1.05, delay: 2.18 + Math.min(index, 5) * 0.06, ease: 'power4.out', clearProps: 'clipPath,transform' });
    });
  }

  // Upgrade old toast-only links on the homepage into real page navigation.
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-href]');
    if (!target) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (target.dataset.href) location.href = target.dataset.href;
  }, true);

  fetch(`/api/content${preview ? '?preview=1' : ''}`, { credentials: 'same-origin', cache: 'no-store' })
    .then(response => { if (!response.ok) throw new Error('content request failed'); return response.json(); })
    .then(({ content }) => {
      if (!content) return;
      applyShared(content);
      const path = normalizedPath();
      if (path === '/') {
        document.body.classList.remove('route-page');
        routeStyles(); applyHome(content);
        if (preview) {
          const badge = document.createElement('div'); badge.textContent = '草稿预览 · 尚未发布'; badge.style.cssText = 'position:fixed;z-index:9000;right:12px;bottom:12px;padding:8px 12px;border-radius:99px;background:#1d1d1f;color:#fff;font:12px/1.2 sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.2);'; document.body.appendChild(badge);
        }
      } else {
        const page = content.pages.find(item => item.path === path);
        if (page) renderRoute(page, content);
        else if (path.startsWith('/news/')) {
          let slug = path.slice('/news/'.length); try { slug = decodeURIComponent(slug); } catch {}
          const article = (content.news || []).find(item => item.slug === slug);
          if (article) renderNewsArticle(article, content); else renderNotFound();
        } else renderNotFound();
        if (preview) {
          const badge = document.createElement('div'); badge.textContent = '草稿预览 · 尚未发布'; badge.style.cssText = 'position:fixed;z-index:9000;right:12px;bottom:12px;padding:8px 12px;border-radius:99px;background:#1d1d1f;color:#fff;font:12px/1.2 sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.2);'; document.body.appendChild(badge);
        }
      }
      if (path === '/') setTimeout(() => { window.ScrollTrigger?.refresh(); window.dispatchEvent(new Event('resize')); }, 120);
    })
    .catch(error => console.warn('[CMS] content could not be loaded:', error));
})();
