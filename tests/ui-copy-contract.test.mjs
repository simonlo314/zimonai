import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { languages } from '../src/content.mjs';
import { adminContent } from '../src/admin-content.mjs';
import { paymentContent } from '../src/payment-content.mjs';
import { portalContent } from '../src/portal-content.mjs';
import { brandProfile } from '../src/brand-profile.mjs';
import { renderPage } from '../src/template.mjs';
import { stripCjkProtectionMarkup } from '../src/cjk-linebreak.mjs';

function contentKeys(value, prefix = '') {
  return Object.entries(value || {}).flatMap(([key, nested]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(nested) || !nested || typeof nested !== 'object') return [path];
    return contentKeys(nested, path);
  }).sort();
}

test('checkout validates required consent before asking anonymous visitors to sign in', () => {
  const source = readFileSync(new URL('../src/assets/site.js', import.meta.url), 'utf8');
  const handlerStart = source.indexOf('checkoutForms.forEach');
  const handlerEnd = source.indexOf('const paymentResult', handlerStart);
  const handler = source.slice(handlerStart, handlerEnd);
  const sessionCheck = handler.indexOf("fetch('/api/portal/me'");
  const finalValidation = handler.indexOf('form.checkValidity()');
  assert.ok(sessionCheck >= 0, 'checkout must check the signed-in session');
  assert.ok(finalValidation >= 0 && finalValidation < sessionCheck, 'required checkout fields must be validated before the sign-in redirect');

  const intentStart = source.indexOf('function safeCheckoutIntent');
  const intentEnd = source.indexOf('function readCheckoutIntent', intentStart);
  const intentContract = source.slice(intentStart, intentEnd);
  assert.doesNotMatch(intentContract, /terms|consent/i, 'purchase intent must never save terms consent');

  const resumeStart = source.indexOf('if (resumedPaymentItem)');
  const resumeEnd = source.indexOf('checkoutForms.forEach', resumeStart);
  assert.doesNotMatch(source.slice(resumeStart, resumeEnd), /create-checkout-session/, 'returning from sign-in must not start checkout automatically');
});

test('checkout sign-in guidance and the dated 65W GaN quote observation are complete in all three languages', () => {
  for (const locale of ['en', 'zh-tw', 'zh-cn']) {
    assert.ok(paymentContent[locale].authGate.validationError);
    const gate = paymentContent[locale].authGate;
    const email = /email|邮箱验证码/i;
    assert.doesNotMatch(gate.purchaseNote, /Google|Email|验证码|驗證碼/i);
    assert.match(gate.googleOnly, /Google/);
    assert.doesNotMatch(gate.googleOnly, email);
    assert.match(gate.emailOnly, email);
    assert.doesNotMatch(gate.emailOnly, /Google/);
    assert.match(gate.bothMethods, /Google/);
    assert.match(gate.bothMethods, email);
    assert.match(gate.confirmAgain, /won’t charge|不會自動扣款|不会自动扣款/);
    assert.match(gate.noMethods, /unavailable|暫時無法登入|暂时无法登录/);

    const t1 = languages[locale].services.catalog.find((service) => service.id === 't1');
    assert.ok(t1?.marketReference, `${locale} T1 must expose the market-reference limits`);
    assert.match(t1.marketReference.text, /USD 5\.20–10\.70/);
    assert.equal(t1.marketReference.sources.length, 3);
    assert.doesNotMatch(JSON.stringify(t1), /USD 25–40|manufacturing cost far below/i);

    const html = renderPage(locale, 'services');
    assert.match(html, /service-market-reference/);
    assert.match(html, /checkout-login-note/);
  }
});

test('portal order and linked-email guidance matches the account workflow in all three languages', () => {
  assert.equal(portalContent.en.workspace.ordersEmptyTitle, 'Orders linked to this account will appear here when they are recorded, with their current payment status.');
  assert.equal(portalContent['zh-tw'].workspace.ordersEmptyTitle, '與這個帳戶相連的訂單建立後，就會顯示在這裡，並標示目前的付款狀態。');
  assert.equal(portalContent['zh-cn'].workspace.ordersEmptyTitle, '与该账户关联的订单创建后会显示在这里，并标明当前付款状态。');
  assert.equal(portalContent.en.auth.errorEmailLinkRequired, 'This email address is already linked to an existing account. Sign in with an email verification code instead.');
  assert.equal(portalContent['zh-tw'].auth.errorEmailLinkRequired, '這個 Email 已連結至既有帳戶，請改用 Email 驗證碼登入。');
  assert.equal(portalContent['zh-cn'].auth.errorEmailLinkRequired, '这个邮箱已关联现有账户，请改用邮箱验证码登录。');
  assert.match(portalContent['zh-tw'].workspace.emptyText, /T1 或 T2 付款後，系統會自動建立案件/);
  assert.match(portalContent['zh-tw'].workspace.emptyText, /一對一確認範圍後建立/);
  assert.match(portalContent['zh-cn'].workspace.emptyText, /T1 或 T2 付款后，系统会自动创建项目/);
  assert.match(portalContent.en.workspace.emptyText, /T1 or T2 payment opens a case automatically/);
});

test('admin notifications describe provider acceptance rather than inbox delivery', () => {
  assert.match(adminContent.en.views.notifications.lead, /does not prove inbox delivery/);
  assert.equal(adminContent.en.notificationStatus.sent, 'Accepted by mail provider');
  assert.equal(adminContent['zh-tw'].notificationStatus.sent, '已交寄件服務');
  assert.equal(adminContent['zh-cn'].notificationStatus.sent, '已提交邮件服务');
  assert.equal(adminContent['zh-tw'].fields.sentAt, '交寄時間');
  assert.equal(adminContent['zh-cn'].fields.sentAt, '提交时间');
  assert.match(adminContent.en.form.lead, /records and attempts the invitation/);
  assert.match(adminContent['zh-tw'].form.lead, /建立通知並嘗試寄送/);
  assert.match(adminContent['zh-cn'].form.lead, /创建通知并尝试发送/);
  assert.doesNotMatch(adminContent.en.views.notifications.lead, /actual delivery status/i);
  assert.doesNotMatch(adminContent['zh-tw'].views.notifications.lead, /實際寄送狀態/);
  assert.doesNotMatch(adminContent['zh-cn'].views.notifications.lead, /实际发送状态/);
});

test('public requirements are saved by the API and available in the trilingual admin inbox', () => {
  const siteSource = readFileSync(new URL('../src/assets/site.js', import.meta.url), 'utf8');
  const adminSource = readFileSync(new URL('../src/assets/admin.js', import.meta.url), 'utf8');
  const templateSource = readFileSync(new URL('../src/template.mjs', import.meta.url), 'utf8');
  const analyticsSource = readFileSync(new URL('../functions/api/analytics.js', import.meta.url), 'utf8');
  const weeklySource = readFileSync(new URL('../scripts/weekly-analytics.mjs', import.meta.url), 'utf8');

  assert.match(templateSource, /data-inquiry-form/);
  assert.match(templateSource, /data-inquiry-status/);
  assert.match(templateSource, /dataView\('inquiries'\)/);
  assert.doesNotMatch(templateSource, /data-mail-form/);
  assert.match(siteSource, /fetch\('\/api\/inquiries'/);
  assert.match(siteSource, /trackAnalytics\('request_submit', 'accepted'\)/);
  assert.match(siteSource, /response\.status === 429/);
  assert.doesNotMatch(siteSource, /const mailForm/);
  assert.match(adminSource, /api\('\/api\/admin\/inquiries'/);
  assert.match(analyticsSource, /'request_submit'/);
  assert.match(weeklySource, /requestSubmissions/);

  for (const locale of ['en', 'zh-tw', 'zh-cn']) {
    const request = languages[locale].request;
    assert.ok(request.status.validation);
    assert.ok(request.status.submitting);
    assert.ok(request.status.successTitle);
    assert.ok(request.status.successBody);
    assert.ok(request.status.error);
    assert.ok(request.status.rateLimit);
    assert.ok(adminContent[locale].nav.inquiries);
    assert.ok(adminContent[locale].views.inquiries.title);
  }
});

test('payment guidance uses natural Chinese intake and balance wording', () => {
  const traditional = paymentContent['zh-tw'].payments;
  const simplified = paymentContent['zh-cn'].payments;
  assert.match(traditional.lead, /需視供應商配合、差旅與現場執行條件另行報價/);
  assert.match(traditional.catalog.lead, /^展開服務項目/);
  assert.equal(traditional.process.steps[1][0], '提交資料');
  assert.equal(traditional.products.find((item) => item.key === 'balance').timing, '依案件或付款用途核對入帳');
  assert.match(simplified.lead, /需根据供应商配合、差旅与现场执行条件另行报价/);
  assert.match(simplified.catalog.lead, /^展开服务详情/);
  assert.equal(simplified.process.steps[1][0], '提交资料');
  assert.equal(simplified.products.find((item) => item.key === 'balance').timing, '按项目或付款用途核对入账');
  assert.doesNotMatch(JSON.stringify(traditional), /接觸深度|服務檔案|付款會開啟資料收件|完成收件|計入所填寫的案件/);
  assert.doesNotMatch(JSON.stringify(simplified), /接触深度|服务档案|付款会开启资料收件|完成收件|计入所填写的案件/);
});

test('portal, admin and payment copy keep the same key topology across languages', () => {
  for (const content of [portalContent, adminContent, paymentContent]) {
    const english = contentKeys(content.en);
    assert.deepEqual(contentKeys(content['zh-tw']), english);
    assert.deepEqual(contentKeys(content['zh-cn']), english);
  }
});

test('client and operations workspaces expose safe progress and reversible order controls', () => {
  const portalSource = readFileSync(new URL('../src/assets/portal.js', import.meta.url), 'utf8');
  const adminSource = readFileSync(new URL('../src/assets/admin.js', import.meta.url), 'utf8');
  const caseApiSource = readFileSync(new URL('../functions/api/portal/cases.js', import.meta.url), 'utf8');
  const stripeWebhookSource = readFileSync(new URL('../functions/api/stripe-webhook.js', import.meta.url), 'utf8');
  const templateSource = readFileSync(new URL('../src/template.mjs', import.meta.url), 'utf8');

  assert.match(caseApiSource, /client_status_note/);
  assert.match(caseApiSource, /report_published_at/);
  assert.match(portalSource, /item\.clientStatusNote/);
  assert.match(portalSource, /item\.expectedDeliveryAt/);
  assert.match(portalSource, /item\.reportUrl/);
  assert.doesNotMatch(portalSource, /internalNote/, 'client JavaScript must never render the internal note');
  assert.doesNotMatch(templateSource, /data-portal-case-form|portal-tab-new|data-portal-open-new/, 'client workspace must not expose direct case creation');
  assert.doesNotMatch(portalSource, /case_submit_failed|data-portal-open-new|copy\.form/, 'client JavaScript must not submit new cases');
  assert.match(caseApiSource, /client_case_creation_disabled/);
  assert.match(stripeWebhookSource, /product_key IN \('t1', 't2'\)/, 'only eligible paid verification products should create case files');
  assert.match(stripeWebhookSource, /INSERT OR IGNORE INTO portal_cases/);

  assert.match(portalSource, /\?includeHidden=1/);
  assert.match(portalSource, /JSON\.stringify\(\{ action \}\)/);
  assert.match(adminSource, /\?includeArchived=1/);
  assert.match(adminSource, /data-admin-toggle-archived-cases/);
  assert.match(adminSource, /copy\.actions\.archiveCase/);
  assert.match(adminSource, /copy\.actions\.unarchiveCase/);
  assert.match(adminSource, /copy\.actions\.productOptions/);
  assert.match(adminSource, /caseTierLabel\(item\)/);
  assert.match(templateSource, /zimonai-shield-icon-mono-white-transparent\.svg/);
  assert.match(templateSource, /a\.siteAction/);
  assert.match(templateSource, /data-admin-toggle-archived/);
  assert.match(templateSource, /data-admin-toggle-archived-cases/);
});

test('the footer shows both offices only in the address language selected by the visitor', () => {
  const footerOf = (locale) => {
    const html = renderPage(locale, 'home');
    const start = html.search(/<footer class="site-footer(?:\s[^"]*)?">/);
    assert.ok(start > 0, 'shared footer must exist');
    return stripCjkProtectionMarkup(html.slice(start, html.indexOf('</footer>', start) + 9));
  };
  const english = footerOf('en');
  const traditional = footerOf('zh-tw');
  const simplified = footerOf('zh-cn');

  assert.match(english, new RegExp(brandProfile.registration.registeredAddressEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(english, new RegExp(brandProfile.registration.registeredAddressZhHans));
  assert.match(english, new RegExp(brandProfile.taiwanOffice.addressEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(english, new RegExp(brandProfile.taiwanOffice.addressZhHant));
  assert.doesNotMatch(english, new RegExp(brandProfile.taiwanOffice.addressZhHans));

  assert.match(traditional, new RegExp(brandProfile.registration.registeredAddressZhHans));
  assert.match(traditional, new RegExp(brandProfile.taiwanOffice.addressZhHant));
  assert.doesNotMatch(traditional, new RegExp(brandProfile.taiwanOffice.addressEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(traditional, new RegExp(brandProfile.taiwanOffice.addressZhHans));

  assert.match(simplified, new RegExp(brandProfile.registration.registeredAddressZhHans));
  assert.match(simplified, new RegExp(brandProfile.taiwanOffice.addressZhHans));
  assert.doesNotMatch(simplified, new RegExp(brandProfile.taiwanOffice.addressEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(simplified, new RegExp(brandProfile.taiwanOffice.addressZhHant));

  assert.match(english, /New Taipei Office/);
  assert.match(traditional, /新北辦公室/);
  assert.match(simplified, /新北办公室/);
  assert.doesNotMatch(english, /Taiwan Office/);
  assert.doesNotMatch(traditional, /台灣辦公室/);
  assert.doesNotMatch(simplified, /台湾办公室/);
  assert.match(traditional, /客戶聯絡與專案協調/);
  assert.match(traditional, /會面採預約制/);
});
