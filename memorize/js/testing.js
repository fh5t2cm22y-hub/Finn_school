/*
 * testing.js - typed recall tests: what is expected, running the scorer, and
 * a per-section breakdown. No user interface code belongs here.
 */
(function (MA) {
  'use strict';

  var C = MA.content;
  var TU = MA.textUtils;
  var SC = MA.scoring;

  /*
   * Expected text and word tokens for a test. scope is a section ID or 'full'.
   * Each token also carries sectionIndex and segIndex, so missed words can be
   * traced back to the line or phrase they came from.
   */
  function buildExpected(work, scope) {
    var sections = scope === 'full' ? work.sections.slice() : [C.getSection(work, scope)];
    if (!sections[0]) return null;
    var tokens = [];
    sections.forEach(function (sec) {
      var si = C.sectionIndex(work, sec.id);
      sec.segments.forEach(function (seg, gi) {
        TU.primaryTokens(seg.text).forEach(function (t) {
          t.sectionIndex = si;
          t.segIndex = gi;
          tokens.push(t);
        });
      });
    });
    return { sections: sections, text: C.textForSections(work, sections), tokens: tokens };
  }

  // Longest answer accepted, so a huge paste cannot freeze the page.
  function maxSubmittedWords(expectedCount) {
    return expectedCount * 3 + 50;
  }

  function sectionBreakdown(work, expected, primary) {
    var stats = {};
    var order = [];
    expected.sections.forEach(function (sec) {
      var si = C.sectionIndex(work, sec.id);
      stats[si] = { sectionId: sec.id, title: sec.title, expected: 0, edits: 0, matches: 0, missedSegIndexes: [] };
      order.push(si);
    });
    expected.tokens.forEach(function (t) { stats[t.sectionIndex].expected++; });
    var current = expected.tokens.length ? expected.tokens[0].sectionIndex : order[0];
    primary.ops.forEach(function (op) {
      if (op.e >= 0) current = expected.tokens[op.e].sectionIndex;
      var st = stats[current];
      if (op.type === 'match') {
        st.matches++;
      } else {
        st.edits++;
        if (op.e >= 0) {
          var gi = expected.tokens[op.e].segIndex;
          if (st.missedSegIndexes.indexOf(gi) < 0) st.missedSegIndexes.push(gi);
        }
      }
    });
    return order.map(function (si) {
      var st = stats[si];
      return {
        sectionId: st.sectionId,
        title: st.title,
        expected: st.expected,
        edits: st.edits,
        matches: st.matches,
        score: SC.percentFromEdits(st.edits, st.expected),
        missedSegIndexes: st.missedSegIndexes.sort(function (a, b) { return a - b; })
      };
    });
  }

  // Where "Practice missed material" should start: the first line with a
  // missing or changed word, or else the line next to the first extra word.
  function firstMiss(expected, primary) {
    var lastE = -1;
    for (var i = 0; i < primary.ops.length; i++) {
      var op = primary.ops[i];
      if (op.e >= 0 && op.type === 'match') { lastE = op.e; continue; }
      var idx = op.e >= 0 ? op.e : (lastE >= 0 ? lastE : 0);
      var t = expected.tokens[idx];
      if (!t) return null;
      return { sectionId: expected.sections.length === 1 ? expected.sections[0].id : null,
               sectionIndex: t.sectionIndex, segIndex: t.segIndex };
    }
    return null;
  }

  /*
   * Score a typed answer. Returns {ok: false, reason} for an empty or far too
   * long answer, otherwise the full result.
   */
  function runTest(work, scope, submittedText) {
    var expected = buildExpected(work, scope);
    if (!expected) return { ok: false, reason: 'missing-section' };
    var subTokens = TU.primaryTokens(submittedText);
    if (!subTokens.length) return { ok: false, reason: 'empty' };
    var limit = maxSubmittedWords(expected.tokens.length);
    if (subTokens.length > limit) {
      return { ok: false, reason: 'too-long', limit: limit, submittedCount: subTokens.length, expectedCount: expected.tokens.length };
    }
    var primary = SC.scorePrimary(expected.tokens, subTokens);
    var exact = SC.scoreExactness(expected.text, submittedText, { lineBreaks: work.type === 'poem' });
    var miss = firstMiss(expected, primary);
    if (miss && miss.sectionId === null) miss.sectionId = work.sections[miss.sectionIndex].id;
    return {
      ok: true,
      workId: work.id,
      scope: scope === 'full' ? 'full' : 'section',
      sectionId: scope === 'full' ? null : scope,
      expected: expected,
      primary: primary,
      exact: exact,
      perSection: sectionBreakdown(work, expected, primary),
      firstMiss: miss
    };
  }

  function buildAttempt(result, id, startedAt, completedAt) {
    var started = Date.parse(startedAt);
    var completed = Date.parse(completedAt);
    var duration = isNaN(started) || isNaN(completed) ? 0 : Math.max(0, Math.round((completed - started) / 1000));
    return {
      id: id,
      workId: result.workId,
      scope: result.scope,
      sectionId: result.sectionId,
      primaryScore: result.primary.score,
      exactnessScore: result.exact.score,
      expectedWordCount: result.primary.expectedCount,
      submittedWordCount: result.primary.submittedCount,
      editCounts: {
        matches: result.primary.counts.matches,
        insertions: result.primary.counts.insertions,
        deletions: result.primary.counts.deletions,
        substitutions: result.primary.counts.substitutions
      },
      startedAt: startedAt,
      completedAt: completedAt,
      durationSeconds: Math.min(duration, 604800)
    };
  }

  function feedbackMessage(score) {
    var p = SC.displayPercent(score);
    var base = 'You recalled ' + p + '% of the words in the correct order.';
    if (score >= 100) return base + ' Every word is in place.';
    if (score >= SC.MASTERY_LEVELS.MASTERED_MIN) {
      return base + ' That meets the mastery mark. Look over any marked words below.';
    }
    if (score >= SC.MASTERY_LEVELS.NEARLY_MEMORIZED_MIN) {
      return base + ' You are close. Review the marked words and try again when ready.';
    }
    return base + ' Review the marked passage and try again when ready.';
  }

  MA.testing = {
    buildExpected: buildExpected,
    maxSubmittedWords: maxSubmittedWords,
    sectionBreakdown: sectionBreakdown,
    runTest: runTest,
    buildAttempt: buildAttempt,
    feedbackMessage: feedbackMessage
  };
})(window.MemorizeApp = window.MemorizeApp || {});
