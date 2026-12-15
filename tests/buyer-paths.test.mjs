import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { onRequest, onRequestGet } from '../functions/api/auth/methods.js';
import { renderPage } from '../src/template.mjs';
import { inquiryTopics } from '../src/knowledge-service-notes.mjs';
import { inquiryCopy } from '../src/inquiry-copy.mjs';
import { servicePrice } from '../shared/service-facts.mjs';

test('checkout exposes only the available sign-in methods, without a session, cookies or account data', async () => {
  for (const google of [true, false]) for (const email of [true, false]) {
    const env = {
      PORTAL_AUTH_ENABLED: 'true', PORTAL_DB: {}, PORTAL_SESSION_SECRET: 'x'.repeat(32),
      GOOGLE_CLIENT_ID: google ? 'test' : '', GOOGLE_CLIENT_SECRET: google ? 'test' : '',
      PORTAL_EMAIL_AUTH_ENABLED: String(email), PORTAL_EMAIL_CODE_SECRET: 'y'.repeat(32),
      EMAIL_TRANSPORT: { sendTransactionalEmail() { assert.fail('method check must not send email'); } },
      EMAIL_FROM: 'qa@example.invalid'
    };
    const response = onRequestGet({ env });
    assert.equal(response.status, 200);
    assert.equal(response.headers.has('set-cookie'), false);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.deepEqual(await response.json(), { authCapabilities: { google, email } });
  }
  assert.deepEqual(await onRequestGet({ env: {} }).json(), { authCapabilities: { google: false, email: false } });
  assert.equal(onRequest().status, 405);
});

test('header controls are available before deferred dependencies; form errors and topic choices are localized', async () => {
  const site = await readFile(new URL('../src/assets/site.js', import.meta.url), 'utf8');
  assert.doesNotMatch(site, /^import .*cjk-runtime/m);
  for (const locale of ['en', 'zh-tw', 'zh-cn']) {
    const html = renderPage(locale, 'request', { protectCjk: false });
    const navigation = html.indexOf('function initializeNavigation(');
    assert.ok(navigation > html.indexOf('data-nav-toggle') && navigation < html.indexOf('<main'));
    assert.match(html, /<script data-cfasync="false">\(function initializeNavigation/);
    assert.equal((html.match(/data-support-open/g) || []).length, 1);
    assert.match(html, /method="post" data-inquiry-form/);
    assert.match(html, /disabled data-inquiry-submit/);
    for (const field of ['name', 'email', 'supplier', 'product', 'question', 'url', 'consent']) {
      assert.ok(html.includes(`data-field-error="${field}" hidden>${inquiryCopy[locale][field]}</span>`));
    }
    for (const id of Object.values(inquiryTopics)) assert.ok(html.includes(`value="${id}" data-hint=`));
    const service = renderPage(locale, 'services', { protectCjk: false });
    const example = service.match(/<section class="scope-example[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(example);
    for (const id of ['t1', 't2']) assert.ok(example.includes(servicePrice(id, locale)));
    assert.equal((service.match(/data-login-methods/g) || []).length, 2);
  }
});
