/*
 * text-utils.js - text normalizing and word splitting for Memorize.
 * No user interface code belongs here.
 */
(function (MA) {
  'use strict';

  // Dash marks: figure dash, en dash, em dash, horizontal bar, minus sign.
  var DASH_CHARS = /[‒–—―−]/g;
  var SINGLE_QUOTES = /[‘’‚‛′ʼ`´]/g;
  var DOUBLE_QUOTES = /[“”„‟″«»]/g;
  var WORD_EDGE_JUNK = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
  var NOT_WORD_CHAR = /[^\p{L}\p{N}]/gu;

  /*
   * Accepted spelling variants for the main (memory) score. Each group lists
   * the spelling used in a canonical text first when there is one. Joined,
   * split, and hyphenated forms of a word (to-night / tonight, battle-field /
   * battlefield / battle field) are handled by the scorer, not by this list.
   * Numbers written as figures are accepted for the number words they stand
   * for; the figure is mapped to the joined form of the words.
   */
  var SPELLING_GROUPS = [
    ['sombre', 'somber'],
    ['hoofs', 'hooves'],
    ['grey', 'gray'],
    ['colour', 'color'], ['colours', 'colors'],
    ['honour', 'honor'], ['honoured', 'honored'], ['honours', 'honors'],
    ['harbour', 'harbor'], ['neighbour', 'neighbor'], ['labour', 'labor'],
    ['favour', 'favor'], ['valour', 'valor'], ['armour', 'armor'],
    ['rumour', 'rumor'], ['splendour', 'splendor'], ['vapour', 'vapor'],
    ['clamour', 'clamor'], ['glamour', 'glamor'], ['parlour', 'parlor'],
    ['centre', 'center'], ['theatre', 'theater'], ['spectre', 'specter'],
    ['sabre', 'saber'], ['lustre', 'luster'], ['sepulchre', 'sepulcher'],
    ['travelled', 'traveled'], ['travelling', 'traveling'],
    ['traveller', 'traveler'], ['marvellous', 'marvelous'],
    ['plough', 'plow'], ['mould', 'mold'], ['moult', 'molt'],
    ['seventyfive', '75'], ['eighteenth', '18th'],
    ['one', '1'], ['two', '2'], ['three', '3'], ['four', '4'], ['five', '5'],
    ['six', '6'], ['seven', '7'], ['eight', '8'], ['nine', '9'], ['ten', '10'],
    ['eleven', '11'], ['twelve', '12']
  ];

  var SPELLING_MAP = (function () {
    var map = Object.create(null);
    SPELLING_GROUPS.forEach(function (group) {
      group.forEach(function (w) { map[w] = group[0]; });
    });
    return map;
  })();

  function nfkc(text) {
    var s = String(text == null ? '' : text);
    if (typeof s.normalize === 'function') {
      try { return s.normalize('NFKC'); } catch (e) { return s; }
    }
    return s;
  }

  function lower(s) {
    try { return s.toLocaleLowerCase('en-US'); } catch (e) { return s.toLowerCase(); }
  }

  function canonicalSpelling(norm) {
    return SPELLING_MAP[norm] || norm;
  }

  /*
   * Tokens for the main score. Each token has:
   *   norm    - the compared form (lower case, no punctuation, spelling unified)
   *   display - the word as written, without surrounding punctuation
   * Steps: NFKC, unify quotes, dashes to spaces, split on white space, split on
   * hyphens, drop punctuation and apostrophes, lower case, cannot -> can not.
   */
  function primaryTokens(text) {
    var s = nfkc(text)
      .replace(SINGLE_QUOTES, "'")
      .replace(DOUBLE_QUOTES, '"')
      .replace(DASH_CHARS, ' ')
      .replace(/-{2,}/g, ' ');
    var chunks = s.split(/\s+/);
    var out = [];
    for (var i = 0; i < chunks.length; i++) {
      if (!chunks[i]) continue;
      var parts = chunks[i].split('-');
      for (var j = 0; j < parts.length; j++) {
        var display = parts[j].replace(WORD_EDGE_JUNK, '');
        var norm = lower(display).replace(NOT_WORD_CHAR, '');
        if (!norm) continue;
        if (norm === 'cannot') {
          out.push({ norm: 'can', display: 'can' });
          out.push({ norm: 'not', display: 'not' });
          continue;
        }
        out.push({ norm: canonicalSpelling(norm), display: display });
      }
    }
    return out;
  }

  function primaryWords(text) {
    return primaryTokens(text).map(function (t) { return t.norm; });
  }

  function countWords(text) {
    return primaryTokens(text).length;
  }

  /*
   * Tokens for the exactness score: words (case kept), each punctuation mark,
   * and, for poems, one line-break token per run of line breaks. Curly and
   * straight quotes count as the same mark; every kind of dash, and any run
   * of hyphens, counts as one dash mark "-".
   */
  var STRICT_TOKEN = /\n|[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*|-+|[^\s\p{L}\p{N}]/gu;

  function strictTokens(text, options) {
    var keepLineBreaks = !!(options && options.lineBreaks);
    var s = nfkc(text)
      .replace(/\r\n?/g, '\n')
      .replace(SINGLE_QUOTES, "'")
      .replace(DOUBLE_QUOTES, '"')
      .replace(DASH_CHARS, '-')
      .replace(/[ \t\f\v ]*\n\s*/g, '\n')
      .trim();
    var out = [];
    var m;
    STRICT_TOKEN.lastIndex = 0;
    while ((m = STRICT_TOKEN.exec(s)) !== null) {
      var tok = m[0];
      if (tok === '\n') {
        if (keepLineBreaks) out.push('\n');
        continue;
      }
      if (tok.charAt(0) === '-') tok = '-';
      out.push(tok);
    }
    return out;
  }

  /* 32-bit FNV-1a hash, returned as 8 hex digits. Used for fingerprints. */
  function hashString(str) {
    var h = 0x811c9dc5;
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  MA.textUtils = {
    nfkc: nfkc,
    lower: lower,
    primaryTokens: primaryTokens,
    primaryWords: primaryWords,
    countWords: countWords,
    strictTokens: strictTokens,
    canonicalSpelling: canonicalSpelling,
    hashString: hashString,
    SPELLING_GROUPS: SPELLING_GROUPS
  };
})(window.MemorizeApp = window.MemorizeApp || {});
