/*
 * scoring.js - test scoring for Memorize. No user interface code belongs here.
 *
 * Main (memory) score: word-level edit distance between the expected words and
 * the typed words, after normalizing (see text-utils.js). A typed word that
 * equals two or three expected words run together, or two or three typed words
 * that run together into one expected word, count as matches, so joined,
 * split, and hyphenated forms are all accepted (battlefield / battle-field /
 * battle field, cannot / can not, for evermore / forevermore).
 *
 *   score = max(0, 1 - editDistance / expectedWordCount) x 100
 *
 * Exactness score: the same formula over strict tokens (words with capitals,
 * punctuation marks, and line breaks for poems), using a two-row edit distance.
 *
 * Scores are kept to two decimals, rounded down, and shown rounded down to a
 * whole percent, so a score shown as 95% always meets the 95% mastery mark.
 */
(function (MA) {
  'use strict';

  var TU = MA.textUtils;

  var MASTERY_LEVELS = {
    DEVELOPING_MAX: 79.999,
    NEARLY_MEMORIZED_MIN: 80,
    MASTERED_MIN: 95
  };

  var STATUS = {
    NOT_STARTED: 'not-started',
    LEARNING: 'learning',
    DEVELOPING: 'developing',
    NEARLY: 'nearly-memorized',
    MASTERED: 'mastered'
  };

  var STATUS_LABELS = {
    'not-started': 'Not started',
    'learning': 'Learning',
    'developing': 'Developing',
    'nearly-memorized': 'Nearly memorized',
    'mastered': 'Mastered'
  };

  // Share of a section's progress each status stands for, for progress bars.
  var STATUS_WEIGHT = {
    'not-started': 0,
    'learning': 0.25,
    'developing': 0.5,
    'nearly-memorized': 0.75,
    'mastered': 1
  };

  var OP = { MATCH: 1, SUB: 2, DEL: 3, INS: 4, ME2: 5, ME3: 6, MS2: 7, MS3: 8 };

  function floor2(x) {
    return Math.floor(x * 100 + 1e-7) / 100;
  }

  function percentFromEdits(edits, expectedCount) {
    if (expectedCount <= 0) return edits > 0 ? 0 : 100;
    var raw = (expectedCount - edits) * 100 / expectedCount;
    if (raw <= 0) return 0;
    return floor2(raw);
  }

  // Whole percent for display, always rounded down.
  function displayPercent(score) {
    if (typeof score !== 'number' || !isFinite(score)) return null;
    return Math.max(0, Math.floor(score + 1e-9));
  }

  /*
   * Align expected and typed word tokens ({norm, display}). Returns the edit
   * distance, the list of operations in order, and counts:
   *   ops: {type: 'match'|'sub'|'del'|'ins', e: expected index or -1,
   *         s: array of typed indexes used by this op}
   * A "del" is an expected word that is missing; an "ins" is an extra word.
   */
  function alignWords(expTokens, subTokens) {
    var n = expTokens.length;
    var m = subTokens.length;
    var ids = new Map();
    var nextId = 0;
    function intern(str) {
      var v = ids.get(str);
      if (v === undefined) { v = nextId++; ids.set(str, v); }
      return v;
    }
    function lookup(str) {
      var v = ids.get(str);
      return v === undefined ? -2 : v;
    }
    var e = new Int32Array(n);
    var s = new Int32Array(m);
    var i, j;
    for (i = 0; i < n; i++) e[i] = intern(expTokens[i].norm);
    for (j = 0; j < m; j++) s[j] = intern(subTokens[j].norm);

    // Joined forms: e2[i] is expected words i-2 and i-1 run together, etc.
    var e2 = new Int32Array(n + 1).fill(-2);
    var e3 = new Int32Array(n + 1).fill(-2);
    var s2 = new Int32Array(m + 1).fill(-2);
    var s3 = new Int32Array(m + 1).fill(-2);
    for (i = 2; i <= n; i++) e2[i] = lookup(expTokens[i - 2].norm + expTokens[i - 1].norm);
    for (i = 3; i <= n; i++) e3[i] = lookup(expTokens[i - 3].norm + expTokens[i - 2].norm + expTokens[i - 1].norm);
    for (j = 2; j <= m; j++) s2[j] = lookup(subTokens[j - 2].norm + subTokens[j - 1].norm);
    for (j = 3; j <= m; j++) s3[j] = lookup(subTokens[j - 3].norm + subTokens[j - 2].norm + subTokens[j - 1].norm);

    var W = m + 1;
    var dp = new Int32Array((n + 1) * W);
    var op = new Uint8Array((n + 1) * W);
    for (j = 1; j <= m; j++) { dp[j] = j; op[j] = OP.INS; }
    for (i = 1; i <= n; i++) {
      var row = i * W;
      var prev = (i - 1) * W;
      dp[row] = i;
      op[row] = OP.DEL;
      var ei = e[i - 1];
      var c2 = e2[i];
      var c3 = e3[i];
      for (j = 1; j <= m; j++) {
        var sj = s[j - 1];
        var best;
        var bop;
        var v;
        if (ei === sj) { best = dp[prev + j - 1]; bop = OP.MATCH; }
        else { best = dp[prev + j - 1] + 1; bop = OP.SUB; }
        // Joined or split forms cost nothing; on a tie they win over a substitution.
        if (c2 === sj) {
          v = dp[(i - 2) * W + j - 1];
          if (v < best || (v === best && bop === OP.SUB)) { best = v; bop = OP.ME2; }
        }
        if (c3 === sj) {
          v = dp[(i - 3) * W + j - 1];
          if (v < best || (v === best && bop === OP.SUB)) { best = v; bop = OP.ME3; }
        }
        if (s2[j] === ei) {
          v = dp[prev + j - 2];
          if (v < best || (v === best && bop === OP.SUB)) { best = v; bop = OP.MS2; }
        }
        if (s3[j] === ei) {
          v = dp[prev + j - 3];
          if (v < best || (v === best && bop === OP.SUB)) { best = v; bop = OP.MS3; }
        }
        v = dp[prev + j] + 1;
        if (v < best) { best = v; bop = OP.DEL; }
        v = dp[row + j - 1] + 1;
        if (v < best) { best = v; bop = OP.INS; }
        dp[row + j] = best;
        op[row + j] = bop;
      }
    }

    var ops = [];
    i = n;
    j = m;
    while (i > 0 || j > 0) {
      var o = (i === 0) ? OP.INS : (j === 0 ? OP.DEL : op[i * W + j]);
      switch (o) {
        case OP.MATCH:
          ops.push({ type: 'match', e: i - 1, s: [j - 1] }); i--; j--; break;
        case OP.SUB:
          ops.push({ type: 'sub', e: i - 1, s: [j - 1] }); i--; j--; break;
        case OP.ME2:
          ops.push({ type: 'match', e: i - 1, s: [] });
          ops.push({ type: 'match', e: i - 2, s: [j - 1] });
          i -= 2; j--; break;
        case OP.ME3:
          ops.push({ type: 'match', e: i - 1, s: [] });
          ops.push({ type: 'match', e: i - 2, s: [] });
          ops.push({ type: 'match', e: i - 3, s: [j - 1] });
          i -= 3; j--; break;
        case OP.MS2:
          ops.push({ type: 'match', e: i - 1, s: [j - 2, j - 1] }); i--; j -= 2; break;
        case OP.MS3:
          ops.push({ type: 'match', e: i - 1, s: [j - 3, j - 2, j - 1] }); i--; j -= 3; break;
        case OP.DEL:
          ops.push({ type: 'del', e: i - 1, s: [] }); i--; break;
        default:
          ops.push({ type: 'ins', e: -1, s: [j - 1] }); j--; break;
      }
    }
    ops.reverse();

    var counts = { matches: 0, substitutions: 0, deletions: 0, insertions: 0 };
    ops.forEach(function (x) {
      if (x.type === 'match') counts.matches++;
      else if (x.type === 'sub') counts.substitutions++;
      else if (x.type === 'del') counts.deletions++;
      else counts.insertions++;
    });

    return {
      distance: dp[n * W + m],
      ops: ops,
      counts: counts,
      expectedCount: n,
      submittedCount: m
    };
  }

  function scorePrimary(expected, submitted) {
    var expT = Array.isArray(expected) ? expected : TU.primaryTokens(expected);
    var subT = Array.isArray(submitted) ? submitted : TU.primaryTokens(submitted);
    var a = alignWords(expT, subT);
    return {
      score: percentFromEdits(a.distance, expT.length),
      distance: a.distance,
      ops: a.ops,
      counts: a.counts,
      expectedCount: a.expectedCount,
      submittedCount: a.submittedCount,
      expTokens: expT,
      subTokens: subT
    };
  }

  // Two-row edit distance over arrays of numbers.
  function editDistance(a, b) {
    var n = a.length;
    var m = b.length;
    if (n === 0) return m;
    if (m === 0) return n;
    var prev = new Int32Array(m + 1);
    var cur = new Int32Array(m + 1);
    var j;
    for (j = 0; j <= m; j++) prev[j] = j;
    for (var i = 1; i <= n; i++) {
      cur[0] = i;
      var ai = a[i - 1];
      for (j = 1; j <= m; j++) {
        var sub = prev[j - 1] + (ai === b[j - 1] ? 0 : 1);
        var del = prev[j] + 1;
        var ins = cur[j - 1] + 1;
        cur[j] = sub < del ? (sub < ins ? sub : ins) : (del < ins ? del : ins);
      }
      var t = prev; prev = cur; cur = t;
    }
    return prev[m];
  }

  function scoreExactness(expectedText, submittedText, options) {
    var e = TU.strictTokens(expectedText, options);
    var s = TU.strictTokens(submittedText, options);
    var ids = new Map();
    function toIds(list) {
      return list.map(function (t) {
        var v = ids.get(t);
        if (v === undefined) { v = ids.size; ids.set(t, v); }
        return v;
      });
    }
    var d = editDistance(toIds(e), toIds(s));
    return {
      score: percentFromEdits(d, e.length),
      distance: d,
      expectedCount: e.length,
      submittedCount: s.length
    };
  }

  function statusFromBest(best) {
    if (best >= MASTERY_LEVELS.MASTERED_MIN) return STATUS.MASTERED;
    if (best >= MASTERY_LEVELS.NEARLY_MEMORIZED_MIN) return STATUS.NEARLY;
    return STATUS.DEVELOPING;
  }

  // Status of a section from its saved progress (best score, not latest).
  function sectionStatus(sp) {
    if (!sp) return STATUS.NOT_STARTED;
    if (typeof sp.bestPrimaryScore === 'number') return statusFromBest(sp.bestPrimaryScore);
    if (sp.highestPracticeMode > 0 || sp.furthestSegmentIndex >= 0 ||
        sp.oralRecitationCount > 0 || sp.lastPracticedAt) {
      return STATUS.LEARNING;
    }
    return STATUS.NOT_STARTED;
  }

  MA.scoring = {
    MASTERY_LEVELS: MASTERY_LEVELS,
    STATUS: STATUS,
    STATUS_LABELS: STATUS_LABELS,
    STATUS_WEIGHT: STATUS_WEIGHT,
    percentFromEdits: percentFromEdits,
    displayPercent: displayPercent,
    floor2: floor2,
    alignWords: alignWords,
    scorePrimary: scorePrimary,
    editDistance: editDistance,
    scoreExactness: scoreExactness,
    statusFromBest: statusFromBest,
    sectionStatus: sectionStatus
  };
})(window.MemorizeApp = window.MemorizeApp || {});
