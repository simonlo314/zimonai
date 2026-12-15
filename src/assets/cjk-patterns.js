export const ordinalPattern = '第\\s*[一二三四五六七八九十百千兩两0-9０-９]+\\s*(?:層|层|步|項|项|次|種|种|章|頁|页|類|类|階段|阶段|天|週|周|年|個|个|批|款|部分|條|条|點|点|道)';
export const quantityNumberPattern = '(?:[零〇一二三四五六七八九十百千萬万億亿兩两]+|[0-9０-９]+(?:[,.，．][0-9０-９]+)*)';
export const quantityPattern = `(?:${quantityNumberPattern}\\s*(?:–|-|—|~|～|至|到)\\s*)?${quantityNumberPattern}\\s*(?:兆\\s*韓元|万亿\\s*韩元|韓元|韩元|小時|小时|分鐘|分钟|位數|位数|美元|個|个|項|项|款|件|批|家|種|种|天|日|週|周|年|月|時|时|位|頁|页|篇|次|套|組|组|份|張|张|層|层|樓|楼|號|号|步|條|条|點|点)`;
export const demonstrativeQuantityPattern = `(?:下一|這|这|該|该|每|各|本|另)(?:${quantityNumberPattern}\\s*)?(?:個|个|款|篇|項|项|張|张|家|筆|笔|件|批|份|種|种|層|层|步|條|条|頁|页|次|套|組|组|位|台|道|年|月|日|週|周)`;
export const technicalMeasurementPattern = '[0-9０-９]+(?:[,.，．][0-9０-９]+)*\\s*(?:%\\s*w\\/w|mAh|Ah|kWh|Wh|mW|kW|W|mV|V|A|Hz|MHz|GHz|Gbps|Mbps|°C|%)';
export const datePattern = '[0-9０-９]{1,2}\\s*月\\s*[0-9０-９]{1,2}\\s*日';
export const trailingPunctuationPattern = '[，。；：！？、）」』】》〉,.!?;:]';
export const folioPattern = '\\p{Script=Han}{1,10}\\s*[·•]\\s*[0-9０-９]+';

// Shared by generated HTML and text that appears after the page loads.
const hanPattern = /\p{Script=Han}/u;
const opening = /^[（【《〈「『“‘]$/u;
const closing = new RegExp('^(?:' + trailingPunctuationPattern + '|[”’])$', 'u');
const technical = new RegExp(technicalMeasurementPattern, 'u');
const patterns = new WeakMap();
const segmenters = new Map();
const singleHanPattern = /^\p{Script=Han}$/u;
const singleWordBoundaries = new Set([...'與与和及或並并且是在由的了把被將将會会可要就才已未不也都更仍又後后前中為为向跟則则而但每各這这該该其若如因讓让能需應应']);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function patternFor(locale, terms) {
  if (!patterns.has(terms)) {
    const alternatives = terms.map(escapeRegExp).join('|');
    patterns.set(terms, new RegExp(`(?:${folioPattern}|${alternatives}|${technicalMeasurementPattern}|${datePattern}|${ordinalPattern}|${quantityPattern}|${demonstrativeQuantityPattern})(?:${trailingPunctuationPattern})*`, 'gu'));
  }
  return patterns.get(terms);
}

function segmenterFor(locale) {
  if (!segmenters.has(locale)) {
    segmenters.set(locale, new Intl.Segmenter(locale === 'zh-tw' ? 'zh-Hant' : 'zh-Hans', { granularity: 'word' }));
  }
  return segmenters.get(locale);
}

function segmentedParts(value, locale) {
  const segments = [...segmenterFor(locale).segment(value)];
  const parts = [];
  let singleHanRun = '';
  const flushSingleHanRun = () => {
    if (!singleHanRun) return;
    parts.push({ text: singleHanRun, kind: [...singleHanRun].length > 1 ? 'word' : '' });
    singleHanRun = '';
  };
  for (let index = 0; index < segments.length; index += 1) {
    const part = segments[index];
    if (part.isWordLike && singleHanPattern.test(part.segment) && !singleWordBoundaries.has(part.segment)) {
      singleHanRun += part.segment;
      continue;
    }
    flushSingleHanRun();
    const isWord = part.isWordLike && [...part.segment].length > 1 && hanPattern.test(part.segment);
    parts.push({ text: part.segment, kind: isWord ? 'word' : '' });
  }
  flushSingleHanRun();
  return parts;
}

export function cjkParts(value, locale, terms) {
  if (!terms || (!hanPattern.test(value) && !technical.test(value) && !terms.some(term => value.includes(term)))) {
    return [{ text: value, kind: '' }];
  }
  const pattern = patternFor(locale, terms);
  const parts = [];
  let cursor = 0;
  for (const match of value.matchAll(pattern)) {
    parts.push(...segmentedParts(value.slice(cursor, match.index), locale));
    parts.push({ text: match[0], kind: 'phrase' });
    cursor = match.index + match[0].length;
  }
  parts.push(...segmentedParts(value.slice(cursor), locale));
  // ICU sometimes emits a run of one-character words. Attach punctuation
  // only after grouping these runs, including at the edge of a glossary match.
  const joined = [];
  for (const part of parts) {
    const previous = joined.at(-1);
    if (previous && closing.test(part.text) && (previous.kind || singleHanPattern.test(previous.text))) {
      previous.kind ||= 'word';
      previous.text += part.text;
      continue;
    }
    if (part.kind || singleHanPattern.test(part.text)) {
      while (joined.length && opening.test(joined.at(-1).text)) {
        part.text = joined.pop().text + part.text;
        part.kind ||= 'word';
      }
    }
    joined.push(part);
  }
  return joined;
}
