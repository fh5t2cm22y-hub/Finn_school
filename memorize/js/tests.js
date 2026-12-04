/*
 * tests.js - browser tests for Memorize. Open test.html to run them.
 * Uses temporary storage keys only; the app's own key is never changed.
 */
(function (MA) {
  'use strict';

  var C = MA.content;
  var TU = MA.textUtils;
  var SC = MA.scoring;
  var ST = MA.storage;
  var P = MA.practice;
  var T = MA.testing;

  // Fingerprints of the verified texts (see README, "Source notes").
  var PINNED = {
    'paul-reveres-ride': { hash: '990a5023', words: 994 },
    'gettysburg-address': { hash: '3c3fbd97', words: 272 }
  };

  var results = [];
  var groupName = '';

  function group(name, fn) {
    groupName = name;
    fn();
  }

  function test(name, fn) {
    var started = Date.now();
    try {
      fn();
      results.push({ group: groupName, name: name, ok: true, ms: Date.now() - started });
    } catch (e) {
      results.push({ group: groupName, name: name, ok: false, message: (e && e.message) || String(e), ms: Date.now() - started });
    }
  }

  function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'assertion failed');
  }

  function eq(actual, expected, msg) {
    var a = JSON.stringify(actual);
    var b = JSON.stringify(expected);
    if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'expected ' + b + ' but got ' + a);
  }

  function words(text) {
    return TU.primaryWords(text);
  }

  function primary(expected, typed) {
    return SC.scorePrimary(expected, typed).score;
  }

  // A stand-in for localStorage, with an optional switch to make saving fail.
  function fakeStorage() {
    var map = {};
    return {
      failWrites: false,
      throwAll: false,
      getItem: function (k) {
        if (this.throwAll) throw new Error('blocked');
        return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null;
      },
      setItem: function (k, v) {
        if (this.throwAll || this.failWrites) throw new Error('quota exceeded');
        map[k] = String(v);
      },
      removeItem: function (k) {
        if (this.throwAll) throw new Error('blocked');
        delete map[k];
      }
    };
  }

  function tempKey() {
    return 'memorizationApp.test.' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function readKey(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return '(unavailable)'; }
  }

  var protectedBefore = {
    app: readKey(ST.STORAGE_KEY),
    elementMatch: readKey('elementMatch.v1')
  };

  /* ---------------- 15.1 normalization ---------------- */

  group('Normalization', function () {
    test('case differences are ignored', function () {
      eq(words('Listen My CHILDREN'), ['listen', 'my', 'children']);
    });
    test('commas, periods, quotation marks, and em dashes are ignored', function () {
      eq(words('“Listen, my children—and you.”'), ['listen', 'my', 'children', 'and', 'you']);
    });
    test('repeated white space and line breaks normalize', function () {
      eq(words('one  two\n\n three\tfour\r\nfive'), ['one', 'two', 'three', 'four', 'five']);
    });
    test('curly and straight apostrophes compare the same', function () {
      eq(words('horse’s'), words("horse's"));
      eq(words("horse's"), words('horses'));
    });
    test('cannot is treated as can not', function () {
      eq(words('we cannot dedicate'), ['we', 'can', 'not', 'dedicate']);
      eq(primary('we can not dedicate', 'we cannot dedicate'), 100);
    });
    test('empty input gives no words', function () {
      eq(words('').length, 0);
      eq(words('  — , . ; ').length, 0);
      eq(words(null).length, 0);
    });
    test('joined, split, and hyphenated forms all match', function () {
      eq(primary('on a great battle-field of that war', 'on a great battlefield of that war'), 100);
      eq(primary('on a great battle-field of that war', 'on a great battle field of that war'), 100);
      eq(primary('The Somerset, British man-of-war:', 'the somerset british man of war'), 100);
      eq(primary('The Somerset, British man-of-war:', 'the somerset british manofwar'), 100);
      eq(primary('a word that shall echo forevermore!', 'a word that shall echo for evermore'), 100);
      eq(primary('He saw the gilded weathercock', 'He saw the gilded weather-cock'), 100);
      eq(primary('from the town to-night,', 'from the town tonight'), 100);
      eq(primary('Then he said “Good night!”', 'then he said goodnight'), 100);
    });
    test('accepted spelling variants match', function () {
      eq(primary('On the sombre rafters', 'on the somber rafters'), 100);
      eq(primary('A hurry of hoofs in a village-street', 'a hurry of hooves in a village street'), 100);
      eq(primary('in Seventy-Five:', 'in 75'), 100);
      eq(primary('On the eighteenth of April', 'on the 18th of april'), 100);
      eq(primary('It was twelve by the village clock', 'it was 12 by the village clock'), 100);
    });
    test('ordinary misspellings still count as changed words', function () {
      assert(primary('When he galloped into Lexington.', 'when he galloped into lexinton') < 100);
    });
  });

  /* ---------------- 15.2 primary scoring ---------------- */

  var TEN = 'It is altogether fitting and proper that we should do';

  group('Primary score', function () {
    test('exact input scores 100%', function () {
      eq(primary(TEN, TEN), 100);
    });
    test('case and punctuation differences only score 100%', function () {
      eq(primary('It is altogether fitting and proper that we should do this.', 'it is ALTOGETHER fitting, and proper; that we should do this'), 100);
    });
    test('one missing word lowers the score by one word', function () {
      eq(primary(TEN, 'It is altogether fitting and proper that we do'), 90);
    });
    test('one extra word lowers the score by one word', function () {
      eq(primary(TEN, 'It is altogether fitting and very proper that we should do'), 90);
    });
    test('one changed word lowers the score by one word', function () {
      eq(primary(TEN, 'It is altogether fitting and right that we should do'), 90);
    });
    test('reordered words lower the score', function () {
      var s = primary(TEN, 'It is altogether fitting and proper that should we do');
      assert(s < 100, 'got ' + s);
      eq(s, 80);
    });
    test('empty answer scores 0%', function () {
      eq(primary(TEN, ''), 0);
    });
    test('score never goes below 0%', function () {
      eq(primary('one two', 'a b c d e f g h i j k l m n o p q r s t'), 0);
    });
    test('edit counts agree with the distance and word counts', function () {
      var cases = [
        [TEN, 'It is fitting and proper that we should do this and more'],
        ['Listen, my children, and you shall hear', 'listen children you shall shall hear me now'],
        ['a b c d e f', 'f e d c b a'],
        ['on a great battle-field of that war', 'on great battlefield of the war'],
        ['x', ''],
        ['one two three', 'zero one two three four']
      ];
      cases.forEach(function (c) {
        var r = SC.scorePrimary(c[0], c[1]);
        var k = r.counts;
        eq(k.matches + k.substitutions + k.deletions, r.expectedCount, 'expected words accounted for');
        eq(k.substitutions + k.deletions + k.insertions, r.distance, 'edits equal distance');
        var usedTyped = 0;
        r.ops.forEach(function (op) { usedTyped += op.s.length; });
        eq(usedTyped, r.submittedCount, 'typed words accounted for');
      });
    });
    test('scores are kept to two decimals and rounded down', function () {
      eq(SC.percentFromEdits(1, 3), 66.66);
      eq(SC.percentFromEdits(1, 20), 95);
      eq(SC.displayPercent(94.99), 94);
      eq(SC.displayPercent(95), 95);
      eq(SC.displayPercent(79.99), 79);
    });
    test('mastery levels follow the best score', function () {
      eq(SC.statusFromBest(94.99), SC.STATUS.NEARLY);
      eq(SC.statusFromBest(95), SC.STATUS.MASTERED);
      eq(SC.statusFromBest(80), SC.STATUS.NEARLY);
      eq(SC.statusFromBest(79.99), SC.STATUS.DEVELOPING);
      eq(SC.sectionStatus(null), SC.STATUS.NOT_STARTED);
      var sp = ST.defaultSectionProgress('00000000');
      eq(SC.sectionStatus(sp), SC.STATUS.NOT_STARTED);
      sp.highestPracticeMode = 7;
      eq(SC.sectionStatus(sp), SC.STATUS.LEARNING, 'practice alone never masters');
      sp.bestPrimaryScore = 96;
      eq(SC.sectionStatus(sp), SC.STATUS.MASTERED);
    });
    test('a whole-poem test scores quickly without freezing', function () {
      var poem = C.getWork('paul-reveres-ride');
      var text = C.workText(poem);
      var t0 = Date.now();
      var r = SC.scorePrimary(text, text);
      var ms = Date.now() - t0;
      eq(r.score, 100);
      assert(ms < 3000, 'took ' + ms + ' ms');
    });
    test('a far too long answer is refused before scoring', function () {
      var poem = C.getWork('paul-reveres-ride');
      var r = T.runTest(poem, 'introduction', new Array(400).join('word '));
      eq(r.ok, false);
      eq(r.reason, 'too-long');
      eq(T.runTest(poem, 'introduction', '   ').reason, 'empty');
    });
    test('whole-work test credits only the sections that were typed', function () {
      var poem = C.getWork('paul-reveres-ride');
      var typed = C.sectionText(poem, poem.sections[0]) + '\n' + C.sectionText(poem, poem.sections[1]);
      var r = T.runTest(poem, 'full', typed);
      eq(r.ok, true);
      eq(r.perSection[0].score, 100);
      eq(r.perSection[1].score, 100);
      eq(r.perSection[2].matches, 0);
      var d = ST.reconcile(ST.createDefaultData());
      ST.recordFullTest(d, poem, r.primary.score, r.exact.score, r.perSection, '2026-01-10T12:00:00.000Z', '2026-01-10');
      eq(d.works[poem.id].sections.introduction.bestPrimaryScore, 100);
      eq(d.works[poem.id].sections['crossing-to-charlestown'].bestPrimaryScore, null);
    });
  });

  /* ---------------- 15.3 exactness scoring ---------------- */

  group('Exactness score', function () {
    var poem = C.getWork('paul-reveres-ride');
    var intro = C.sectionText(poem, poem.sections[0]);
    test('exact canonical text scores 100%', function () {
      eq(SC.scoreExactness(intro, intro, { lineBreaks: true }).score, 100);
    });
    test('capital letter differences lower exactness', function () {
      var r = SC.scoreExactness(intro, intro.replace('Listen', 'listen'), { lineBreaks: true });
      assert(r.score < 100, 'got ' + r.score);
    });
    test('punctuation differences lower exactness', function () {
      var r = SC.scoreExactness(intro, intro.replace('Listen,', 'Listen'), { lineBreaks: true });
      assert(r.score < 100, 'got ' + r.score);
    });
    test('line-break differences in the poem lower exactness', function () {
      var r = SC.scoreExactness(intro, intro.replace(/\n/g, ' '), { lineBreaks: true });
      assert(r.score < 100, 'got ' + r.score);
    });
    test('line breaks do not matter for the speech', function () {
      var ga = C.getWork('gettysburg-address');
      var s1 = C.sectionText(ga, ga.sections[0]);
      eq(SC.scoreExactness(s1, s1.replace(/, /g, ',\n'), { lineBreaks: false }).score, 100);
    });
    test('hyphens, double hyphens, and em dashes count as the same mark', function () {
      var canon = 'we can not dedicate—we can not consecrate—we can not hallow—this ground.';
      eq(SC.scoreExactness(canon, 'we can not dedicate - we can not consecrate -- we can not hallow-this ground.', {}).score, 100);
    });
    test('curly and straight quotes count as the same mark', function () {
      eq(SC.scoreExactness('Then he said “Good night!”', 'Then he said "Good night!"', {}).score, 100);
      eq(SC.scoreExactness('his horse’s side,', "his horse's side,", {}).score, 100);
    });
  });

  /* ---------------- 15.4 content integrity ---------------- */

  group('Content', function () {
    var works = C.getWorks();
    test('exactly two works exist', function () {
      eq(works.length, 2);
    });
    test('the expected work IDs exist', function () {
      assert(C.getWork('paul-reveres-ride'), 'poem missing');
      assert(C.getWork('gettysburg-address'), 'address missing');
    });
    test('no duplicate work, section, or segment IDs', function () {
      var workIds = new Set();
      works.forEach(function (w) {
        assert(!workIds.has(w.id), 'duplicate work ' + w.id);
        workIds.add(w.id);
        var secIds = new Set();
        var segIds = new Set();
        w.sections.forEach(function (s) {
          assert(!secIds.has(s.id), 'duplicate section ' + s.id);
          secIds.add(s.id);
          s.segments.forEach(function (g) {
            assert(!segIds.has(g.id), 'duplicate segment ' + g.id);
            segIds.add(g.id);
          });
        });
      });
    });
    test('IDs are lower-case kebab case, and no section is named "full"', function () {
      var re = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
      works.forEach(function (w) {
        assert(re.test(w.id), w.id);
        assert(typeof w.contentVersion === 'number' && w.contentVersion >= 1, 'contentVersion');
        w.sections.forEach(function (s) {
          assert(re.test(s.id), s.id);
          assert(s.id !== 'full', 'section named full');
          s.segments.forEach(function (g) { assert(re.test(g.id), g.id); });
        });
      });
    });
    test('no empty works, sections, or segments', function () {
      works.forEach(function (w) {
        assert(w.sections.length > 0, w.id + ' has no sections');
        w.sections.forEach(function (s) {
          assert(s.title && s.title.trim(), 'empty section title');
          assert(s.segments.length > 0, s.id + ' has no segments');
          s.segments.forEach(function (g) {
            assert(typeof g.text === 'string' && g.text.trim().length > 0, g.id + ' is empty');
            eq(g.text, g.text.trim(), g.id + ' has extra spaces');
            assert(g.text.indexOf('\n') < 0, g.id + ' contains a line break');
          });
        });
      });
    });
    test('the poem has 130 lines in 16 sections and 14 stanzas', function () {
      var poem = C.getWork('paul-reveres-ride');
      eq(C.segmentTotal(poem), 130);
      eq(poem.sections.length, 16);
      eq(poem.sections.filter(function (s) { return s.startsStanza; }).length, 14);
      eq(C.workText(poem).split('\n').filter(function (l) { return l; }).length, 130);
    });
    test('the poem has the required first and last lines', function () {
      var poem = C.getWork('paul-reveres-ride');
      eq(poem.sections[0].segments[0].text, 'Listen, my children, and you shall hear');
      var last = poem.sections[poem.sections.length - 1];
      eq(last.segments[last.segments.length - 1].text, 'And the midnight message of Paul Revere.');
      eq(poem.sections[0].segments.length, 5, 'introduction is the first five lines');
    });
    test('the address is the Bliss copy', function () {
      var ga = C.getWork('gettysburg-address');
      eq(ga.title, 'Gettysburg Address');
      eq(ga.author, 'Abraham Lincoln');
      eq(ga.edition, 'Bliss copy');
      eq(ga.sections.length, 10);
      var text = C.workText(ga);
      assert(text.indexOf('Four score and seven years ago') === 0, 'opening');
      assert(text.indexOf('brought forth on this continent,') > 0, 'Bliss reads "forth on", not "forth, upon"');
      assert(text.indexOf('upon') < 0, 'Bliss has no "upon"');
      assert(text.indexOf('conceived in Liberty') > 0, 'Liberty is capitalized');
      assert(text.indexOf('battle-field') > 0, 'battle-field is hyphenated');
      assert(text.indexOf('final resting place') > 0, 'resting place is two words');
      eq(text.split('\n\n').length, 3, 'three paragraphs');
    });
    test('the address has "under God", canonical "can not", and the required ending', function () {
      var text = C.workText(C.getWork('gettysburg-address'));
      assert(text.indexOf('under God') > 0, 'under God');
      eq(text.split('can not').length - 1, 3, 'three times "can not"');
      assert(text.indexOf('cannot') < 0, 'no "cannot"');
      assert(/shall not perish from the earth\.$/.test(text), 'ending');
    });
    test('joining the segments gives the verified texts', function () {
      works.forEach(function (w) {
        var text = C.workText(w);
        eq(TU.hashString(text), PINNED[w.id].hash, w.id + ' fingerprint');
        eq(TU.primaryTokens(text).length, PINNED[w.id].words, w.id + ' word count');
      });
    });
  });

  /* ---------------- 15.5 storage ---------------- */

  group('Storage', function () {
    test('local storage is available for a temporary key', function () {
      assert(ST.storageAvailable(window.localStorage), 'localStorage is not available in this browser');
    });
    test('default data passes its own checks and covers every section', function () {
      var d = ST.reconcile(ST.createDefaultData());
      var res = ST.sanitizeData(JSON.parse(JSON.stringify(d)));
      eq(res.ok, true);
      C.getWorks().forEach(function (w) {
        w.sections.forEach(function (s) { assert(d.works[w.id].sections[s.id], 'missing ' + s.id); });
      });
    });
    test('save and reload round trip on a temporary key', function () {
      var key = tempKey();
      try {
        var a = ST.createStore({ key: key });
        eq(a.load().status, 'empty');
        ST.setDisplayName(a.data, 'Test Reader', ST.nowIso());
        var poem = C.getWork('paul-reveres-ride');
        ST.recordPracticeView(a.data, poem, poem.sections[0], 2, 4, ST.nowIso());
        eq(a.save().ok, true);
        var b = ST.createStore({ key: key });
        eq(b.load().status, 'ok');
        eq(b.data.student.displayName, 'Test Reader');
        eq(b.data.works[poem.id].sections.introduction.furthestSegmentIndex, 2);
        eq(b.data.works[poem.id].sections.introduction.highestPracticeMode, 4);
      } finally {
        window.localStorage.removeItem(key);
      }
    });
    test('malformed saved data is detected and left in place', function () {
      var fake = fakeStorage();
      fake.setItem('k', '{not json');
      var s = ST.createStore({ storage: fake, key: 'k' });
      var res = s.load();
      eq(res.status, 'corrupt');
      eq(s.data, null);
      eq(s.raw, '{not json');
      eq(fake.getItem('k'), '{not json', 'not erased');
    });
    test('invalid data is rejected', function () {
      eq(ST.sanitizeData({}).ok, false);
      eq(ST.sanitizeData([]).ok, false);
      eq(ST.sanitizeData({ schemaVersion: 1, works: 'x' }).ok, false);
      eq(ST.sanitizeData({ schemaVersion: 1, attempts: {} }).ok, false);
      eq(ST.sanitizeData({ schemaVersion: 1, student: { displayName: '' } }).ok, false);
      eq(ST.sanitizeData({ schemaVersion: 1, student: { displayName: new Array(40).join('x') } }).ok, false);
      eq(ST.sanitizeData({ schemaVersion: 2 }).reason, 'newer-version');
      var fake = fakeStorage();
      fake.setItem('k', JSON.stringify({ schemaVersion: 1, works: 5 }));
      eq(ST.createStore({ storage: fake, key: 'k' }).load().status, 'corrupt');
    });
    test('unknown properties are dropped', function () {
      var res = ST.sanitizeData({ schemaVersion: 1, surprise: '<b>x</b>', student: { displayName: 'Al', extra: 1 } });
      eq(res.ok, true);
      eq(res.data.surprise, undefined);
      eq(res.data.student.extra, undefined);
    });
    test('attempts are capped at the 200 most recent', function () {
      var d = ST.createDefaultData();
      for (var i = 0; i < 205; i++) {
        ST.addAttempt(d, { id: 'n' + i, workId: 'gettysburg-address', scope: 'full', sectionId: null, primaryScore: 50 });
      }
      eq(d.attempts.length, 200);
      eq(d.attempts[0].id, 'n5');
      eq(d.attempts[199].id, 'n204');
    });
    test('an export file passes the import checks', function () {
      var d = ST.reconcile(ST.createDefaultData());
      ST.setDisplayName(d, 'Reader', ST.nowIso());
      ST.addAttempt(d, { id: 'x1', workId: 'gettysburg-address', scope: 'section', sectionId: 's01', primaryScore: 88.5, exactnessScore: 70 });
      var text = JSON.stringify(ST.buildExport(d, ST.nowIso()));
      var res = ST.parseImportText(text);
      eq(res.ok, true);
      eq(res.preview.alias, 'Reader');
      eq(res.preview.attemptCount, 1);
      eq(ST.exportFilename('J. R. Smith!', new Date(2026, 0, 5)), 'memorization-progress-J-R-Smith-2026-01-05.json');
      eq(ST.exportFilename('', new Date(2026, 0, 5)), 'memorization-progress-student-2026-01-05.json');
    });
    test('bad import files are refused with a reason', function () {
      eq(ST.parseImportText('not json').reason, 'not-json');
      eq(ST.parseImportText('{"format":"something-else"}').reason, 'wrong-format');
      eq(ST.parseImportText(JSON.stringify({ format: ST.EXPORT_FORMAT, exportVersion: 9, exportedAt: ST.nowIso(), data: {} })).reason, 'unsupported-version');
      eq(ST.parseImportText(JSON.stringify({ format: ST.EXPORT_FORMAT, exportVersion: 1, exportedAt: ST.nowIso(), data: { schemaVersion: 1, works: [] } })).reason, 'invalid-data');
      eq(ST.parseImportText(JSON.stringify({ correct: 3, total: 25 })).reason, 'wrong-format', 'another app’s data');
    });
    test('a failed import leaves current progress unchanged', function () {
      var fake = fakeStorage();
      var s = ST.createStore({ storage: fake, key: 'k' });
      s.load();
      ST.setDisplayName(s.data, 'Current', ST.nowIso());
      s.save();
      var before = fake.getItem('k');
      var bad = ST.parseImportText('{"format":"nope"}');
      eq(bad.ok, false);
      eq(fake.getItem('k'), before, 'refused file changes nothing');
      var good = ST.parseImportText(JSON.stringify(ST.buildExport(ST.reconcile(ST.createDefaultData()), ST.nowIso())));
      eq(good.ok, true);
      fake.failWrites = true;
      var r = s.replaceData(good.data);
      eq(r.ok, false);
      eq(s.data.student.displayName, 'Current', 'memory copy kept');
      eq(fake.getItem('k'), before, 'stored copy kept');
    });
    test('blocked storage falls back to memory only', function () {
      var fake = fakeStorage();
      fake.throwAll = true;
      var s = ST.createStore({ storage: fake, key: 'k' });
      eq(s.mode, 'memory');
      eq(s.load().status, 'unavailable');
      var r = s.save();
      eq(r.ok, true);
      eq(r.persisted, false);
    });
    test('progress is kept only for sections whose text is unchanged', function () {
      var poem = C.getWork('paul-reveres-ride');
      var d = ST.reconcile(ST.createDefaultData());
      d.works[poem.id].sections.introduction.bestPrimaryScore = 90;
      d.works[poem.id].sections['lantern-signal'].bestPrimaryScore = 70;
      d.works[poem.id].sections['lantern-signal'].textHash = 'deadbeef';
      ST.addAttempt(d, { id: 'keep', workId: poem.id, scope: 'section', sectionId: 'lantern-signal', primaryScore: 70 });
      var again = ST.reconcile(ST.sanitizeData(JSON.parse(JSON.stringify(d))).data);
      eq(again.works[poem.id].sections.introduction.bestPrimaryScore, 90);
      eq(again.works[poem.id].sections['lantern-signal'].bestPrimaryScore, null);
      eq(again.attempts.length, 1, 'attempt history kept');
    });
    test('review schedule lengthens after passing and returns after a low score', function () {
      var sp = ST.defaultSectionProgress('00000000');
      sp.lastTestedAt = '2026-03-01T10:00:00.000Z';
      ST.applyReview(sp, 96, '2026-03-01');
      eq([sp.reviewStep, sp.reviewDueOn], [1, '2026-03-03']);
      ST.applyReview(sp, 99, '2026-03-02');
      eq([sp.reviewStep, sp.reviewDueOn], [1, '2026-03-03'], 'an early pass changes nothing');
      ST.applyReview(sp, 97, '2026-03-03');
      eq([sp.reviewStep, sp.reviewDueOn], [2, '2026-03-07']);
      eq(ST.isReviewDue(sp, '2026-03-06'), false);
      eq(ST.isReviewDue(sp, '2026-03-07'), true);
      ST.applyReview(sp, 70, '2026-03-08');
      eq([sp.reviewStep, sp.reviewDueOn], [0, '2026-03-09']);
    });
    test('the app’s own key and Element Match’s key were not changed by these tests', function () {
      eq(readKey(ST.STORAGE_KEY), protectedBefore.app);
      eq(readKey('elementMatch.v1'), protectedBefore.elementMatch);
    });
  });

  /* ---------------- 15.6 practice hiding ---------------- */

  group('Practice', function () {
    var poem = C.getWork('paul-reveres-ride');
    var ga = C.getWork('gettysburg-address');
    var allSegs = [];
    [poem, ga].forEach(function (w) {
      w.sections.forEach(function (s) {
        s.segments.forEach(function (g) { allSegs.push({ work: w, section: s, seg: g }); });
      });
    });
    function hidden(item, fraction, round) {
      var n = P.countWords(item.seg.text);
      return P.hiddenWordIndexes(n, fraction, P.hideSeed(item.work.id, item.section.id, item.seg.id, fraction, round));
    }
    function setStr(s) {
      return JSON.stringify(Array.from(s).sort(function (a, b) { return a - b; }));
    }
    test('the same seed hides the same words', function () {
      allSegs.slice(0, 40).forEach(function (it) {
        eq(setStr(hidden(it, 0.5, 3)), setStr(hidden(it, 0.5, 3)));
      });
    });
    test('a new pattern changes which words are hidden', function () {
      var changed = 0;
      allSegs.forEach(function (it) {
        if (setStr(hidden(it, 0.5, 0)) !== setStr(hidden(it, 0.5, 1))) changed++;
      });
      assert(changed > allSegs.length / 2, 'only ' + changed + ' of ' + allSegs.length + ' lines changed');
    });
    test('hide amounts are close to 25%, 50%, and 75%', function () {
      [0.25, 0.5, 0.75].forEach(function (f) {
        var total = 0;
        var hid = 0;
        allSegs.forEach(function (it) {
          total += P.countWords(it.seg.text);
          hid += hidden(it, f, 0).size;
        });
        var share = hid / total;
        assert(Math.abs(share - f) < 0.07, 'target ' + f + ', got ' + share.toFixed(3));
      });
    });
    test('punctuation is never treated as a word', function () {
      P.splitWords('Of the North-Church-tower, as a signal-light,—').forEach(function (p) {
        if (p.type === 'word') assert(/^[\p{L}\p{N}'’]+$/u.test(p.text), 'bad word part: ' + p.text);
      });
      eq(P.countWords('Of the North-Church-tower, as a signal-light,—'), 9);
      eq(P.splitWords('horse’s side,').filter(function (p) { return p.type === 'word'; }).length, 2);
    });
    test('25% and 50% never hide every word of a line', function () {
      allSegs.forEach(function (it) {
        var n = P.countWords(it.seg.text);
        if (n < 2) return;
        for (var round = 0; round < 15; round++) {
          assert(hidden(it, 0.25, round).size < n, it.seg.id + ' 25%');
          assert(hidden(it, 0.5, round).size < n, it.seg.id + ' 50%');
        }
      });
    });
    test('first letters keep spaces and punctuation', function () {
      eq(P.firstLetters('Listen, my children, and you shall hear'), 'L, m c, a y s h');
      eq(P.firstLetters('Of the North-Church-tower, as a signal-light,—'), 'O t N-C-t, a a s-l,—');
    });
    test('build-up shows from the start of the section', function () {
      var items = P.buildItems(poem, 'full');
      eq(items.length, 130);
      var i = 7;
      eq(P.visibleRange(items, i, 'build-up'), { start: 5, end: 7 });
      eq(P.visibleRange(items, i, 'current'), { start: 7, end: 7 });
    });
  });

  /* ---------------- report ---------------- */

  var passed = results.filter(function (r) { return r.ok; }).length;
  var failed = results.length - passed;
  window.__memorizeTestResults = { passed: passed, failed: failed, results: results };

  var summary = document.getElementById('summary');
  var list = document.getElementById('results');
  summary.textContent = (failed === 0 ? 'All ' + passed + ' tests passed.' : failed + ' of ' + results.length + ' tests failed.');
  summary.className = failed === 0 ? 'pass' : 'fail';
  var lastGroup = null;
  var ul = null;
  results.forEach(function (r) {
    if (r.group !== lastGroup) {
      var hdr = document.createElement('h2');
      hdr.textContent = r.group;
      list.appendChild(hdr);
      ul = document.createElement('ul');
      list.appendChild(ul);
      lastGroup = r.group;
    }
    var li = document.createElement('li');
    li.className = r.ok ? 'pass' : 'fail';
    li.textContent = (r.ok ? 'PASS  ' : 'FAIL  ') + r.name + (r.ok ? '' : ' — ' + r.message);
    ul.appendChild(li);
  });
  if (failed) console.error('Memorize tests: ' + failed + ' failed.', results.filter(function (r) { return !r.ok; }));
})(window.MemorizeApp = window.MemorizeApp || {});
