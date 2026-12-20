import { serviceName, servicePrice, QUOTATION_SHORT_COPY } from '../shared/service-facts.mjs';
import { brandProfile } from './brand-profile.mjs';
import { approvedPicture } from './picture.mjs';
import { editorialPicture } from './editorial-picture.mjs';
import { inquiryCopy } from './inquiry-copy.mjs';
import { approvedCopy } from './approved-copy.mjs';
import { marketingCopy } from './marketing-copy.mjs';
export { marketingCopy } from './marketing-copy.mjs';

const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const lines = values => values.map(esc).join('<br> ');
const path = (t, page = '') => `/${[t.prefix, page].filter(Boolean).join('/')}${t.prefix || page ? '/' : ''}`;
const requestUrl = (t, id = 'unsure') => `${path(t, 'request-verification')}?service=${['t3','t4','t5','t6'].includes(id) ? `advanced&interest=${id}` : id}`;
const chevron = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

export function serviceChoices(t) {
  const m = marketingCopy[t.__key];
  const labels = inquiryCopy[t.__key].choices;
  const option = (key, name) =>
    `<option value="${esc(key)}"${labels?.[key] ? ` title="${esc(name)}"` : ''}>${esc(labels?.[key] || name)}</option>`;
  const unsure = option('unsure', m.unsure);
  const groups = ['t1', 't2', 'advanced'].map(id => option(id, serviceName(id, t.__key))).join('');
  const interests = t.services.catalog.filter(s => !s.purchasable).map(s => option(s.id, s.title)).join('');
  return `<div class="form-grid inquiry-classification">
    <label class="form-field"><span>${esc(m.serviceGroup)}</span><select name="serviceGroup" data-service-group>${unsure}${groups}</select></label>
    <label class="form-field" data-service-interest-field hidden><span>${esc(m.serviceInterest)}</span><select name="serviceInterest" data-service-interest disabled>${unsure}${interests}</select></label>
  </div>`;
}

export function manufacturingPhoto(t) {
  const a = approvedCopy[t.__key];
  return `<figure class="manufacturing-image"><picture><source media="(max-width: 600px)" srcset="/assets/zimonai-electronics-manufacturing-700.webp"><img src="/assets/zimonai-electronics-manufacturing-1500.webp" alt="${esc(a.photoAlt)}" width="1500" height="2254" fetchpriority="high" decoding="async"></picture></figure>`;
}

export function reportArtifact(t) {
  const a = approvedCopy[t.__key];
  const href = '/assets/zimonai-public-sample-report.pdf';
  const excerpt = a.mobile;
  return `<aside class="report-artifact sample-report" id="report-preview" aria-label="${esc(a.reportTitle)}">
    <div class="report-artifact__stage"><img src="/assets/zimonai-t1-sample-report-cover.png" alt="${esc(a.reportAlt)}" width="951" height="1345" loading="lazy" decoding="async"></div>
    <div class="report-artifact__caption">
      <h3>${esc(a.reportTitle)}</h3>
      <div class="mobile-only report-excerpt">
        <span class="report-excerpt__source">${esc(excerpt.reference)}</span>
        <p class="report-excerpt__finding">${esc(excerpt.finding)} <span class="report-excerpt__age">${esc(excerpt.age)}</span></p>
        <p>${esc(excerpt.evidence)}</p>
        <p>${esc(excerpt.limit)}</p>
      </div>
      <p>${esc(a.reportLead)}</p>
      <div class="report-artifact__actions"><a class="text-link" href="${href}" target="_blank" rel="noopener noreferrer">${esc(a.reportOpen)}</a><a class="text-link" href="${href}" download="ZimonAI-public-report-sample.pdf">${esc(a.reportDownload)}</a></div>
    </div>
    <p class="report-artifact__note">${esc(a.reportGap)}</p>
  </aside>`;
}

function evidenceSection(t) {
  const a = approvedCopy[t.__key];
  return `<section class="verification-evidence shell" id="sample-report"><div><h2>${lines(a.evidenceTitle)}</h2><p class="section-lead">${esc(a.evidenceLead)}</p><dl class="evidence-questions">${a.checks.map(([title,text]) => `<div><dt>${esc(title)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl><a class="text-link" href="${path(t,'methodology')}"><span>${esc(a.how)}</span></a></div>${reportArtifact(t)}</section>`;
}

export function serviceOverview(t) {
  const a = approvedCopy[t.__key];
  const [t1,t2] = t.services.catalog;
  return `<section class="service-overview" id="pricing"><div class="shell"><header class="services-heading"><div><h2>${lines(a.servicesTitle)}</h2><p>${esc(a.servicesLead)}</p></div>${editorialPicture(a, 'chargers', {className:'services-heading__photo',sizes:'(max-width: 760px) 100vw, 32vw'})}</header><div class="tier-layout"><article class="tier-primary"><header><span class="tier-name">T1</span><p>${esc(a.t1Fit)}</p></header><h3>${esc(t1.title)}</h3><p class="tier-summary">${esc(t1.fixed.summary)}</p><div class="tier-primary__body"><div><h4>${esc(a.checkLabel)}</h4><ul>${t1.fixed.includes.map(item => `<li>${esc(item)}</li>`).join('')}</ul></div><div class="tier-price"><p class="price">${esc(t1.price)}</p><p>${esc(t1.fixed.unit)}</p><p class="turnaround">${esc(t1.timing)}</p><a class="button button--ink" data-service-cta="t1" href="${path(t,'services')}#t1">${esc(a.t1Action)}</a></div></div><p class="tier-boundary"><strong>${esc(t.services.labels.notIncluded)}</strong>${esc(t1.notIncluded)}</p></article><article class="tier-secondary"><header><span class="tier-name">T2</span><p>${esc(a.t2Fit)}</p></header><h3>${esc(t2.title)}</h3><p class="tier-summary">${esc(t2.fixed.summary)}</p><p class="tier-research">${esc(t2.fixed.includes[3])}${t.__key === 'en' ? '.' : '。'}</p><div class="tier-secondary__price"><p class="price">${esc(t2.price)}</p><span>${esc(t2.fixed.unit)}</span></div><p class="turnaround">${esc(t2.timing)}</p><a class="text-link" data-service-cta="t2" href="${path(t,'services')}#t2">${esc(a.t2Action)}</a><p class="tier-boundary"><strong>${esc(t.services.labels.notIncluded)}</strong>${esc(t2.notIncluded)}</p></article></div><p class="timing-note">${esc(a.timingNote)}</p><article class="advanced-overview"><div><p class="advanced-label">${esc(a.advanced)}</p><h3>${esc(serviceName('advanced',t.__key))}</h3><p>${esc(a.advancedLead)}</p></div><div><strong>${esc(a.scopeFirst)}</strong><p>${esc(servicePrice('advanced',t.__key))}. ${esc(a.consentNote)}</p><a class="button button--outline" data-service-cta="advanced" href="${requestUrl(t,'advanced')}">${esc(a.advancedAction)}</a></div></article><p class="service-disclaimer">${esc(a.disclaimer)}</p></div></section>`;
}

function operatingGlimpse(t) {
  const photo = brandProfile.office.photos[0];
  const copy = t.about.office.photos[photo.id];
  return `<section class="operating-glimpse shell"><figure>${approvedPicture({...photo,alt:copy.alt,sizes:'(max-width: 760px) 90vw, 42vw'})}<figcaption>${esc(copy.caption)}</figcaption></figure><div><h2>${esc(t.home.why.title)}</h2><p class="section-lead">${esc(t.home.why.text)}</p><dl>${t.home.operating.facts.slice(0,2).map(([label,text]) => `<div><dt>${esc(label)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl><p class="image-disclosure">${esc(t.about.office.disclosure)}</p><a class="text-link" href="${path(t,'about')}#registration-evidence">${esc(t.nav.about)}</a></div></section>`;
}

export function approvedClosing(t, title, text) {
  const a = approvedCopy[t.__key];
  return `<section class="approved-closing"><div class="shell"><div><h2>${esc(title)}</h2><p>${esc(text)}</p></div><a class="button button--ink" href="${requestUrl(t)}">${esc(a.discuss)}</a></div></section>`;
}

export function marketingHome(t) {
  const a = approvedCopy[t.__key];
  return `<main id="main" class="approved-site approved-home"><section class="manufacturing-hero"><div class="manufacturing-hero__copy"><p class="hero-context">${esc(a.context)}</p><h1>${lines(a.hero)}</h1><p class="hero-lead">${esc(a.heroLead)}</p><div class="hero-actions"><a class="button button--white" href="${requestUrl(t)}">${esc(a.discuss)}</a><a class="text-link" href="#pricing">${esc(a.compare)}</a></div><a class="mobile-only hero-report text-link" href="#report-preview">${esc(a.mobile.sample)}</a><p class="hero-principle">${lines(a.principle)}</p></div>${manufacturingPhoto(t)}<div class="hero-focus"><p>${esc(a.focus)}<strong>${esc(a.products)}</strong></p><p>${esc(a.base)}<strong>${esc(a.bases)}</strong></p></div></section>${evidenceSection(t)}${serviceOverview(t)}${operatingGlimpse(t)}<section class="verification-limits shell"><h2>${esc(t.home.limitsTitle)}</h2><p>${esc(t.home.limitsText)}</p><a class="text-link" href="${path(t,'scope-limitations')}">${esc(t.nav.scope)}</a></section>${approvedClosing(t,t.home.finalTitle,t.home.finalText)}</main>`;
}

function mobileScopeLinks(t, id) {
  const copy = approvedCopy[t.__key].mobile;
  const action = id === 'advanced' ? '' : `<a class="text-link" href="${requestUrl(t,id)}">${esc(id === 't1' ? copy.t1Ask : copy.t2Ask)}</a>`;
  return `<div class="mobile-only scope-links">${action}<a class="text-link" href="#pricing">${esc(copy.back)}</a></div>`;
}

function serviceIndex(t) {
  const a = approvedCopy[t.__key];
  const row = (id, label, title, price) => `<a href="#${id}">
    <span>${esc(label)}</span><strong>${esc(title)}</strong><small>${esc(price)}</small>
    <span class="mobile-only service-jump__purpose">${esc(a.mobile[id])}</span>
  </a>`;
  return `<div class="service-index">
    <nav class="service-jump" id="pricing" aria-label="${esc(a.serviceIndex)}">
      ${t.services.catalog.slice(0,2).map(s => row(s.id, s.label, s.title, s.price)).join('')}
      ${row('advanced', a.advanced, serviceName('advanced',t.__key), servicePrice('advanced',t.__key))}
    </nav>
    <div class="mobile-only scope-links">
      <a class="text-link" href="${requestUrl(t)}">${esc(a.mobile.ask)}</a>
      <a class="text-link" href="#report-preview">${esc(a.mobile.sample)}</a>
    </div>
  </div>`;
}

function scopeExample(t) {
  const example = approvedCopy[t.__key].comparison;
  const levels = t.services.catalog.slice(0, 2);
  return `<section class="scope-example shell" aria-labelledby="scope-example-title">
    <p class="page-context">${esc(example.label)}</p><h2 id="scope-example-title">${esc(example.question)}</h2>
    <dl>${levels.map(service => `<div><dt><a href="#${service.id}">${esc(service.label)} · ${esc(service.price)}</a></dt><dd>${esc(example[service.id])}</dd></div>`).join('')}</dl>
    <p class="scope-example__limit">${esc(example.limit)}</p>
  </section>`;
}

export function marketingServices(t, { checkoutForm, serviceCheckoutProtocol, serviceMarketReference }) {
  const a = approvedCopy[t.__key];
  const m = marketingCopy[t.__key];
  const detail = s => `<article class="service-detail service-detail--${s.id}" id="${s.id}"><div class="shell service-detail__layout"><header><span class="tier-name">${s.label}</span><h2>${esc(s.title)}</h2><p class="section-lead">${esc(s.summary)}</p><p class="service-detail__price">${esc(s.price)}</p><p>${esc(s.timing)}</p><p class="service-mode">${esc(s.mode)}</p>${mobileScopeLinks(t,s.id)}${s.id === 't1' ? editorialPicture(a, 'chargers', {className:'service-detail__photo',sizes:'(max-width: 760px) 100vw, 35vw'}) : ''}<div class="service-fit"><h3>${esc(a.suitable)}</h3><p>${esc(s.fit)}</p></div></header><div class="service-detail__body"><section><h3>${esc(m.fixedScope)}</h3><ul>${s.fixed.includes.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section><details class="service-research"><summary>${esc(a.researchDetail)}</summary>${s.groups.map(g => `<h3>${esc(g.title)}</h3><ul>${g.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}${serviceMarketReference(s.marketReference)}</details><div class="service-boundary">${s.delivery ? `<h3>${esc(a.deliveryLabel)}</h3><p>${esc(s.delivery)}</p>` : ''}<h3>${esc(t.services.labels.notIncluded)}</h3><p>${esc(s.notIncluded)}</p><h3>${esc(t.services.labels.consent)}</h3><p>${esc(s.consent)}</p></div>${serviceCheckoutProtocol(t)}${checkoutForm(t,t.payment.payments.products.find(p => p.key === s.id),'checkout-form--inline')}</div></div></article>`;
  return `<main id="main" class="approved-site approved-services"><header class="services-intro shell"><div><p class="page-context">${esc(t.nav.services)}</p><h1>${esc(a.servicePageTitle)}</h1><p class="section-lead">${esc(a.servicePageLead)}</p></div>${serviceIndex(t)}</header>${scopeExample(t)}<section class="service-details">${t.services.catalog.filter(s => s.purchasable).map(detail).join('')}</section><section class="advanced-services" id="advanced"><div class="shell"><header><p class="page-context">${esc(a.advanced)}</p><h2>${esc(serviceName('advanced',t.__key))}</h2><p>${esc(m.advancedLead)}</p><strong>${esc(servicePrice('advanced',t.__key))}</strong><a class="button button--outline" data-service-cta="advanced" href="${requestUrl(t,'advanced')}">${esc(a.advancedAction)}</a>${mobileScopeLinks(t,'advanced')}<figure class="advanced-photo"><picture><source media="(max-width: 760px)" srcset="/assets/zimonai-electronics-manufacturing-700.webp"><img src="/assets/zimonai-electronics-manufacturing-1500.webp" alt="${esc(a.photoAlt)}" width="1500" height="2254" loading="lazy" decoding="async"></picture><figcaption>${esc(a.manufacturingCaption)}</figcaption></figure></header><div class="advanced-services__list">${t.services.catalog.filter(s => !s.purchasable).map(s => `<article id="${s.id}"><h3>${esc(s.title)}</h3><p>${esc(s.summary)}</p><details><summary>${esc(m.more)}</summary>${s.upgrade ? `<p>${esc(s.upgrade)}</p>` : ''}${s.groups.map(g => `<h4>${esc(g.title)}</h4><ul>${g.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}<dl><div><dt>${esc(t.services.labels.timing)}</dt><dd>${esc(s.timing)}</dd></div><div><dt>${esc(t.services.labels.notIncluded)}</dt><dd>${esc(s.notIncluded)}</dd></div><div><dt>${esc(t.services.labels.consent)}</dt><dd>${esc(s.consent)}</dd></div></dl>${s.note ? `<p>${esc(s.note)}</p>` : ''}</details><a class="text-link" data-service-cta="${s.id}" href="${requestUrl(t,s.id)}">${esc(a.advancedAction)}</a></article>`).join('')}</div></div></section><section class="report-editorial shell" id="sample-report"><div><h2>${esc(a.methodReport)}</h2><p class="section-lead">${esc(t.methodology.handlingText)}</p><a class="text-link" href="${path(t,'methodology')}"><span>${esc(a.how)}</span></a></div>${reportArtifact(t)}</section><section class="editorial-faq shell" id="faq"><h2>${esc(m.faq)}</h2><div>${m.questions.map(([q,answer]) => `<details><summary>${esc(q)}</summary><p>${esc(answer)}</p></details>`).join('')}</div></section><aside class="service-other shell"><a class="consultation-inline-entry" href="${path(t,'payments')}#pay-consultation">${esc(t.payment.payments.products[0].title)} · ${esc(t.payment.payments.products[0].price)}</a><a class="service-balance-entry" href="${path(t,'payments')}#pay-balance">${esc(t.payment.payments.products.find(p => p.key === 'balance').title)}</a><a href="${path(t,'scope-limitations')}">${esc(t.nav.scope)}</a></aside>${approvedClosing(t,t.services.ctaTitle,t.services.ctaText)}</main>`;
}

export function marketingMethodology(t) {
  const a = approvedCopy[t.__key];
  const m = t.methodology;
  return `<main id="main" class="approved-site approved-methodology"><header class="method-intro shell"><div class="method-intro__copy"><p class="page-context">${esc(t.nav.methodology)}</p><h1>${esc(a.methodTitle)}</h1><p class="section-lead">${esc(a.methodLead)}</p><a class="text-link" href="#verification-checks">${esc(a.methodPhotoLink)}</a></div>${editorialPicture(a, 'board', {className:'method-intro__photo',eager:true})}</header><section class="method-reading shell" id="verification-checks"><header><h2>${esc(a.methodPath)}</h2><p>${esc(a.methodPathLead)}</p></header><div class="method-reading__checks">${m.nodes.map((node,index) => `<details${index === 0 ? ' open' : ''}><summary>${esc(node.label)}</summary><dl><div><dt>${esc(t.ui.whatWeCheck)}</dt><dd>${esc(node.check)}</dd></div><div><dt>${esc(t.ui.whyItMatters)}</dt><dd>${esc(node.why)}</dd></div><div><dt>${esc(t.ui.sourceType)}</dt><dd>${esc(node.source)}</dd></div><div><dt>${esc(t.ui.possibleResult)}</dt><dd>${esc(node.results)}</dd></div></dl></details>`).join('')}</div></section><section class="method-outcomes"><div class="shell"><h2>${esc(m.statusesTitle)}</h2><ul>${m.statusText.map(text => `<li>${esc(text)}</li>`).join('')}</ul></div></section><section class="source-registry shell"><header><h2>${esc(m.sourceRegistry.title)}</h2><p>${esc(m.sourcesText)}</p></header><div class="source-registry__table">${m.sourceRegistry.items.map(([claim,source,limit]) => `<article class="source-registry__row"><h3>${esc(claim)}</h3><p>${esc(source)}</p><p>${esc(limit)}</p></article>`).join('')}</div></section><section class="report-anatomy shell"><div><h2>${esc(a.methodReport)}</h2><p>${esc(m.handlingText)}</p><dl>${m.reportAnatomy.items.map(([title,text]) => `<div><dt>${esc(title)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl></div>${reportArtifact(t)}</section>${approvedClosing(t,t.home.finalTitle,t.home.finalText)}</main>`;
}

export function approvedPageIntro(t, page) {
  const a = approvedCopy[t.__key];
  const title = a[`${page}Title`];
  const lead = a[`${page}Lead`];
  return `<header class="approved-page-intro shell"><p class="page-context">${esc(t[page].kicker)}</p><h1>${esc(title)}</h1><p class="section-lead">${esc(lead)}</p></header>`;
}

export function megaNavigation(t, pageId, { pathFor, languages }) {
  const m = marketingCopy[t.__key];
  const a = approvedCopy[t.__key];
  const link = (url, label, className = '') => `<a class="mega-link ${className}" href="${esc(url)}"><strong class="mega-link-title">${esc(label)}</strong></a>`;
  const services = t.services.catalog;
  const categories = Object.entries(t.knowledge.taxonomy.categories).map(([id,c]) => ({...c,id}));
  const menu = (id,label,body) => `<div class="nav-disclosure" data-mega><button type="button" class="nav-link" aria-expanded="false" aria-controls="mega-${id}" data-mega-toggle>${esc(label)}${chevron}</button><div class="mega-panel mega-panel--${id}" id="mega-${id}" hidden>${body}</div></div>`;
  const utility = (resource = false) => `<div class="mega-footer"><div class="mega-footer__links">${link(pathFor(t.__key,'methodology'),t.nav.methodology)}${link(`${pathFor(t.__key,'services')}#sample-report`,m.sample)}${link(resource ? pathFor(t.__key,'scope') : `${pathFor(t.__key,'services')}#pricing`,resource ? t.nav.scope : m.pricing)}${link(`${pathFor(t.__key,'services')}#faq`,m.faq)}</div>${resource ? '' : `<p class="mega-note">${esc(a.menuNote)}</p>`}</div>`;
  const servicesBody = `<div class="mega-scopes"><p class="mega-eyebrow">${esc(a.menuMain)}</p>${services.slice(0,2).map((s,index) => `<a class="mega-service" href="${pathFor(t.__key,'services')}#${s.id}"><span class="mega-service__title"><span class="mega-tier">${esc(s.label)}</span><strong class="mega-link-title">${esc(s.title)}</strong></span><span class="mega-price">${esc(s.price)}</span><span class="mega-description">${esc(index === 0 ? a.menuT1 : a.menuT2)}</span></a>`).join('')}<a class="mega-service mega-service--custom" href="${pathFor(t.__key,'services')}#advanced"><span class="mega-service__title"><span class="mega-tier">T3–T6</span><strong class="mega-link-title">${esc(a.menuCustomTitle)}</strong></span><span class="mega-price">${esc(QUOTATION_SHORT_COPY[t.__key])}</span><span class="mega-description">${esc(a.menuCustomDescription)}</span></a></div><div class="mega-advanced"><p class="mega-eyebrow">${esc(a.menuAdvanced)}</p>${link(`${pathFor(t.__key,'services')}#advanced`,serviceName('advanced',t.__key),'mega-advanced__overview')}<p class="mega-description">${esc(servicePrice('advanced',t.__key))}</p><ul class="mega-advanced__links">${services.slice(2).map(s => `<li>${link(`${pathFor(t.__key,'services')}#${s.id}`,s.title)}</li>`).join('')}</ul></div>${utility()}`;
  const resourcesBody = `<div class="mega-resource-heading">${link(pathFor(t.__key,'knowledge'),m.allArticles)}<p class="mega-description">${esc(a.knowledgeLead)}</p></div><ul class="mega-categories">${categories.map(c => `<li>${link(`${path(t,'knowledge')}${c.slug || c.id}/`,c.name)}</li>`).join('')}</ul>${utility(true)}`;
  return `<a class="skip-link" href="#main">${esc(t.common.skip)}</a><header class="site-header approved-header" data-header><div class="site-header__inner"><a class="brand" href="${pathFor(t.__key,'home')}" aria-label="ZimonAI"><img class="brand__logo" src="/assets/zimonai-logo-primary.svg" alt="ZimonAI" width="1600" height="360"><span class="brand__tagline">${esc(a.brandDescriptor)}</span></a><button class="support-launch" type="button" aria-label="${esc(t.payment.support.open)}" aria-expanded="false" aria-controls="support-panel" data-support-open><span aria-hidden="true">?</span><strong>${esc(t.payment.support.open)}</strong></button><button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav" data-nav-toggle data-close-label="${esc(a.closeMenu)}"><span>${esc(t.nav.menu)}</span><i></i><i></i></button><nav class="site-nav" id="main-nav" data-nav aria-label="${esc(t.nav.menu)}">${menu('services',t.nav.services,servicesBody)}${menu('resources',m.resources,resourcesBody)}<a class="nav-link" href="${pathFor(t.__key,'methodology')}"${pageId === 'methodology' ? ' aria-current="page"' : ''}>${esc(t.nav.methodology)}</a><a class="nav-link" href="${pathFor(t.__key,'about')}"${pageId === 'about' ? ' aria-current="page"' : ''}>${esc(t.nav.about)}</a><div class="lang-switch" data-lang-switch><button type="button" aria-label="${esc(a.language)}: ${esc(t.name)}" aria-expanded="false" aria-controls="language-options" data-lang-button>${esc(t.short)}${chevron}</button><div class="lang-switch__menu" id="language-options" hidden>${Object.entries(languages).map(([key,lang]) => `<a lang="${lang.htmlLang}" data-equivalent-language href="${pathFor(key,pageId)}"${key === t.__key ? ' aria-current="true"' : ''}>${esc(lang.name)}</a>`).join('')}</div></div><a class="nav-portal" href="${pathFor(t.__key,'portal')}">${esc(t.portal.navLabel)}</a><a class="nav-cta" href="${requestUrl(t)}">${esc(a.discuss)}</a></nav></div></header>`;
}
