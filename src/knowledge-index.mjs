import { normalizeKnowledgeSearchText } from './assets/knowledge-search.js';

function searchableStrings(value) {
  if (typeof value === 'string') return [normalizeKnowledgeSearchText(value)];
  if (Array.isArray(value)) return value.flatMap(searchableStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(searchableStrings);
  return [];
}

export function knowledgeBody({ answer, takeaways, sections, checklist, limitsText }) {
  // Captions, licences, links and publication metadata are not technical evidence.
  return searchableStrings([answer, takeaways, sections, checklist, limitsText]).filter(Boolean).join(' ');
}
