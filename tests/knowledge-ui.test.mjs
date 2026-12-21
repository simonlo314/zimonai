import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { knowledgeQueryGroups, prepareRecord, knowledgeScore } from '../src/assets/knowledge-search.js';
import { knowledgeBody } from '../src/knowledge-index.mjs';
import { knowledgeArticleSpecs, knowledgeContent } from '../src/knowledge-content.mjs';
import { stripCjkProtectionMarkup } from '../src/cjk-linebreak.mjs';
import { renderPage } from '../src/template.mjs';

const siteJs = await readFile(new URL('../src/assets/site.js', import.meta.url), 'utf8');
const siteCss = await readFile(new URL('../src/assets/site.css', import.meta.url), 'utf8');
function matchingIds(locale, htmlLang, query, product = '', market = '') {
  const groups = knowledgeQueryGroups(query, htmlLang);
  return knowledgeArticleSpecs
    .filter(spec => (!product || spec.products.includes(product)) && (!market || spec.markets.includes(market)))
    .map(spec => {
      const article = knowledgeContent[locale].articles[spec.key];
      const item = prepareRecord({ ...article, keywords: spec.keywords[locale], searchText: knowledgeBody(article) });
      return { id: spec.id, score: knowledgeScore(item, groups) };
    })
    .filter(item => item.score >= 0).sort((a, b) => b.score - a.score).map(item => item.id);
}

test('short technical searches rank dedicated guides, not incidental letters or attribution', () => {
  const body = knowledgeBody({ imageCaption: 'CC BY, UL', answer: 'Rubbish [[source:1]]', sections: [{ title: 'Price' }] });
  for (const term of ['CB', 'BIS', 'UL', 'CE']) {
    assert.equal(knowledgeScore(prepareRecord({ searchText: body }), knowledgeQueryGroups(term, 'en')), -1);
  }
  for (const [locale, lang] of [['en', 'en'], ['zh-tw', 'zh-Hant'], ['zh-cn', 'zh-Hans']]) {
    for (const [term, slug] of [['CB', 'iecee-cb-certificate'], ['BIS', 'india-bis-crs-adapter-registration'], ['UL', 'ul-file'], ['CE', 'ce-marking']]) {
      const ids = matchingIds(locale, lang, term);
      assert.ok(ids.slice(0, 3).includes('knowledge-' + slug), [locale, term, ...ids.slice(0, 3)].join(' '));
    }
    const usb = matchingIds(locale, lang, 'USB-C');
    assert.ok(usb.includes('knowledge-eu-common-charger-rules'));
    for (const term of ['USB C', 'USB‑C', 'ＵＳＢ－Ｃ']) assert.deepEqual(matchingIds(locale, lang, term), usb);
  }
});

test('knowledge hub and category pages expose progressive, crawlable collection UI', () => {
  const hub = renderPage('zh-tw', 'knowledge');
  const hubText = stripCjkProtectionMarkup(hub);
  assert.match(hub, /data-knowledge-index-url="\/assets\/knowledge-index-zh-tw\.json"/);
  assert.match(hubText, /<h2 class="sr-only" id="knowledge-index-title">搜尋查核文章<\/h2>/);
  assert.match(hub, /href="\/zh-tw\/knowledge\/supplier-identity\/"/);
  assert.match(hub, /href="\/zh-tw\/knowledge\/factory-onsite\/"/);
  assert.match(hub, /href="\/zh-tw\/knowledge\/commercial-risk\/"/);
  assert.doesNotMatch(hub, /document\.documentElement\.classList\.add\('js'\)/);

  const category = renderPage('en', 'knowledge-category-supplier-identity');
  assert.match(category, /<link rel="canonical" href="https:\/\/zimonai\.com\/knowledge\/supplier-identity\/">/);
  assert.match(category, /<body class="page-public page-public--knowledge page-public--knowledge-category">/);
  const schema = JSON.parse(category.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const page = schema['@graph'].find((entry) => entry['@type'] === 'CollectionPage');
  const list = schema['@graph'].find((entry) => entry['@type'] === 'ItemList');
  assert.equal(page.url, 'https://zimonai.com/knowledge/supplier-identity/');
  const expected = knowledgeArticleSpecs.filter((spec) => spec.category === 'supplier-identity');
  assert.equal(list.numberOfItems, expected.length);
  assert.deepEqual(list.itemListElement.map((item) => item.url), expected.map((spec) => `https://zimonai.com/${spec.slug}/`));
  assert.ok(list.itemListElement.some((item) => item.url === 'https://zimonai.com/knowledge/china-aeo-enterprise-certificate/'));
  assert.ok(list.itemListElement.some((item) => item.url === 'https://zimonai.com/knowledge/chinese-supplier-legal-entity/'));
});

test('knowledge search normalizes codes, full-width forms and power-bank aliases', () => {
  for (const query of ['USBIF', 'USB-IF', 'ＵＳＢ－ＩＦ']) {
    assert.ok(matchingIds('zh-tw', 'zh-Hant', query).includes('knowledge-usb-if-certification'), query);
  }
  assert.ok(matchingIds('zh-tw', 'zh-Hant', 'GaN 充電器').includes('knowledge-usb-if-certification'));
  assert.ok(matchingIds('zh-cn', 'zh-Hans', 'USB PD 充电器').includes('knowledge-usb-if-certification'));
  for (const query of ['FCCID', 'FCC-ID', 'ＦＣＣ　ＩＤ']) {
    assert.ok(matchingIds('zh-tw', 'zh-Hant', query).includes('knowledge-fcc-id'), query);
  }
  for (const query of ['UN 38.3', 'UN38．3', 'UN383']) {
    assert.ok(matchingIds('zh-tw', 'zh-Hant', query).includes('knowledge-un38-3'), query);
  }
  for (const query of ['充電寶', '行動電源']) {
    assert.ok(matchingIds('zh-tw', 'zh-Hant', query).includes('knowledge-un38-3'), query);
  }
  for (const query of ['充电宝', '移动电源']) {
    assert.ok(matchingIds('zh-cn', 'zh-Hans', query).includes('knowledge-un38-3'), query);
  }
  assert.deepEqual(matchingIds('zh-tw', 'zh-Hant', 'FCC ID', 'charger', 'united-states'), ['knowledge-fcc-id']);
  assert.deepEqual(matchingIds('zh-tw', 'zh-Hant', '完全不存在的詞'), []);
});

test('knowledge enhancement fails open and analytics never sends query-bearing referrers', () => {
  assert.match(siteCss, /\.knowledge-search \{ display: none;/);
  assert.match(siteCss, /\.knowledge-index\.is-search-ready \.knowledge-search \{ display: grid;/);
  assert.doesNotMatch(siteCss, /\.reveal[^\{]*\{[^}]*opacity:\s*0/);
  assert.match(siteJs, /referrer: analyticsReferrer\(\)/);
  assert.match(siteJs, /return `\$\{url\.origin\}\$\{url\.pathname\}`/);
  assert.match(siteJs, /searchParams\.delete\('q'\)/);
  assert.doesNotMatch(siteJs, /searchParams\.set\('q'/);
});

test('knowledge images expose art-directed crop positions for cards and article viewports', () => {
  const hub = renderPage('zh-tw', 'knowledge');
  const article = renderPage('zh-tw', 'knowledge-iecee-cb-certificate');
  const uaeLaunch = renderPage('zh-tw', 'knowledge-anker-maggo-2-pro-uae-launch');

  const featuredSpec = knowledgeArticleSpecs.find((spec) => spec.featured);
  assert.equal(featuredSpec.id, 'knowledge-eu-common-charger-logo-wattage');
  assert.ok(hub.includes(`--knowledge-card-image-position:${featuredSpec.imageCrop.card};--knowledge-card-image-position-mobile:${featuredSpec.imageCrop.mobile}`));
  assert.match(article, /--field-note-image-position:56% 50%;--field-note-image-position-mobile:58% 52%/);
  assert.match(uaeLaunch, /--field-note-image-position:58% 56%;--field-note-image-position-mobile:59% 58%/);
  assert.match(siteCss, /object-position: var\(--knowledge-card-image-position,50% 50%\)/);
  assert.match(siteCss, /\.field-note__image img \{[^}]*height: auto;[^}]*aspect-ratio: 16 \/ 10;/);
  assert.match(siteCss, /object-position: var\(--field-note-image-position-mobile,var\(--field-note-image-position,50% 50%\)\)/);
});
