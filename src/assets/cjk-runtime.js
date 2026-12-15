import { cjkProtectedTerms } from './cjk-terms.js';
import { cjkParts } from './cjk-patterns.js';

const hanPattern = /\p{Script=Han}/u;
const skipSelector = 'code, noscript, option, pre, script, style, svg, template, textarea, .cjk-keep';
function localeFor(node) {
  const lang = node.parentElement?.closest('[lang]')?.getAttribute('lang')?.toLowerCase()
    || document.documentElement.lang.toLowerCase();
  return lang === 'zh-hans' || lang === 'zh-cn' ? 'zh-cn' : 'zh-tw';
}

function protectTextNode(node) {
  const parent = node.parentElement;
  if (!parent || parent.closest(skipSelector) || !node.data.trim()) return;
  const locale = localeFor(node);
  const terms = cjkProtectedTerms[locale] || [];
  const trimmed = node.data.trim();
  const wholeControl = (parent.localName === 'button' || parent.localName === 'a') && hanPattern.test(trimmed) && [...trimmed].length <= 12;
  const parts = wholeControl ? [{ text: node.data, kind: 'control' }] : cjkParts(node.data, locale, terms);
  if (!parts.some((part) => part.kind)) return;

  const fragment = document.createDocumentFragment();
  for (const part of parts) {
    if (!part.text) continue;
    if (!part.kind) {
      fragment.append(document.createTextNode(part.text));
      continue;
    }
    const span = document.createElement('span');
    span.className = `cjk-keep cjk-keep--${part.kind}`;
    span.textContent = part.text;
    fragment.append(span);
  }
  node.replaceWith(fragment);
}

function protectRoot(root) {
  const nodes = [];
  if (root.nodeType === Node.TEXT_NODE) nodes.push(root);
  if (root.nodeType === Node.ELEMENT_NODE && !root.matches(skipSelector)) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode);
  }
  for (const node of nodes) protectTextNode(node);
}

export function observeDynamicCjkText() {
  if (document.documentElement.dataset.layout !== 'cjk' || !document.body) return null;
  // Also cover text set before the optional locale bundle finished loading.
  document.querySelectorAll('[data-login-methods], [data-knowledge-count], #topic-hint, [data-error-text]').forEach(protectRoot);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData') protectTextNode(record.target);
      for (const node of record.addedNodes || []) protectRoot(node);
    }
  });
  observer.observe(document.body, { childList: true, characterData: true, subtree: true });
  return observer;
}
