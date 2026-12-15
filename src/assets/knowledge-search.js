// Keep word boundaries: CC BY is not CB, and rubbish is not BIS.
// Only join known designations, never arbitrary words from adjacent fields.
export function normalizeKnowledgeSearchText(value) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/\[\[source:\d+\]\]/g, ' ')
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/([a-z0-9])(?=\p{Script=Han})|(\p{Script=Han})(?=[a-z0-9])/gu, '$1$2 ')
    .replace(/\s+/g, ' ').trim()
    .replace(/\busb ?(if|pd|c)\b/g, 'usb$1')
    .replace(/\bfcc ?id\b/g, 'fccid')
    .replace(/\bun ?38 ?3\b/g, 'un383')
    .replace(/\bpower ?banks?\b|\bportable ?chargers?\b/g, 'powerbank');
}

export function knowledgeQueryGroups(value, language) {
  const aliases = language === 'zh-Hant'
    ? ['充電寶', '行動電源', '移動電源']
    : language === 'zh-Hans' ? ['充电宝', '移动电源', '行动电源'] : [];
  const tokens = normalizeKnowledgeSearchText(value).split(' ').filter(Boolean);
  return [...new Set(tokens)].map(token => {
    if (aliases.includes(token)) return aliases;
    if (token === 'usb') return ['usb', 'usbc', 'usbif', 'usbpd'];
    if (token === 'fcc') return ['fcc', 'fccid'];
    if (token === 'pd') return ['pd', 'usbpd'];
    return [token];
  });
}

export function prepareRecord(record) {
  return {
    title: normalizeKnowledgeSearchText(record.title),
    topic: normalizeKnowledgeSearchText(record.topic),
    keywords: (record.keywords || []).map(normalizeKnowledgeSearchText),
    description: normalizeKnowledgeSearchText(record.description),
    body: record.searchText || ''
  };
}

function contains(field, token) {
  if (!/^[a-z0-9]{1,5}$/.test(token)) return field.includes(token);
  for (let i = field.indexOf(token); i !== -1; i = field.indexOf(token, i + 1)) {
    if ((!i || field[i - 1] === ' ') && (i + token.length === field.length || field[i + token.length] === ' ')) return true;
  }
  return false;
}

// All terms must match. Editorial relevance beats incidental body mentions;
// stable sorting preserves the original order for equally relevant results.
export function knowledgeScore(record, groups) {
  let score = 0;
  for (const terms of groups) {
    const matches = field => terms.some(term => contains(field, term));
    const title = matches(record.title);
    const topic = matches(record.topic);
    const keywords = record.keywords.filter(matches);
    const description = matches(record.description);
    if (!title && !topic && !keywords.length && !description && !matches(record.body)) return -1;
    score += (title ? 50 : 0) + (topic ? 30 : 0) + (description ? 8 : 0)
      + (keywords.length ? 15 + Math.min(5, keywords.length) : 0)
      + (terms.some(term => record.title.startsWith(term + ' ')) ? 10 : 0);
  }
  return score;
}
