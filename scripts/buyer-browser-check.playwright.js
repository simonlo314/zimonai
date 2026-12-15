async (page) => {
  const origin = new URL(page.url()).origin;
  if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) throw Error('Local QA only');
  const cases = [];
  const fail = (message) => { throw new Error(message + ' at ' + page.url()); };
  const check = (value, message) => { if (!value) fail(message); };
  const errors = [];
  const handleError = error => errors.push(error.message);
  let methods = 'google', result = 429, inquiries = [], sessions = 0;
  const endpoints = async route => {
    const req = route.request();
    const url = new URL(req.url());
    const reply = (json, status = 200) => route.fulfill({ json, status });
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/auth/methods' && req.method() === 'GET') {
      if (methods === 'fail') return reply({}, 503);
      return reply({ authCapabilities: { google: ['both', 'google'].includes(methods), email: ['both', 'email'].includes(methods) } });
    }
    if (url.pathname === '/api/portal/me' && req.method() === 'GET') {
      sessions++;
      return reply({ error: 'authentication_required', authCapabilities: { google: true, email: false } }, 401);
    }
    if (url.pathname === '/api/inquiries' && req.method() === 'POST') {
      inquiries.push(req.postDataJSON());
      return reply(result === 201 ? { accepted: true, reference: 'INQ-LOCAL-123' } : {}, result);
    }
    if (['/api/analytics', '/api/client-errors'].includes(url.pathname)) return route.fulfill({ status: 204 });
    if (req.method() === 'GET' && !url.pathname.startsWith('/api/')) return route.continue();
    errors.push('Unexpected request: ' + url.pathname);
    return route.abort();
  };
  const first = selector => page.locator(selector).first();
  const goto = async path => {
    const res = await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    check(res?.ok(), 'page unavailable');
    await page.evaluate(() => document.fonts.ready);
  };
  page.on('pageerror', handleError);
  await page.route('**/*', endpoints);
  try {
    for (const locale of ['en', 'zh-tw', 'zh-cn']) {
      const base = locale === 'en' ? '/' : '/' + locale + '/';
      await page.setViewportSize({ width: 390, height: 844 });
      // Hold the main bundle until the visitor has opened and closed the menu.
      let ready;
      const gate = new Promise(resolve => { ready = resolve; });
      const delay = async route => { await gate; return route.fallback(); };
      await page.route('**/assets/site.js*', delay);
      try {
        const res = await page.goto(origin + base, { waitUntil: 'commit' });
        check(res?.ok(), 'home unavailable');
        const menu = first('[data-nav-toggle]');
        await menu.click({ timeout: 4000 });
        check(await menu.getAttribute('aria-expanded') === 'true', 'cold click did not open menu');
        await page.keyboard.press('Escape');
        check(await menu.getAttribute('aria-expanded') === 'false', 'menu did not close');
        cases.push(locale + ':cold-navigation');
      } finally {
        ready();
        await page.unroute('**/assets/site.js*', delay);
      }
      await page.waitForLoadState('load');
      // Include both sides of the legacy tablet breakpoint as well as the current one.
      for (const width of [760, 761, 1050, 1051, 1100, 1199, 1200, 1201, 1280]) {
        await page.setViewportSize({ width, height: 780 });
        const toggle = first('[data-nav-toggle]');
        const nav = first('[data-nav]');
        const compact = width < 1200;
        const height = await first('[data-header]').evaluate(el => el.getBoundingClientRect().height);
        check(height > 0 && height <= 105, 'wrong header height at ' + width);
        check(await toggle.isVisible() === compact, 'unexpected menu breakpoint at ' + width);
        if (compact) {
          check(!await nav.isVisible(), 'closed menu visible at ' + width);
          await toggle.click();
        }
        const operable = await nav.evaluate(el => {
          const rect = el.getBoundingClientRect();
          const item = el.querySelector('[data-mega-toggle]');
          const control = item.getBoundingClientRect();
          return rect.right <= innerWidth + 1 && rect.left >= -1 && getComputedStyle(el).opacity !== '0' &&
            item.contains(document.elementFromPoint(control.left + control.width / 2, control.top + control.height / 2));
        });
        check(operable, 'navigation unreachable at ' + width);
        if (compact) await page.keyboard.press('Escape');
        await first('[data-support-open]').click();
        await first('[data-support-panel][aria-hidden="false"]').waitFor({ state: 'visible' });
        await page.keyboard.press('Escape');
        check(await first('[data-support-open]').getAttribute('aria-expanded') === 'false', 'help still open');
        cases.push([locale, width, 'header']);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      for (methods of ['google', 'email', 'both', 'none', 'fail']) {
        const response = page.waitForResponse(r => r.url() === origin + '/api/auth/methods');
        await goto(base + 'services/');
        await response;
        await page.waitForFunction(() => document.querySelector('[data-checkout-button]:enabled'));
        if (methods !== 'fail') {
          await page.waitForFunction(key => [...document.querySelectorAll('[data-login-methods]')].every(
            el => el.textContent === el.dataset[key]), methods, { timeout: 4000 });
        }
        const labels = await page.locator('[data-login-methods]').allTextContents();
        check(labels.length === 2 && labels[0] && labels[0] === labels[1], 'checkout options disagree');
        if (methods === 'fail') check(!/google|email|驗證碼|验证码/i.test(labels[0]), 'fallback promised a provider');
        cases.push(locale + ':methods-' + methods);
      }
      methods = 'google';
      await goto(base + 'services/');
      const t1 = first('#t1 [data-checkout-form]');
      const before = sessions;
      await t1.locator('[data-checkout-button]').click();
      check(sessions === before && await t1.locator('[name=terms]').evaluate(el => el === document.activeElement), 'terms must come first');
      await t1.locator('[name=terms]').check();
      await t1.evaluate(form => { form.requestSubmit(); form.requestSubmit(); });
      await page.waitForURL(origin + base + 'portal/', { waitUntil: 'domcontentloaded' });
      const intent = await page.evaluate(() => JSON.parse(sessionStorage.getItem('zimonai_purchase_intent_v1')));
      check(intent?.product === 't1' && intent.locale === locale, 'purchase context lost');
      check(sessions === before + 2, 'duplicate session check or unexpected portal state');
      await goto(base + 'services/?resume_purchase=t1');
      await first('#t1 [data-checkout-resume]').waitFor({ state: 'visible' });
      check(!await t1.locator('[name=terms]').isChecked(), 'return cannot give consent');
      cases.push(locale + ':terms-and-return');

      for (const width of [320, 390, 1366]) {
        await page.setViewportSize({ width, height: 844 });
        await goto(base + 'knowledge/');
        const search = first('[data-knowledge-search]');
        await search.waitFor({ state: 'visible' });
        const hitsField = el => {
          const r = el.getBoundingClientRect();
          const help = document.querySelector('[data-support-open]').getBoundingClientRect();
          return r.right <= help.left || r.left >= help.right || r.bottom <= help.top || r.top >= help.bottom;
        };
        check(await search.evaluate(hitsField), 'support obscures search');
        const visible = page.locator('[data-knowledge-record]:visible');
        const ids = () => visible.evaluateAll(els => els.map(el => el.dataset.knowledgeRecord));
        const initial = await ids();
        for (const [query, slug] of [['CB', 'iecee-cb-certificate'], ['BIS', 'india-bis-crs-adapter-registration'],
          ['UL', 'ul-file'], ['CE', 'ce-marking'], ['USB C', 'eu-common-charger-rules']]) {
          await search.fill(query);
          const list = await ids();
          const rank = list.indexOf('knowledge-' + slug) + 1;
          check(rank > 0 && rank <= 3 && list.length === new Set(list).size, query + ' missing, duplicated or ranked too low: ' + rank);
          check(!new URL(page.url()).searchParams.has('q'), 'query in URL');
          cases.push([locale, width, query, rank, list.length]);
        }
        await search.fill('');
        check(JSON.stringify(initial) === JSON.stringify(await ids()), 'clear did not restore editorial order');
        if (locale !== 'zh-cn') {
          for (const [topic, slug] of [['bis', 'india-bis-crs-adapter-registration'], ['eu-usb-c', 'eu-common-charger-rules'], ['cb', 'iecee-cb-certificate']]) {
            await goto(base + 'knowledge/');
            await first('[data-knowledge-search]').fill(topic === 'eu-usb-c' ? 'USB C' : topic);
            await first('[data-knowledge-record="knowledge-' + slug + '"]:visible h3 a').click();
            await first('#document-review a[href*="request-verification"]').click();
            await first('[data-topic-field]').waitFor({ state: 'visible' });
            check(await first('[data-review-topic]').inputValue() === topic, 'topic lost: ' + topic);
            check(await first('[data-service-group]').inputValue() === 't1', 'T1 lost');
            check(await first('#topic-hint').textContent(), 'missing document hint');
            const switches = await page.locator('[data-equivalent-language]').evaluateAll(els => els.map(el => el.href));
            check(switches.length && switches.every(href => new URL(href).searchParams.get('topic') === topic), 'translation lost topic');
            cases.push([locale, width, topic, 'request']);
          }
        } else await goto(base + 'request-verification/?service=t1&topic=cb');
        const input = key => first('[data-inquiry-form] [name="' + key + '"]');
        const submit = () => first('[data-inquiry-submit]').click();
        const waitForResponse = () => page.waitForFunction(() => !document.querySelector('[data-inquiry-form]').hasAttribute('aria-busy'));
        const start = inquiries.length;
        check(await input('name').evaluate(hitsField), 'support obscures name');
        const clipped = await page.locator('[data-inquiry-form] select:visible').evaluateAll(els => {
          const ctx = document.createElement('canvas').getContext('2d');
          return els.flatMap(el => {
            const style = getComputedStyle(el);
            ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
            const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 16;
            return [...el.options].filter(o => ctx.measureText(o.textContent).width > room).map(o => o.value);
          });
        });
        check(!clipped.length, 'clipped select text: ' + clipped.join(', '));
        await submit();
        check(await page.locator('[data-inquiry-form] [aria-invalid=true]').count() === 6, 'missing required warnings');
        check(await input('name').evaluate(el => el === document.activeElement), 'first field not focused');
        check(await input('product').getAttribute('aria-labelledby') === 'product-label', 'product label includes feedback');
        check(await input('product').getAttribute('aria-describedby') === 'product-hint product-error', 'field guidance lost');
        await input('name').fill('QA sample');
        await input('email').fill('person@local');
        await input('supplier').fill('Example Co');
        await input('product').fill('65W X65');
        await input('question').fill('Compare the model suffix.');
        await input('url').fill('example.com');
        await submit();
        check(await input('email').getAttribute('aria-invalid') === 'true', 'invalid email');
        await input('email').fill('sample@example.invalid');
        await submit();
        check(await input('url').getAttribute('aria-invalid') === 'true' && await first('#url-error').isVisible(), 'optional URL error missing');
        await input('url').fill('');
        await submit();
        check(await first('#consent-error').isVisible(), 'consent error missing');
        await input('consent').check();
        check(inquiries.length === start, 'invalid request reached server');
        for (result of [429, 503, 200, 201]) {
          await submit();
          await waitForResponse();
          const attempt = inquiries.at(-1);
          check(attempt?.question.includes('CB') && attempt.question.endsWith('Compare the model suffix.'), 'topic or question lost');
          check(!page.url().includes('sample') && !page.url().includes('suffix'), 'private entry leaked to URL');
          if (result === 201) {
            check((await first('[data-inquiry-status]').textContent()).includes('INQ-LOCAL-123'), 'reference missing');
            check(await input('name').inputValue() === '' && !page.url().includes('topic='), 'form did not reset');
          } else {
            check(await input('name').inputValue() === 'QA sample', 'entry lost');
            check(await first('[data-error-contact]').isVisible() === (result !== 429), 'fallback availability');
          }
        }
        check(inquiries.length === start + 4, 'wrong request count');
        cases.push([locale, width, 'validation-and-retry']);
      }
    }
    check(!errors.length, errors.join(', '));
    return { cases, simulatedRequests: inquiries.length };
  } finally {
    await page.unroute('**/*', endpoints);
    page.off('pageerror', handleError);
  }
}
