import { initializeQaMode } from './qa-mode.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (document.documentElement.dataset.layout === 'cjk') {
  // Existing text is protected at build time. Do not block any controls or
  // make English visitors download a Chinese dictionary.
  void import('./cjk-runtime.js')
    .then(({ observeDynamicCjkText }) => observeDynamicCjkText())
    .catch(() => reportClientError({ kind: 'resource', category: 'load', resourceType: 'script' }));
}

const qaExcluded = initializeQaMode(location, document);

const clientErrorEnabled = (location.hostname === 'zimonai.com' || location.hostname === 'www.zimonai.com')
  && !['portal', 'admin'].includes(document.documentElement.dataset.page)
  && !qaExcluded
  && navigator.doNotTrack !== '1'
  && navigator.globalPrivacyControl !== true;
const reportedClientErrors = new Set();
let clientErrorReportCount = 0;

function browserFamily() {
  const userAgent = navigator.userAgent || '';
  if (/Edg\//.test(userAgent)) return 'edge';
  if (/Firefox\//.test(userAgent)) return 'firefox';
  if (/(?:Chrome|CriOS)\//.test(userAgent)) return 'chrome';
  if (/Safari\//.test(userAgent)) return 'safari';
  return 'other';
}

function clientErrorCategory(value) {
  const categories = {
    TypeError: 'type',
    ReferenceError: 'reference',
    SyntaxError: 'syntax',
    RangeError: 'range',
    SecurityError: 'security',
    NetworkError: 'network',
    AbortError: 'abort',
    AggregateError: 'aggregate'
  };
  return categories[value?.name] || 'unknown';
}

function failedResourceType(target) {
  const tagName = String(target?.tagName || '').toLowerCase();
  if (tagName === 'script') return 'script';
  if (tagName === 'link' && String(target?.rel || '').toLowerCase() === 'stylesheet') return 'stylesheet';
  if (tagName === 'img' || tagName === 'picture' || tagName === 'source') return 'image';
  if (tagName === 'audio' || tagName === 'video' || tagName === 'track') return 'media';
  if (tagName === 'iframe') return 'iframe';
  return 'other';
}

function reportClientError({ kind, category = 'unknown', resourceType = 'none' }) {
  if (!clientErrorEnabled || clientErrorReportCount >= 5) return;
  const signature = `${kind}:${category}:${resourceType}`;
  if (reportedClientErrors.has(signature)) return;
  reportedClientErrors.add(signature);
  clientErrorReportCount += 1;

  const payload = JSON.stringify({
    kind,
    category,
    resourceType,
    browser: browserFamily(),
    page: location.pathname
  });
  const body = new Blob([payload], { type: 'application/json' });
  let queued = false;
  try {
    queued = typeof navigator.sendBeacon === 'function'
      && navigator.sendBeacon('/api/client-errors', body);
  } catch {
    queued = false;
  }
  if (!queued) {
    void fetch('/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      credentials: 'omit',
      keepalive: true
    }).catch(() => {});
  }
}

window.addEventListener('error', (event) => {
  const target = event.target;
  if (target && target !== window && target.tagName) {
    reportClientError({ kind: 'resource', category: 'load', resourceType: failedResourceType(target) });
    return;
  }
  reportClientError({ kind: 'runtime', category: clientErrorCategory(event.error) });
}, true);

window.addEventListener('unhandledrejection', (event) => {
  reportClientError({ kind: 'promise', category: clientErrorCategory(event.reason) });
});

const analyticsEnabled = (location.hostname === 'zimonai.com' || location.hostname === 'www.zimonai.com')
  && !['portal', 'admin'].includes(document.documentElement.dataset.page)
  && !qaExcluded
  && navigator.doNotTrack !== '1'
  && navigator.globalPrivacyControl !== true;

function analyticsDevice() {
  if (window.matchMedia('(max-width: 640px)').matches) return 'mobile';
  if (window.matchMedia('(max-width: 1024px)').matches) return 'tablet';
  return 'desktop';
}

function analyticsReferrer() {
  if (!document.referrer) return '';
  try {
    const url = new URL(document.referrer, location.href);
    return `${url.origin}${url.pathname}`;
  } catch {
    return '';
  }
}

function trackAnalytics(event, target = '') {
  if (!analyticsEnabled || !navigator.sendBeacon) return;
  const payload = JSON.stringify({
    event,
    target,
    page: location.pathname,
    referrer: analyticsReferrer(),
    device: analyticsDevice()
  });
  navigator.sendBeacon('/api/analytics', new Blob([payload], { type: 'application/json' }));
}

if (analyticsEnabled) {
  trackAnalytics('page_view');
  try {
    if (!sessionStorage.getItem('zimonai_analytics_session')) {
      sessionStorage.setItem('zimonai_analytics_session', '1');
      trackAnalytics('session_start');
    }
  } catch {
    // Analytics never blocks the website when storage is unavailable.
  }
}

function navigationPerformanceBucket(milliseconds) {
  if (milliseconds < 200) return '0000-0199';
  if (milliseconds < 500) return '0200-0499';
  if (milliseconds < 1000) return '0500-0999';
  if (milliseconds < 2000) return '1000-1999';
  if (milliseconds < 5000) return '2000-4999';
  if (milliseconds < 15000) return '5000-14999';
  return '15000-plus';
}

function navigationPerformanceSampled() {
  try {
    if (sessionStorage.getItem('zimonai_navigation_performance_reported') === '1') return false;
    let sampled = sessionStorage.getItem('zimonai_navigation_performance_sample');
    if (sampled === null) {
      const value = new Uint8Array(1);
      crypto.getRandomValues(value);
      sampled = value[0] < 38 ? '1' : '0';
      sessionStorage.setItem('zimonai_navigation_performance_sample', sampled);
    }
    if (sampled !== '1') return false;
    sessionStorage.setItem('zimonai_navigation_performance_reported', '1');
    return true;
  } catch {
    return false;
  }
}

function reportNavigationPerformance() {
  if (!analyticsEnabled || !navigationPerformanceSampled()) return;
  const navigation = performance.getEntriesByType?.('navigation')?.[0];
  if (!navigation) return;
  const ttfb = Math.max(0, navigation.responseStart - navigation.startTime);
  const duration = Math.max(0, navigation.duration);
  if (!Number.isFinite(ttfb) || !Number.isFinite(duration)) return;
  trackAnalytics('navigation_performance', `ttfb:${navigationPerformanceBucket(ttfb)}`);
  trackAnalytics('navigation_performance', `duration:${navigationPerformanceBucket(duration)}`);
}

if (document.readyState === 'complete') {
  queueMicrotask(reportNavigationPerformance);
} else {
  window.addEventListener('load', reportNavigationPerformance, { once: true });
}

document.documentElement.classList.add('reveal-ready');
const revealItems = document.querySelectorAll('.reveal');
if (reducedMotion || !('IntersectionObserver' in window)) {
  revealItems.forEach((item) => item.classList.add('is-visible'));
} else {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8%', threshold: .08 });
  revealItems.forEach((item) => revealObserver.observe(item));
}

async function initializeKnowledgeIndex(container) {
  const searchForm = container.querySelector('[data-knowledge-search-form]');
  const searchInput = container.querySelector('[data-knowledge-search]');
  const productSelect = container.querySelector('[data-knowledge-product]');
  const marketSelect = container.querySelector('[data-knowledge-market]');
  const clearButtons = [...container.querySelectorAll('[data-knowledge-clear]')];
  const categoryLinks = [...container.querySelectorAll('[data-knowledge-category-filter]')];
  const recordNodes = [...container.querySelectorAll('[data-knowledge-record]')];
  const countNode = container.querySelector('[data-knowledge-count]');
  const emptyNode = container.querySelector('[data-knowledge-empty]');
  const featuredRegion = container.querySelector('[data-knowledge-featured-region]');
  const catalogRegion = container.querySelector('[data-knowledge-catalog-region]');
  const errorNode = container.querySelector('[data-knowledge-index-error-message]');
  const fixedCategory = container.dataset.knowledgeFixedCategory || '';
  if (!searchForm || !searchInput || !productSelect || !marketSelect || !countNode || !recordNodes.length) return;

  container.setAttribute('aria-busy', 'true');
  let payload, search;
  try {
    const [response, helpers] = await Promise.all([
      fetch(container.dataset.knowledgeIndexUrl, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'force-cache'
      }),
      import('./knowledge-search.js')
    ]);
    search = helpers;
    if (!response.ok) throw new Error('knowledge_index_unavailable');
    payload = await response.json();
  } catch {
    container.removeAttribute('aria-busy');
    if (errorNode) {
      errorNode.textContent = container.dataset.knowledgeIndexError || errorNode.textContent;
      errorNode.hidden = false;
    }
    return;
  }

  const records = Array.isArray(payload) ? payload : payload?.records;
  if (!Array.isArray(records)) {
    container.removeAttribute('aria-busy');
    if (errorNode) errorNode.hidden = false;
    return;
  }
  const recordsById = new Map(records.filter((record) => record?.id).map((record) => [record.id, {
    ...record,
    products: Array.isArray(record.products) ? record.products : [],
    markets: Array.isArray(record.markets) ? record.markets : [],
    fields: search.prepareRecord(record)
  }]));
  if (recordNodes.some((node) => !recordsById.has(node.dataset.knowledgeRecord))) {
    container.removeAttribute('aria-busy');
    if (errorNode) errorNode.hidden = false;
    return;
  }

  const allowedCategories = new Set(categoryLinks.map((link) => link.dataset.knowledgeCategoryFilter).filter(Boolean));
  const allowedProducts = new Set([...productSelect.options].map((option) => option.value).filter(Boolean));
  const allowedMarkets = new Set([...marketSelect.options].map((option) => option.value).filter(Boolean));
  const params = new URLSearchParams(location.search);
  const state = {
    query: '',
    category: fixedCategory || (allowedCategories.has(params.get('category')) ? params.get('category') : ''),
    product: allowedProducts.has(params.get('product')) ? params.get('product') : '',
    market: allowedMarkets.has(params.get('market')) ? params.get('market') : ''
  };

  function updateUrl() {
    const next = new URL(location.href);
    next.searchParams.delete('q');
    if (!fixedCategory && state.category) next.searchParams.set('category', state.category);
    else next.searchParams.delete('category');
    if (state.product) next.searchParams.set('product', state.product);
    else next.searchParams.delete('product');
    if (state.market) next.searchParams.set('market', state.market);
    else next.searchParams.delete('market');
    history.replaceState(null, '', `${next.pathname}${next.search}${next.hash}`);
  }

  function setResultCount(count) {
    const singular = countNode.dataset.resultSingular || '';
    const plural = countNode.dataset.resultPlural || singular;
    countNode.textContent = `${countNode.dataset.resultsLabel || ''} ${count} ${count === 1 ? singular : plural}`.trim();
  }

  const list = catalogRegion.querySelector('.knowledge-list');
  const featured = featuredRegion?.querySelector('[data-knowledge-record]');
  const featuredRow = featuredRegion?.querySelector('[data-featured-row]')?.content.firstElementChild;
  const range = catalogRegion.querySelector('.knowledge-index__heading > span');
  const originalRows = [...list.children];
  let ranked = false;
  function applyFilters({ syncUrl = true } = {}) {
    const groups = search.knowledgeQueryGroups(state.query, document.documentElement.lang);
    const searching = groups.length > 0;
    const rows = [];
    let visibleCount = 0;
    for (const node of recordNodes) {
      const record = recordsById.get(node.dataset.knowledgeRecord);
      const score = search.knowledgeScore(record.fields, groups);
      const visible = score >= 0
        && (!state.category || record.category === state.category)
        && (!state.product || record.products.includes(state.product))
        && (!state.market || record.markets.includes(state.market));
      node.hidden = !visible;
      if (visible) visibleCount += 1;
      if (node !== featured || searching) rows.push({ node: node === featured ? featuredRow : node, score, visible });
    }

    // Reorder the actual links, including the featured story, for keyboard readers.
    if (searching) {
      const ordered = rows.filter(row => row.visible).sort((a, b) => b.score - a.score);
      list.replaceChildren(...ordered.map(row => row.node));
    } else if (ranked) {
      list.replaceChildren(...originalRows);
    }
    ranked = searching;
    if (range) range.hidden = searching || Boolean(state.product || state.market || (!fixedCategory && state.category));
    if (featuredRegion) featuredRegion.hidden = searching || !featured || featured.hidden;
    catalogRegion.hidden = !rows.some(row => row.visible);
    if (emptyNode) emptyNode.hidden = visibleCount !== 0;
    setResultCount(visibleCount);
    const hasMutableFilter = Boolean(state.query || state.product || state.market || (!fixedCategory && state.category));
    clearButtons.forEach((button) => { button.disabled = !hasMutableFilter; });
    categoryLinks.forEach((link) => {
      const selected = (link.dataset.knowledgeCategoryFilter || '') === state.category;
      if (selected) link.setAttribute('aria-current', fixedCategory ? 'page' : 'true');
      else link.removeAttribute('aria-current');
    });
    if (syncUrl) updateUrl();
  }

  function clearFilters() {
    state.query = '';
    state.category = fixedCategory;
    state.product = '';
    state.market = '';
    searchInput.value = '';
    productSelect.value = '';
    marketSelect.value = '';
    applyFilters();
    searchInput.focus();
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    state.query = searchInput.value.trim();
    applyFilters();
  });
  searchInput.addEventListener('input', () => {
    state.query = searchInput.value.trim();
    applyFilters();
  });
  productSelect.addEventListener('change', () => {
    state.product = productSelect.value;
    applyFilters();
  });
  marketSelect.addEventListener('change', () => {
    state.market = marketSelect.value;
    applyFilters();
  });
  clearButtons.forEach((button) => button.addEventListener('click', clearFilters));
  if (!fixedCategory) {
    categoryLinks.forEach((link) => link.addEventListener('click', (event) => {
      event.preventDefault();
      state.category = link.dataset.knowledgeCategoryFilter || '';
      applyFilters();
    }));
  }

  productSelect.value = state.product;
  marketSelect.value = state.market;
  container.classList.add('is-search-ready');
  container.removeAttribute('aria-busy');
  applyFilters({ syncUrl: false });
  updateUrl();
}

const knowledgeIndex = document.querySelector('[data-knowledge-index]');
if (knowledgeIndex) void initializeKnowledgeIndex(knowledgeIndex);

const inquiryTopic = document.querySelector('[data-review-topic]');
const allowedTopics = new Set(Array.from(inquiryTopic?.options || [], option => option.value).filter(Boolean));
function syncEquivalentLinks() {
  const params = new URLSearchParams(location.search);
  document.querySelectorAll('[data-equivalent-language]').forEach(link => {
    const url = new URL(link.href);
    url.hash = /^#[a-zA-Z0-9_-]{1,100}$/.test(location.hash) ? location.hash : '';
    // Never propagate authentication tokens, email addresses or arbitrary query data.
    for (const key of ['service', 'interest', 'topic']) url.searchParams.delete(key);
    const service = params.get('service');
    if (/^(t1|t2|advanced|unsure)$/.test(service)) url.searchParams.set('service', service);
    if (service === 'advanced' && /^t[3-6]$/.test(params.get('interest'))) url.searchParams.set('interest', params.get('interest'));
    if (allowedTopics.has(params.get('topic'))) url.searchParams.set('topic', params.get('topic'));
    link.href = url.href;
  });
}
syncEquivalentLinks();
window.addEventListener('hashchange', syncEquivalentLinks);

const cursorLabel = document.querySelector('[data-cursor-label]');
if (cursorLabel && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('pointermove', (event) => {
    cursorLabel.style.left = `${event.clientX}px`;
    cursorLabel.style.top = `${event.clientY}px`;
  }, { passive: true });
  document.querySelectorAll('[data-cursor]').forEach((element) => {
    element.addEventListener('pointerenter', () => {
      cursorLabel.textContent = element.dataset.cursor;
      cursorLabel.classList.add('is-visible');
    });
    element.addEventListener('pointerleave', () => cursorLabel.classList.remove('is-visible'));
  });
}

if (!reducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('.magnetic').forEach((element) => {
    element.addEventListener('pointermove', (event) => {
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left - rect.width / 2) * .08;
      const y = (event.clientY - rect.top - rect.height / 2) * .08;
      element.style.transform = `translate(${x}px, ${y}px)`;
    });
    element.addEventListener('pointerleave', () => { element.style.transform = ''; });
  });
}

const inquiryForm = document.querySelector('[data-inquiry-form]');
const serviceGroup = inquiryForm?.querySelector('[data-service-group]');
const serviceInterest = inquiryForm?.querySelector('[data-service-interest]');
function syncServiceInterest() {
  if (!serviceGroup || !serviceInterest) return;
  const advanced = serviceGroup.value === 'advanced';
  serviceInterest.disabled = !advanced;
  serviceInterest.closest('[data-service-interest-field]').hidden = !advanced;
  if (!advanced) serviceInterest.value = 'unsure';
}
function syncInquiryLink() {
  const url = new URL(location.href);
  const next = {
    service: serviceGroup.value === 'unsure' ? '' : serviceGroup.value,
    interest: serviceGroup.value === 'advanced' && serviceInterest.value !== 'unsure' ? serviceInterest.value : '',
    topic: inquiryTopic?.value
  };
  for (const [key, value] of Object.entries(next)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  try { history.replaceState(history.state, '', url); }
  catch { /* A blocked history update must not hide an accepted request. */ }
  syncEquivalentLinks();
}
function syncTopicHint() {
  const option = inquiryTopic?.selectedOptions[0];
  if (option) inquiryForm.querySelector('#topic-hint').textContent = option.dataset.hint || '';
}
function topicPrefix() {
  if (!allowedTopics.has(inquiryTopic?.value)) return '';
  return `[${inquiryTopic.selectedOptions[0].textContent.trim()}]\n`;
}
function inquiryFieldValid(field) {
  const feedback = inquiryForm.querySelector(`[data-field-error="${field.name}"]`);
  if (!feedback) return true;
  const value = field.value.trim();
  let valid = field.validity.valid && (!field.required || Boolean(value));
  if (field.type === 'email' && valid) {
    const [local, domain] = value.split('@');
    valid = local.length <= 64 && !/(^\.|\.\.|\.$)/.test(local) && domain.includes('.');
  }
  if (field.type === 'url' && value && valid) valid = /^https?:\/\//i.test(value);
  feedback.hidden = valid;
  if (field.name === 'question') {
    const tooLong = (topicPrefix() + value).length > field.maxLength;
    inquiryForm.querySelector('#question-length').hidden = !tooLong;
    if (tooLong) valid = false;
  }
  if (valid) field.removeAttribute('aria-invalid');
  else field.setAttribute('aria-invalid', 'true');
  const hints = field.name === 'product' ? ['product-hint'] : field.name === 'question' ? ['topic-hint'] : [];
  if (!valid) hints.push(feedback.hidden ? 'question-length' : feedback.id);
  if (hints.length) field.setAttribute('aria-describedby', hints.join(' '));
  else field.removeAttribute('aria-describedby');
  return valid;
}
function inquiryFeedback(message = '', contact = false) {
  inquiryForm.querySelector('[data-error-text]').textContent = message;
  inquiryForm.querySelector('[data-error-contact]').hidden = !contact;
}
if (serviceGroup && serviceInterest) {
  const params = new URLSearchParams(location.search);
  if (['t1', 't2', 'advanced', 'unsure'].includes(params.get('service'))) serviceGroup.value = params.get('service');
  if (serviceGroup.value === 'advanced' && ['t3', 't4', 't5', 't6'].includes(params.get('interest'))) serviceInterest.value = params.get('interest');
  syncServiceInterest();
  serviceGroup.addEventListener('change', () => { syncServiceInterest(); syncInquiryLink(); });
  serviceInterest.addEventListener('change', syncInquiryLink);
  if (inquiryTopic && allowedTopics.has(params.get('topic'))) {
    inquiryTopic.value = params.get('topic');
    inquiryTopic.closest('[data-topic-field]').hidden = false;
    syncTopicHint();
    inquiryTopic.addEventListener('change', () => {
      syncTopicHint();
      syncInquiryLink();
      const question = inquiryForm.elements.question;
      if (question.hasAttribute('aria-invalid')) inquiryFieldValid(question);
    });
  }
  inquiryForm.addEventListener('input', ({ target }) => {
    if (!target.hasAttribute('aria-invalid')) return;
    inquiryFieldValid(target);
    if (!inquiryForm.querySelector('[aria-invalid="true"]')) inquiryFeedback();
  });
}
inquiryForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (inquiryForm.getAttribute('aria-busy') === 'true') return;
  const status = inquiryForm.querySelector('[data-inquiry-status]');
  const statusTitle = inquiryForm.querySelector('[data-inquiry-status-title]');
  const statusMessage = inquiryForm.querySelector('[data-inquiry-status-message]');
  const submit = inquiryForm.querySelector('[data-inquiry-submit]');
  const submitLabel = inquiryForm.querySelector('[data-inquiry-submit-label]');
  const defaultLabel = submitLabel?.textContent || '';
  inquiryFeedback();
  if (status) status.hidden = true;
  const errors = [...inquiryForm.querySelectorAll('[data-field-error]')]
    .map(node => inquiryForm.elements.namedItem(node.dataset.fieldError))
    .filter(field => !inquiryFieldValid(field));
  if (errors.length) {
    inquiryFeedback(inquiryForm.dataset.validationMessage);
    errors[0].focus();
    return;
  }
  const formData = new FormData(inquiryForm);
  const value = (name) => String(formData.get(name) || '').trim();
  const payload = {
    locale: inquiryForm.dataset.inquiryLocale || 'en',
    serviceGroup: value('serviceGroup') || 'unsure',
    serviceInterest: value('serviceInterest') || 'unsure',
    name: value('name'),
    email: value('email'),
    company: value('company'),
    supplier: value('supplier'),
    url: value('url'),
    chinese: value('chinese'),
    product: value('product'),
    question: topicPrefix() + value('question'),
    consent: formData.get('consent') === 'on',
    website: value('website')
  };
  inquiryForm.setAttribute('aria-busy', 'true');
  if (submit) submit.disabled = true;
  if (submitLabel) submitLabel.textContent = inquiryForm.dataset.submittingMessage || defaultLabel;
  try {
    const response = await fetch('/api/inquiries', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.accepted !== true || !result.reference) {
      if (response.status === 429) inquiryFeedback(inquiryForm.dataset.rateLimitMessage);
      else inquiryFeedback(inquiryForm.dataset.errorMessage, true);
      return;
    }
    inquiryForm.reset();
    syncServiceInterest();
    syncTopicHint();
    if (inquiryTopic) inquiryTopic.closest('[data-topic-field]').hidden = true;
    syncInquiryLink();
    if (statusTitle) statusTitle.textContent = inquiryForm.dataset.successTitle || '';
    if (statusMessage) statusMessage.textContent = `${inquiryForm.dataset.successBody || ''} ${result.reference}`.trim();
    if (status) {
      status.hidden = false;
      status.focus();
    }
    trackAnalytics('request_submit', 'accepted');
    trackAnalytics('inquiry_classified', `${payload.serviceGroup}:${payload.serviceInterest}`);
  } catch {
    inquiryFeedback(inquiryForm.dataset.errorMessage, true);
  } finally {
    inquiryForm.removeAttribute('aria-busy');
    if (submit) submit.disabled = false;
    if (submitLabel) submitLabel.textContent = defaultLabel;
  }
});

if (inquiryForm) inquiryForm.querySelector('[data-inquiry-submit]').disabled = false;

const supportOpen = document.querySelector('[data-support-open]');
const supportClose = document.querySelector('[data-support-close]');
const supportPanel = document.querySelector('[data-support-panel]');
const supportBackdrop = document.querySelector('[data-support-backdrop]');
const supportFocusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
let supportReturnFocus = null;

function supportFocusableItems() {
  if (!supportPanel) return [];
  return [...supportPanel.querySelectorAll(supportFocusableSelector)].filter((item) => !item.hidden && item.getClientRects().length);
}

function setSupportOpen(open) {
  if (!supportPanel || !supportOpen || !supportBackdrop) return;
  const wasOpen = supportPanel.classList.contains('is-open');
  if (open === wasOpen) return;
  if (open) supportReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : supportOpen;
  supportPanel.classList.toggle('is-open', open);
  supportPanel.setAttribute('aria-hidden', String(!open));
  supportPanel.inert = !open;
  supportOpen.setAttribute('aria-expanded', String(open));
  supportBackdrop.hidden = !open;
  document.body.classList.toggle('support-dialog-open', open);
  if (open) {
    trackAnalytics('support_open', location.pathname.includes('payment') ? 'payment' : 'site');
    requestAnimationFrame(() => (supportFocusableItems()[0] || supportPanel).focus());
  } else {
    const returnTarget = supportReturnFocus?.isConnected ? supportReturnFocus : supportOpen;
    supportReturnFocus = null;
    returnTarget.focus();
  }
}
supportOpen?.addEventListener('click', () => setSupportOpen(supportOpen.getAttribute('aria-expanded') !== 'true'));
supportClose?.addEventListener('click', () => setSupportOpen(false));
supportBackdrop?.addEventListener('click', () => setSupportOpen(false));
document.addEventListener('keydown', (event) => {
  if (!supportPanel?.classList.contains('is-open')) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    setSupportOpen(false);
    return;
  }
  if (event.key !== 'Tab') return;
  const items = supportFocusableItems();
  if (!items.length) {
    event.preventDefault();
    supportPanel.focus();
    return;
  }
  const first = items[0];
  const last = items.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

async function copyContactValue(value) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Continue to the browser-compatible fallback below.
    }
  }
  const field = document.createElement('textarea');
  field.value = value;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  field.setSelectionRange(0, field.value.length);
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { copied = false; }
  field.remove();
  return copied;
}

document.querySelectorAll('[data-copy-contact]').forEach((button) => button.addEventListener('click', async () => {
  const copied = await copyContactValue(button.dataset.copyContact || '');
  button.classList.toggle('is-copied', copied);
  button.classList.toggle('is-copy-error', !copied);
  button.textContent = copied ? button.dataset.copiedLabel : button.dataset.copyErrorLabel;
  window.setTimeout(() => {
    button.classList.remove('is-copied', 'is-copy-error');
    button.textContent = button.dataset.copyLabel;
  }, 1800);
}));

function currentLocale() {
  if (document.documentElement.lang === 'zh-Hant') return 'zh-tw';
  if (document.documentElement.lang === 'zh-Hans') return 'zh-cn';
  return 'en';
}

const checkoutForms = [...document.querySelectorAll('[data-checkout-form]')];
async function showLoginMethods() {
  try {
    const response = await fetch('/api/auth/methods', {
      credentials: 'omit', cache: 'no-store', headers: { Accept: 'application/json' }
    });
    if (!response.ok) return;
    const { authCapabilities: methods } = await response.json();
    if (typeof methods?.google !== 'boolean' || typeof methods.email !== 'boolean') return;
    const key = methods.google ? (methods.email ? 'both' : 'google') : (methods.email ? 'email' : 'none');
    for (const form of checkoutForms) {
      const note = form.querySelector('[data-login-methods]');
      note.textContent = note.dataset[key];
      form.querySelector('[data-login-return]').hidden = key === 'none';
    }
  } catch {
    // The static message promises no particular sign-in option.
  }
}
if (checkoutForms.length) void showLoginMethods();
const paymentParams = new URLSearchParams(location.search);
const requestedPaymentItem = paymentParams.get('item');
const resumedPaymentItem = paymentParams.get('resume_purchase');
const purchaseIntentKey = 'zimonai_purchase_intent_v1';
const privatePayment = document.querySelector('[data-private-payment]');
if (requestedPaymentItem === 'consultation-extension' && privatePayment) privatePayment.hidden = false;
if (paymentParams.get('cancelled') === '1') {
  const cancelledForm = document.querySelector(`[data-checkout-form][data-product="${CSS.escape(requestedPaymentItem || '')}"]`) || checkoutForms[0];
  const error = cancelledForm?.querySelector('[data-checkout-error]');
  if (error) error.textContent = document.documentElement.lang === 'en' ? 'Checkout was cancelled. No payment was taken.' : document.documentElement.lang === 'zh-Hant' ? '付款已取消，這次沒有扣款。' : '付款已取消，本次没有扣款。';
}
if (requestedPaymentItem) {
  window.setTimeout(() => document.querySelector(`[data-payment-card="${CSS.escape(requestedPaymentItem)}"]`)?.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' }), 250);
}

function portalPathForLocale(locale) {
  return locale === 'en' ? '/portal/' : `/${locale}/portal/`;
}

function safeCheckoutIntent(value) {
  if (!value || typeof value !== 'object') return null;
  const products = new Set(['t1', 't2', 'consultation', 'consultation-extension', 'balance']);
  const quantity = Number(value.quantity || 1);
  if (!products.has(value.product) || !['en', 'zh-tw', 'zh-cn'].includes(value.locale)
    || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) return null;
  return { product: value.product, locale: value.locale, quantity, reference: String(value.reference || '').slice(0, 120) };
}

function readCheckoutIntent() {
  try { return safeCheckoutIntent(JSON.parse(sessionStorage.getItem(purchaseIntentKey) || 'null')); }
  catch { return null; }
}

function saveCheckoutIntent(intent) {
  try { sessionStorage.setItem(purchaseIntentKey, JSON.stringify(safeCheckoutIntent(intent))); }
  catch { /* Sign-in can still continue when browser storage is unavailable. */ }
}

if (resumedPaymentItem) {
  const intent = readCheckoutIntent();
  if (intent?.product === resumedPaymentItem && intent.locale === currentLocale()) {
    const form = document.querySelector(`[data-checkout-form][data-product="${CSS.escape(intent.product)}"]`);
    if (form) {
      const quantity = form.querySelector('[name="quantity"]');
      const reference = form.querySelector('[name="reference"]');
      if (quantity) quantity.value = String(intent.quantity);
      if (reference) reference.value = intent.reference;
      const notice = form.querySelector('[data-checkout-resume]');
      if (notice) {
        notice.hidden = false;
        window.setTimeout(() => {
          notice.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
          notice.focus({ preventScroll: true });
        }, 120);
      }
      sessionStorage.removeItem(purchaseIntentKey);
    }
  }
}

checkoutForms.forEach((form) => form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('[data-checkout-button]');
  if (button.disabled) return;
  const error = form.querySelector('[data-checkout-error]');
  if (error) error.textContent = '';
  if (!form.checkValidity()) {
    if (error) error.textContent = form.dataset.validationError || '';
    const invalidField = form.querySelector(':invalid');
    invalidField?.focus({ preventScroll: true });
    form.reportValidity();
    return;
  }
  const data = new FormData(form);
  const product = form.dataset.product;
  const intent = safeCheckoutIntent({
    product,
    locale: currentLocale(),
    quantity: Number(data.get('quantity') || 1),
    reference: data.get('reference') || ''
  });
  if (!intent) {
    if (error) error.textContent = document.documentElement.lang === 'en' ? 'The purchase details are invalid. No payment was taken.' : document.documentElement.lang === 'zh-Hant' ? '購買資料無效，這次沒有扣款。' : '购买资料无效，本次没有扣款。';
    button.disabled = false;
    button.innerHTML = `${button.dataset.defaultLabel}<svg class="icon-arrow" aria-hidden="true" viewBox="0 0 20 20"><path d="M3 10h13M11 5l5 5-5 5"/></svg>`;
    return;
  }
  try {
    button.disabled = true;
    const sessionResponse = await fetch('/api/portal/me', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    });
    const session = await sessionResponse.json().catch(() => ({}));
    if (sessionResponse.status === 401 || session.error === 'authentication_required') {
      saveCheckoutIntent(intent);
      button.disabled = true;
      button.textContent = form.dataset.loginLabel;
      window.location.assign(portalPathForLocale(intent.locale));
      return;
    }
    if (!sessionResponse.ok || !session.csrfToken) throw new Error(session.error || 'checkout_session_unavailable');
    button.disabled = true;
    button.textContent = button.dataset.processingLabel;
    trackAnalytics('checkout_start', product);
    const response = await fetch('/api/create-checkout-session', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrfToken },
      body: JSON.stringify({
        product: intent.product,
        locale: intent.locale,
        quantity: intent.quantity,
        reference: intent.reference
      })
    });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401 || result.error === 'authentication_required') {
      saveCheckoutIntent(intent);
      button.textContent = form.dataset.loginLabel;
      window.location.assign(portalPathForLocale(intent.locale));
      return;
    }
    if (!response.ok || !result.url) throw new Error(result.error || 'checkout_failed');
    window.location.assign(result.url);
  } catch (failure) {
    trackAnalytics('checkout_error', product);
    if (error) {
      error.textContent = failure?.message === 'owned_service_reference_required'
        ? form.dataset.referenceError
        : form.dataset.checkoutError;
    }
    button.disabled = false;
    button.innerHTML = `${button.dataset.defaultLabel}<svg class="icon-arrow" aria-hidden="true" viewBox="0 0 20 20"><path d="M3 10h13M11 5l5 5-5 5"/></svg>`;
  }
}));
for (const form of checkoutForms) form.querySelector('[data-checkout-button]').disabled = false;

const paymentResult = document.querySelector('[data-payment-result]');
const receipt = document.querySelector('.payment-receipt');
const intakeSection = document.querySelector('[data-payment-intake]');
const intakeForm = document.querySelector('[data-payment-intake-form]');
const consultationFields = document.querySelector('[data-consultation-fields]');
const verificationFields = document.querySelector('[data-verification-fields]');
const balanceDone = document.querySelector('[data-balance-done]');
let confirmedPayment = null;

function fillPaymentField(selector, value) {
  const field = document.querySelector(selector);
  if (field) field.textContent = value || '—';
}

function setGroupRequired(group, names) {
  group?.querySelectorAll('input, textarea, select').forEach((field) => { field.required = names.includes(field.name); });
}

async function loadPaymentResult() {
  if (!paymentResult) return;
  const sessionId = new URLSearchParams(location.search).get('session_id') || '';
  if (!sessionId) {
    receipt.dataset.state = 'invalid';
    fillPaymentField('[data-payment-status]', paymentResult.dataset.invalid);
    return;
  }
  try {
    const response = await fetch(`/api/checkout-session?session_id=${encodeURIComponent(sessionId)}&locale=${encodeURIComponent(currentLocale())}`, { headers: { Accept: 'application/json' } });
    const result = await response.json();
    if (!response.ok || !result.id) throw new Error('invalid_session');
    confirmedPayment = result;
    const paid = result.paymentStatus === 'paid' || result.paymentStatus === 'waived';
    receipt.dataset.state = paid ? 'paid' : 'pending';
    fillPaymentField('[data-payment-status]', paid ? paymentResult.dataset.verified : paymentResult.dataset.pending);
    fillPaymentField('[data-payment-item]', result.productName);
    fillPaymentField('[data-payment-amount]', new Intl.NumberFormat(document.documentElement.lang, { style: 'currency', currency: String(result.currency || 'usd').toUpperCase() }).format(Number(result.amountTotal || 0) / 100));
    fillPaymentField('[data-payment-email]', result.receiptEmail);
    fillPaymentField('[data-payment-reference]', result.reference);
    fillPaymentField('[data-payment-session]', result.id);
    if (!paid) return;
    trackAnalytics('payment_confirmed', result.product);
    if (result.product === 'balance') {
      balanceDone.hidden = false;
      return;
    }
    intakeSection.hidden = false;
    intakeForm.dataset.product = result.product;
    const consultation = result.product === 'consultation' || result.product === 'consultation-extension';
    consultationFields.hidden = !consultation;
    verificationFields.hidden = consultation;
    setGroupRequired(consultationFields, consultation ? ['timezone', 'times', 'format', 'question'] : []);
    setGroupRequired(verificationFields, consultation ? [] : ['supplier', 'product', 'decision']);
  } catch {
    receipt.dataset.state = 'invalid';
    fillPaymentField('[data-payment-status]', paymentResult.dataset.invalid);
    fillPaymentField('[data-payment-session]', sessionId);
  }
}
loadPaymentResult();

intakeForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!intakeForm.checkValidity()) {
    intakeForm.reportValidity();
    return;
  }
  const data = new FormData(intakeForm);
  const product = intakeForm.dataset.product;
  const consultation = product === 'consultation' || product === 'consultation-extension';
  const lines = consultation ? [
    ['Stripe session', confirmedPayment?.id], ['Service', confirmedPayment?.productName], ['Time zone', data.get('timezone')],
    ['Preferred times', data.get('times')], ['Format', data.get('format')], ['', ''], ['Questions / documents', data.get('question')]
  ] : [
    ['Stripe session', confirmedPayment?.id], ['Service', confirmedPayment?.productName], ['Supplier', data.get('supplier')],
    ['Supplier URL', data.get('url')], ['Chinese legal name', data.get('chinese')], ['Product and model', data.get('product')],
    ['Certificate numbers', data.get('certificates')], ['', ''], ['Decision this work should support', data.get('decision')]
  ];
  const body = lines.map(([label, value]) => label ? `${label}: ${value || '—'}` : '').join('\n');
  const subject = `ZimonAI post-payment intake · ${confirmedPayment?.id || product}`;
  trackAnalytics('post_payment_intake', product);
  window.location.href = `mailto:simonlo@zimonai.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]');
  if (!link) return;
  const rawHref = link.getAttribute('href') || '';

  if (link.closest('.lang-switch__menu')) {
    const target = link.getAttribute('lang') || rawHref.split('/').filter(Boolean)[0] || 'en';
    trackAnalytics('language_select', target);
    return;
  }
  if (rawHref.startsWith('mailto:')) {
    trackAnalytics('contact_click', 'email');
    return;
  }
  if (rawHref.startsWith('tel:+8619575746458')) {
    trackAnalytics('contact_click', 'china_phone');
    return;
  }
  if (rawHref.startsWith('tel:+886988307998')) {
    trackAnalytics('contact_click', 'taiwan_phone');
    return;
  }
  if (rawHref.startsWith('https://wa.me/886988307998')) {
    trackAnalytics('contact_click', 'whatsapp');
    return;
  }

  let url;
  try { url = new URL(link.href, location.href); } catch { return; }
  const tier = url.hash.match(/^#(t[1-6])$/)?.[1];
  if (link.hasAttribute('data-report-cover')) {
    trackAnalytics('cta_click', 'sample_report_cover');
    return;
  }
  if (['/assets/zimonai-public-sample-report.pdf', '/assets/zimonai-t1-sample-report.pdf'].includes(url.pathname)) {
    trackAnalytics('cta_click', link.hasAttribute('download') ? 'sample_report_download' : 'sample_report_open');
    return;
  }
  if (url.hash === '#advanced' && /\/services\/$/.test(url.pathname)) {
    trackAnalytics('tier_select', 'advanced');
    return;
  }
  if (tier && /\/services\/$/.test(url.pathname)) {
    trackAnalytics('tier_select', tier);
    return;
  }
  if (/\/request-verification\/$/.test(url.pathname)) {
    trackAnalytics('cta_click', 'discuss_requirement');
    return;
  }
  if (link.closest('[data-nav]')) {
    const section = url.pathname.split('/').filter(Boolean).pop() || 'home';
    trackAnalytics('nav_click', section);
  }
});
