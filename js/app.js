'use strict';

const $ = selector => document.querySelector(selector);
const storageKey = 'hy_portfolio_lang';
const supported = ['ko', 'en'];

if (!location.hash && 'scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
if (!location.hash) {
  window.scrollTo(0, 0);
}
function initialLanguage() {
  const query = new URLSearchParams(location.search).get('lang');
  if (supported.includes(query)) return query;
  try {
    const saved = localStorage.getItem(storageKey);
    if (supported.includes(saved)) return saved;
  } catch { /* Storage may be blocked. */ }
  return 'ko';
}

let lang = initialLanguage();
let data;
const t = field => field[lang];
const filters = { publications: 'all', tools: 'all' };

// Strings passed to append are always text nodes, including names and titles.
function el(tag, classes, ...children) {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  node.append(...children);
  return node;
}
const div = (classes, ...children) => el('div', classes, ...children);
const paragraph = value => el('p', '', t(value));
const fact = (label, ...content) => div('', el('dt', '', t(label)), el('dd', '', ...content));
const appointment = id => data.cv.timeline.find(row => row.id === id);

function link(url, label, classes = '') {
  const anchor = el('a', classes, label);
  const target = new URL(url, document.baseURI);
  if (!['https:', 'http:', 'mailto:', 'tel:'].includes(target.protocol)) {
    throw new Error('Unsupported link protocol');
  }
  anchor.href = url;
  return anchor;
}

function external(url, label, classes) {
  const anchor = link(url, label, classes);
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.title = t(data.ui.controls.newTab);
  anchor.append(' ↗');
  return anchor;
}

function academicLinks(classes) {
  return ['googleScholar', 'orcid'].map(key =>
    external(data.contact[key], t(data.ui.contact[key]), classes));
}

function setActive(button, active) {
  button.classList.toggle('active', active);
  button.setAttribute('aria-pressed', String(active));
}

function setMenu(open) {
  $('#main-nav').classList.toggle('open', open);
  const toggle = $('.nav-toggle');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', t(data.ui.controls[open ? 'closeMenu' : 'openMenu']));
}

function renderHeader() {
  const { meta, profile, hero, ui } = data;
  document.documentElement.lang = lang;
  document.title = t(meta.title);
  $('meta[name="description"]').content = t(meta.description);
  $('.skip').textContent = t(ui.controls.skipToContent);
  $('.wordmark strong').textContent = t(profile.name) + (lang === 'ko' ? ' ' : ', ') + profile.degree;
  $('.wordmark span').textContent = t(hero.eyebrow);
  $('#main-nav').setAttribute('aria-label', t(ui.controls.mainNav));
  $('#main-nav').replaceChildren(...Object.entries(ui.nav).map(([id, label]) => link('#' + id, t(label))));
  $('.lang-switch').setAttribute('aria-label', t(ui.controls.language));
  for (const button of document.querySelectorAll('[data-lang]')) {
    const code = button.dataset.lang;
    setActive(button, code === lang);
    button.setAttribute('aria-label', t(code === 'ko' ? ui.controls.selectKorean : ui.controls.selectEnglish));
  }
  setMenu(false);
}

function renderHero() {
  const { hero, profile, ui } = data;
  $('.eyebrow').textContent = t(hero.eyebrow);
  const heading = $('#hero-heading');
  heading.replaceChildren();
  const emphasis = t(hero.emphasis);
  t(hero.slogan).split('\n').forEach((line, index) => {
    if (index) heading.append(el('br'));
    line.split(emphasis).forEach((part, i) => {
      if (i) heading.append(el('em', '', emphasis));
      heading.append(part);
    });
  });
  $('.hero-summary').textContent = t(hero.summary);
  $('.hero-actions').replaceChildren(
    link('#research', t(hero.actions.research), 'btn btn-primary'),
    link('#teaching', t(hero.actions.teaching), 'btn btn-ghost'),
    ...academicLinks('btn btn-ghost')
  );
  $('.hero-meta').replaceChildren(...['affiliation', 'title'].map(key => fact(ui.profile[key], t(profile[key]))));
  $('.network-svg').setAttribute('aria-label', t(hero.network.ariaLabel));
  renderNodes();
}

function renderNodes() {
  for (const node of data.hero.network.nodes) {
    const text = $('[data-node-id="' + node.id + '"]');
    text.textContent = t(node.label);
    // Limit wide fallback fonts to the circle base diameter minus side padding.
    text.removeAttribute('textLength');
    const circle = text.previousElementSibling;
    const baseR = Number(circle.dataset.baseR || circle.getAttribute('r'));
    const width = baseR * 2 - 18;
    if (text.getComputedTextLength?.() > width) {
      text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      text.setAttribute('textLength', width);
    }
  }
}

let networkAnimStarted = false;
function startNetworkAnimation() {
  if (networkAnimStarted) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  networkAnimStarted = true;

  const nodeConfigs = [
    { id: 'node-healthspan', baseX: 106, baseY: 92, ampX: 11, ampY: 13, freqX: 0.72, freqY: 0.58, phase: 0.0, rAmp: 0.055, rFreq: 0.95 },
    { id: 'node-geroprotectors', baseX: 296, baseY: 98, ampX: 12, ampY: 11, freqX: 0.61, freqY: 0.76, phase: 1.7, rAmp: 0.05, rFreq: 0.84 },
    { id: 'node-microbiome', baseX: 284, baseY: 274, ampX: 13, ampY: 12, freqX: 0.55, freqY: 0.67, phase: 3.3, rAmp: 0.06, rFreq: 0.78 },
    { id: 'node-neurodegeneration', baseX: 108, baseY: 270, ampX: 11, ampY: 12, freqX: 0.68, freqY: 0.53, phase: 4.8, rAmp: 0.052, rFreq: 0.89 }
  ].map(cfg => {
    const group = $('[data-node-group="' + cfg.id + '"]');
    const circle = group?.querySelector('circle');
    const baseR = Number(circle?.dataset.baseR || circle?.getAttribute('r') || 60);
    return { ...cfg, group, circle, baseR, x: cfg.baseX, y: cfg.baseY };
  });

  const nodeMap = Object.fromEntries(nodeConfigs.map(n => [n.id, n]));
  const lines = [...document.querySelectorAll('.network-links line')].map(line => ({
    el: line,
    from: nodeMap[line.dataset.from],
    to: nodeMap[line.dataset.to]
  }));

  const dotConfigs = [
    { idx: 0, baseX: 202, baseY: 48, baseR: 5.5, ampX: 10, ampY: 7, freq: 0.85, phase: 0.4, centroidWeight: 0.35 },
    { idx: 1, baseX: 198, baseY: 183, baseR: 8.5, ampX: 6, ampY: 6, freq: 0.95, phase: 1.5, centroidWeight: 0.75 },
    { idx: 2, baseX: 354, baseY: 188, baseR: 5.0, ampX: 7, ampY: 11, freq: 0.74, phase: 2.6, centroidWeight: 0.3 },
    { idx: 3, baseX: 46, baseY: 180, baseR: 5.0, ampX: 7, ampY: 10, freq: 0.79, phase: 3.8, centroidWeight: 0.3 },
    { idx: 4, baseX: 194, baseY: 324, baseR: 6.5, ampX: 11, ampY: 7, freq: 0.69, phase: 5.0, centroidWeight: 0.4 },
    { idx: 5, baseX: 248, baseY: 146, baseR: 4.2, ampX: 9, ampY: 9, freq: 1.05, phase: 2.1, centroidWeight: 0.5 }
  ].map(cfg => ({ ...cfg, el: $('[data-dot="' + cfg.idx + '"]') }));

  const baseCentroidX = nodeConfigs.reduce((s, n) => s + n.baseX, 0) / nodeConfigs.length;
  const baseCentroidY = nodeConfigs.reduce((s, n) => s + n.baseY, 0) / nodeConfigs.length;

  function tick(nowMs) {
    if (!document.hidden) {
      const sec = nowMs * 0.001;
      let sumX = 0;
      let sumY = 0;

      for (const n of nodeConfigs) {
        if (!n.group || !n.circle) continue;
        n.x = n.baseX + n.ampX * Math.sin(sec * n.freqX + n.phase);
        n.y = n.baseY + n.ampY * Math.cos(sec * n.freqY + n.phase * 1.15);
        const r = n.baseR * (1 + n.rAmp * Math.sin(sec * n.rFreq + n.phase * 0.8));
        n.group.setAttribute('transform', `translate(${n.x.toFixed(2)} ${n.y.toFixed(2)})`);
        n.circle.setAttribute('r', r.toFixed(2));
        sumX += n.x;
        sumY += n.y;
      }

      for (const l of lines) {
        if (!l.from || !l.to) continue;
        l.el.setAttribute('x1', l.from.x.toFixed(2));
        l.el.setAttribute('y1', l.from.y.toFixed(2));
        l.el.setAttribute('x2', l.to.x.toFixed(2));
        l.el.setAttribute('y2', l.to.y.toFixed(2));
      }

      const shiftX = sumX / nodeConfigs.length - baseCentroidX;
      const shiftY = sumY / nodeConfigs.length - baseCentroidY;

      for (const d of dotConfigs) {
        if (!d.el) continue;
        const dx = d.baseX + shiftX * d.centroidWeight + d.ampX * Math.sin(sec * d.freq + d.phase);
        const dy = d.baseY + shiftY * d.centroidWeight + d.ampY * Math.cos(sec * d.freq * 0.88 + d.phase);
        const pulse = 1 + 0.22 * Math.sin(sec * 1.45 + d.phase);
        const opacity = 0.52 + 0.42 * (0.5 + 0.5 * Math.sin(sec * 1.45 + d.phase));
        d.el.setAttribute('cx', dx.toFixed(2));
        d.el.setAttribute('cy', dy.toFixed(2));
        d.el.setAttribute('r', (d.baseR * pulse).toFixed(2));
        d.el.setAttribute('opacity', opacity.toFixed(2));
      }
    }
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

function renderResearch() {
  const { about, research, profile, ui } = data;
  const service = appointment(profile.serviceId);
  const image = el('img');
  image.src = profile.photoUrl;
  image.alt = t(ui.profile.photoAlt);
  $('.profile-box').replaceChildren(
    div('portrait-svg-wrap', image),
    el('dl', 'fact-list', fact(ui.profile.affiliation, t(profile.affiliation)),
      fact(ui.profile.title, t(profile.title)), fact(ui.profile.model, el('i', '', profile.model)),
      fact(ui.profile.service, t(service.institution), ' · ', t(service.title)))
  );
  const { vision } = about;
  $('.about-narrative').replaceChildren(...about.paragraphs.map(paragraph),
    div('vision-callout', el('span', 'tag', t(vision.label)), el('h3', '', t(vision.heading)),
      paragraph(vision.research), paragraph(vision.training)));
  $('.axes-grid').replaceChildren(...research.axes.map((axis, i) =>
    el('article', 'axis-card', div('axis-num', String(i + 1).padStart(2, '0')),
      el('h3', '', t(axis.title)), paragraph(axis.summary), el('span', 'pill-tag', t(axis.tag)))));
}

function renderFilters(key, bar, label, buttonClass, groups, list, card) {
  bar.setAttribute('aria-label', t(label));
  function select(id) {
    filters[key] = id;
    for (const button of bar.children) setActive(button, button.dataset.filter === id);
    list.replaceChildren(...groups[id].items.map(card));
  }
  bar.replaceChildren(...Object.entries(groups).map(([id, group]) => {
    const button = el('button', buttonClass, t(group.label) + ' (' + group.items.length + ')');
    button.dataset.filter = id;
    button.addEventListener('click', () => select(id));
    return button;
  }));
  select(filters[key]);
}

const textOf = value => (value && typeof value === 'object' ? t(value) : value);

function publication(item) {
  const authors = el('p', 'pub-authors');
  textOf(item.authors).split(/(\bLee HY\b[†*]*|이혜연)/g).forEach((part, i) =>
    authors.append(i % 2 ? el('strong', '', part) : part));
  const title = el('h3', '', textOf(item.title));
  if (item.isSelected) title.append(' ', el('span', 'pill-tag', t(data.ui.publications.selectedLabel)));
  if (item.category === 'book') title.append(' ', el('span', 'pill-tag', t(data.ui.publications.bookLabel)));
  return el('article', 'pub-item', div('pub-year', item.year),
    div('pub-body', title, authors, el('p', 'pub-journal', el('i', '', textOf(item.journal)), ' · ', textOf(item.details))),
    external(item.doiOrUrl, t(item.linkLabel), 'pub-link'));
}

function grantBox(role) {
  const grants = data.grants.filter(item => item.role === role);
  const heading = t(data.ui.grants.roles[role]);
  const list = div('grant-list', ...grants.map(item =>
    el('article', 'grant-item',
      div('grant-period', item.period, el('span', item.status.en === 'Ongoing' ? 'status ongoing' : 'status', t(item.status))),
      el('h4', '', t(item.title)), paragraph(item.funder))));
  if (role === 'coi') {
    list.tabIndex = 0;
    list.setAttribute('role', 'region');
    list.setAttribute('aria-label', heading);
  }
  return div('grant-box', div('grant-head', el('h3', '', heading), el('span', '', grants.length)), list);
}

function renderPublications() {
  const { publications, ui } = data;
  const labels = ui.publications;
  $('.author-legend').textContent = t(labels.authorLegend);
  renderFilters('publications', $('.filter-pills'), labels.filterLabel, 'filter-pill', {
    all: { label: { ko: '전체', en: 'All' }, items: publications },
    selected: { label: labels.filters.selected, items: publications.filter(p => p.isFirstOrCoFirst || p.isCorresponding || p.isSelected) },
    outreach: { label: labels.filters.outreach, items: publications.filter(p => p.category === 'book' || p.category === 'outreach') }
  }, $('.pub-list'), publication);
  $('#grants-heading').textContent = t(ui.grants.heading);
  $('.grants-grid').replaceChildren(grantBox('pi'), grantBox('coi'));
}

function toolCard(tool) {
  const action = tool.linkUrl ? external(tool.linkUrl, t(tool.ctaLabel), 'tool-cta')
    : el('span', 'tool-context-badge', t(tool.accessNote));
  const thumb = div('tool-thumb ' + tool.thumbTheme + '-theme' + (tool.thumbImage ? ' has-image' : ''));
  if (tool.thumbImage) {
    const img = el('img', 'tool-thumb-img');
    img.src = tool.thumbImage;
    img.alt = t(tool.title);
    img.loading = 'lazy';
    thumb.append(img);
  }
  thumb.append(
    el('span', 'tool-kind-badge', t(tool.statusBadge)),
    ...(tool.thumbImage ? [] : [div('tool-thumb-title', tool.thumbTitle)])
  );
  return el('article', 'tool-card', thumb,
    div('tool-body', div('tool-tags', ...t(tool.tags).map(tag => el('span', '', tag))),
      el('h3', '', t(tool.title)), paragraph(tool.summary), action));
}

function renderTeaching() {
  const { teaching, tools, ui } = data;
  $('.teaching-banner').replaceChildren(
    div('teaching-lead', paragraph(teaching.bannerSummary)),
    div('teaching-roles', el('strong', '', t(ui.teaching.roles)),
      ...teaching.appointmentIds.map(appointment).map(row => div('', t(row.period), ' · ', t(row.title)))));
  renderFilters('tools', $('.tool-tabs'), ui.teaching.toolTabsLabel, 'tool-tab', {
    all: { label: { ko: '전체 도구', en: 'All Tools' }, items: tools },
    games: { label: ui.teaching.tabs.games, items: tools.filter(tool => tool.category === 'games') },
    apps: { label: ui.teaching.tabs.apps, items: tools.filter(tool => tool.category === 'apps') }
  }, $('.showcase-grid'), toolCard);
}

function renderContact() {
  const { cv, contact, ui } = data;
  const labels = ui.contact;
  $('.timeline').replaceChildren(...cv.timeline.map(row =>
    div('timeline-row', el('span', 'timeline-period', t(row.period)),
      div('', el('h3', '', t(row.title)), paragraph(row.institution)))));
  const pdf = cv.pdfUrl ? external(cv.pdfUrl, t(labels.downloadCv), 'btn-cv')
    : link('mailto:' + contact.email + '?subject=' + encodeURIComponent(t(labels.requestCvSubject)),
      t(labels.requestCv), 'btn-cv');
  $('.contact-card').replaceChildren(el('h3', '', t(labels.heading)),
    div('cv-dl-box', el('span', '', 'Curriculum Vitae'), pdf),
    el('dl', 'contact-dl',
      fact(labels.email, link('mailto:' + contact.email, contact.email)),
      fact(labels.phone, link('tel:' + contact.phone.replace(/[^+0-9]/g, ''), contact.phone)),
      fact(labels.address, t(contact.address)), fact(labels.links, ...academicLinks())));
  $('footer span').textContent = '© ' + new Date().getFullYear() + ' ' + $('.wordmark strong').textContent;
  $('footer a').textContent = t(ui.controls.backToTop) + ' ↑';
}

function render() {
  renderHeader();
  renderHero();
  document.fonts?.ready.then(renderNodes);
  for (const key of ['about', 'research', 'teaching', 'cv']) {
    $('#' + key + '-heading').textContent = t(data[key].heading);
    $('#' + key + ' .section-title-wrap p').textContent = t(data[key].intro);
  }
  const { publications, ui } = data;
  const articles = publications.filter(p => p.category === 'article');
  const books = publications.filter(p => p.category === 'book');
  const scieCount = articles.filter(p => p.isScie !== false).length;
  const leadCount = articles.filter(p => p.isFirstOrCoFirst || p.isCorresponding).length;
  $('#publications-heading').textContent = t(ui.publications.heading);
  $('#publications .section-title-wrap p').textContent = t(ui.publications.summaryStats)
    .replace('{articles}', articles.length)
    .replace('{scie}', scieCount)
    .replace('{lead}', leadCount)
    .replace('{books}', books.length);
  renderResearch();
  renderPublications();
  renderTeaching();
  renderContact();
}

async function init() {
  const response = await fetch('./data/portfolio.json');
  if (!response.ok) throw new Error('Portfolio HTTP ' + response.status);
  data = await response.json();
  render();
  startNetworkAnimation();
  for (const button of document.querySelectorAll('[data-lang]')) {
    button.addEventListener('click', () => {
      lang = button.dataset.lang;
      render();
      try { localStorage.setItem(storageKey, lang); } catch { /* Keep URL selection. */ }
      const url = new URL(location.href);
      url.searchParams.set('lang', lang);
      history.replaceState(history.state, '', url);
    });
  }
  const toggle = $('.nav-toggle');
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    setMenu(open);
    if (open) $('#main-nav a').focus();
  });
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      toggle.focus();
    }
  });
  if (location.hash) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  } else {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  }
}

init().catch(error => {
  console.error(error);
  $('#main').replaceChildren(el('p', 'container', lang === 'ko'
    ? '페이지를 불러오지 못했습니다. 새로고침해 주세요.' : 'Unable to load the portfolio. Please refresh.'));
});
