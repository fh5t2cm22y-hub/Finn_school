/*
 * practice.js - practice modes, word hiding, and first-letter cues.
 * No user interface code belongs here.
 */
(function (MA) {
  'use strict';

  var C = MA.content;

  // In help text, {unit} stands for "line" (poems) or "phrase" (speeches).
  var MODES = [
    { id: 'read', number: 1, label: 'Read',
      help: 'Read the passage aloud. The current {unit} is marked.' },
    { id: 'focus', number: 2, label: 'Focus',
      help: 'The current {unit} stands out, and the earlier ones fade back.' },
    { id: 'hide25', number: 3, label: 'Hide 25%', fraction: 0.25,
      help: 'About a quarter of the words are hidden. Say the whole passage, then press a blank to check a word.' },
    { id: 'hide50', number: 4, label: 'Hide 50%', fraction: 0.5,
      help: 'About half of the words are hidden. Say the whole passage, then press a blank to check a word.' },
    { id: 'hide75', number: 5, label: 'Hide 75%', fraction: 0.75,
      help: 'About three quarters of the words are hidden. Say the whole passage, then press a blank to check a word.' },
    { id: 'first', number: 6, label: 'First letters',
      help: 'Only the first letter of each word is shown.' },
    { id: 'none', number: 7, label: 'No text',
      help: 'The text is hidden. Say the passage from memory, or type it, then check yourself.' }
  ];

  function getMode(id) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i];
    return MODES[0];
  }

  function modeByNumber(n) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].number === n) return MODES[i];
    return MODES[0];
  }

  /* ---------- seeded random numbers (deterministic) ---------- */

  // Turn a string into a 32-bit seed.
  function seedFromString(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }

  // Small seeded generator; returns numbers from 0 up to (not including) 1.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- words within a line ---------- */

  // Letters and digits, with apostrophes inside a word (horse's, o'clock).
  var WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

  /*
   * Split text into word parts and other parts (spaces, punctuation, dashes),
   * keeping every character. Hyphenated words split into separate words.
   */
  function splitWords(text) {
    var parts = [];
    var last = 0;
    var wordIndex = 0;
    var m;
    WORD_RE.lastIndex = 0;
    while ((m = WORD_RE.exec(text)) !== null) {
      if (m.index > last) parts.push({ type: 'other', text: text.slice(last, m.index) });
      parts.push({ type: 'word', text: m[0], wordIndex: wordIndex++ });
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push({ type: 'other', text: text.slice(last) });
    return parts;
  }

  function countWords(text) {
    var n = 0;
    WORD_RE.lastIndex = 0;
    while (WORD_RE.exec(text) !== null) n++;
    return n;
  }

  function hideSeed(workId, sectionId, segmentId, fraction, round) {
    return [workId, sectionId, segmentId, fraction, round].join('|');
  }

  /*
   * Choose which words of one line to hide. The same seed always gives the
   * same choice. For 25% and 50%, a line of more than one word always keeps
   * at least one word showing.
   */
  function hiddenWordIndexes(wordCount, fraction, seed) {
    var result = new Set();
    if (wordCount <= 0 || !(fraction > 0)) return result;
    var k = Math.round(wordCount * fraction);
    if (fraction <= 0.5 && wordCount > 1) k = Math.min(k, wordCount - 1);
    k = Math.max(0, Math.min(k, wordCount));
    var order = [];
    for (var i = 0; i < wordCount; i++) order.push(i);
    var rng = mulberry32(seedFromString(String(seed)));
    for (var j = wordCount - 1; j > 0; j--) {
      var r = Math.floor(rng() * (j + 1));
      var t = order[j]; order[j] = order[r]; order[r] = t;
    }
    for (var x = 0; x < k; x++) result.add(order[x]);
    return result;
  }

  // Replace each word with its first letter, keeping spaces and punctuation.
  function firstLetters(text) {
    WORD_RE.lastIndex = 0;
    return text.replace(WORD_RE, function (w) {
      return Array.from(w)[0];
    });
  }

  /* ---------- practice items ---------- */

  /*
   * The lines (or phrases) to step through. scope is a section ID or 'full'.
   * Each item: {section, sectionIndex, segment, segIndex}.
   */
  function buildItems(work, scope) {
    var sections = scope === 'full' ? work.sections : [C.getSection(work, scope)];
    var items = [];
    sections.forEach(function (sec) {
      if (!sec) return;
      var si = C.sectionIndex(work, sec.id);
      sec.segments.forEach(function (seg, gi) {
        items.push({ section: sec, sectionIndex: si, segment: seg, segIndex: gi });
      });
    });
    return items;
  }

  // First and last item shown: build-up starts at the start of the section.
  function visibleRange(items, index, view) {
    var item = items[index];
    var start = view === 'current' ? index : index - item.segIndex;
    return { start: start, end: index };
  }

  MA.practice = {
    MODES: MODES,
    getMode: getMode,
    modeByNumber: modeByNumber,
    seedFromString: seedFromString,
    mulberry32: mulberry32,
    splitWords: splitWords,
    countWords: countWords,
    hideSeed: hideSeed,
    hiddenWordIndexes: hiddenWordIndexes,
    firstLetters: firstLetters,
    buildItems: buildItems,
    visibleRange: visibleRange
  };
})(window.MemorizeApp = window.MemorizeApp || {});
