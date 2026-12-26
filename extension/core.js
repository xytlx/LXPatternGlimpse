/* Shared by the popup, isolated page world and offline workspace. */
(() => {
  'use strict';
  const maxHits = 1000;
  const maxChars = 1000000;
  const language = value => value === 'zh-CN' ? value : 'en';

  function validate({ mode, query }) {
    if (typeof query !== 'string' || !query.trim()) return 'empty';
    if (mode === 'digits') return /^(?:[1-9]|[12]\d|3[0-2])$/.test(query) ? '' : 'badLength';
    if (!['prefix','suffix','wild'].includes(mode)) return 'badToken';
    if ([...query].length > 64) return 'tooLong';
    const valid = mode === 'wild' ? /^[\p{L}\p{N}\p{M}_*?-]+$/u : /^[\p{L}\p{N}\p{M}_-]+$/u;
    return valid.test(query) ? '' : 'badToken';
  }

  // Retry only the latest star. Query length is capped independently of page length.
  function glob(token, pattern) {
    const chars = Array.from(token);
    let i = 0, j = 0, star = -1, checkpoint = 0;
    while (i < chars.length) {
      if (pattern[j] === '?' || pattern[j] === chars[i]) {
        i++; j++;
      } else if (pattern[j] === '*') {
        star = j++; checkpoint = i;
      } else if (star >= 0) {
        j = star + 1; i = ++checkpoint;
      } else return false;
    }
    while (pattern[j] === '*') j++;
    return j === pattern.length;
  }

  function scan(texts, options) {
    const failure = validate(options);
    if (failure) throw new Error(failure);
    const { mode, query, sensitive } = options;
    const fold = s => sensitive ? s : s.toLowerCase();
    const key = fold(query), pattern = Array.from(key);
    const accepts = {
      digits: s => s.length === Number(query),
      prefix: s => fold(s).startsWith(key),
      suffix: s => fold(s).endsWith(key),
      wild: s => glob(fold(s), pattern)
    }[mode];
    const tokens = mode === 'digits' ? /[0-9]+/g : /[\p{L}\p{N}\p{M}_-]+/gu;
    const hits = [];
    for (const [doc, text] of texts.entries()) {
      for (const item of text.matchAll(tokens)) {
        if (!accepts(item[0])) continue;
        if (hits.length === maxHits) return { hits, partial:true };
        hits.push({ doc, start:item.index, end:item.index + item[0].length });
      }
    }
    return { hits, partial:false };
  }

  function exportData(docs, hits, options, partial) {
    let current = -1, line, base, cursor;
    const matches = hits.map(({ doc, start, end }) => {
      const { text, name } = docs[doc];
      if (current !== doc) {
        current = doc; line = 1; base = 0; cursor = 0;
      }
      // Scan only as far as this hit, never the rest of a large one-line document.
      const before = text.slice(cursor, start);
      for (const split of before.matchAll(/\r\n?|\n/g)) {
        line++; base = cursor + split.index + split[0].length;
      }
      cursor = end;
      return { source:doc+1, file:name, line, column:start-base+1, text:text.slice(start,end) };
    });
    return { ...options, partial, matches };
  }

  const api = { language, validate, scan, exportData, maxChars, maxHits };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.LXPatterns = api;
})();
