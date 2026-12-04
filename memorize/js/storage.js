/*
 * storage.js - saved progress for Memorize: schema, checking, saving, export,
 * import, and progress updates. No user interface code belongs here.
 *
 * Everything is kept under one browser storage key, memorizationApp.v1. This
 * app never reads, writes, or clears any other key, so other apps on the same
 * site (such as Element Match) are not touched.
 */
(function (MA) {
  'use strict';

  var C = MA.content;
  var TU = MA.textUtils;
  var SC = MA.scoring;

  var STORAGE_KEY = 'memorizationApp.v1';
  var SCHEMA_VERSION = 1;
  var APP_VERSION = '1.0.0';
  var MAX_ATTEMPTS = 200;
  var EXPORT_FORMAT = 'memorization-app-progress';
  var EXPORT_VERSION = 1;
  var MAX_IMPORT_BYTES = 2 * 1024 * 1024;
  var MAX_NAME_LENGTH = 30;
  var MAX_WORKS = 50;
  var MAX_SECTIONS = 500;
  var PRACTICE_VIEWS = ['build-up', 'current'];
  // Days until the next review after a passing test, by review step.
  // Step 0 is used after a test below the mastery mark.
  var REVIEW_INTERVAL_DAYS = [1, 2, 4, 8, 16, 32, 60];
  var ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,99}$/;

  /* ---------- dates ---------- */

  function nowIso() {
    return new Date().toISOString();
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  // Local calendar date as YYYY-MM-DD.
  function localDateString(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseDateOnly(str) {
    var p = String(str).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function addDays(dateStr, days) {
    var d = parseDateOnly(dateStr);
    d.setDate(d.getDate() + days);
    return localDateString(d);
  }

  // Whole calendar days from one YYYY-MM-DD date to another.
  function daysBetween(fromStr, toStr) {
    var a = parseDateOnly(fromStr);
    var b = parseDateOnly(toStr);
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  /* ---------- defaults ---------- */

  function createDefaultData() {
    return {
      schemaVersion: SCHEMA_VERSION,
      appVersion: APP_VERSION,
      student: null,
      preferences: { defaultPracticeView: 'build-up' },
      works: {},
      attempts: [],
      meta: { lastExportedAt: null }
    };
  }

  function defaultSectionProgress(textHash) {
    return {
      textHash: textHash || null,
      highestPracticeMode: 0,
      furthestSegmentIndex: -1,
      viewedAllSegments: false,
      oralRecitationCount: 0,
      lastPracticedAt: null,
      bestPrimaryScore: null,
      bestExactnessScore: null,
      lastPrimaryScore: null,
      testAttemptCount: 0,
      lastTestedAt: null,
      reviewStep: 0,
      reviewDueOn: null
    };
  }

  function defaultWorkProgress(contentVersion) {
    return {
      contentVersion: contentVersion,
      lastVisitedAt: null,
      lastSectionId: null,
      bestFullTestScore: null,
      bestFullExactnessScore: null,
      lastFullTestedAt: null,
      fullTestAttemptCount: 0,
      sections: {}
    };
  }

  /* ---------- checking (sanitizing) ---------- */

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function cleanString(v, max) {
    return typeof v === 'string' && v.length <= max ? v : null;
  }

  function cleanIso(v) {
    if (typeof v !== 'string' || v.length > 40) return null;
    return isNaN(Date.parse(v)) ? null : v;
  }

  function cleanDateOnly(v) {
    return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  }

  function cleanInt(v, min, max, fallback) {
    return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= min && v <= max ? v : fallback;
  }

  function cleanScore(v) {
    return typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100 ? v : null;
  }

  function cleanId(v) {
    return typeof v === 'string' && ID_PATTERN.test(v) ? v : null;
  }

  function sanitizeSection(raw) {
    var sp = defaultSectionProgress(null);
    if (!isPlainObject(raw)) return sp;
    sp.textHash = typeof raw.textHash === 'string' && /^[0-9a-f]{8}$/.test(raw.textHash) ? raw.textHash : null;
    sp.highestPracticeMode = cleanInt(raw.highestPracticeMode, 0, 7, 0);
    sp.furthestSegmentIndex = cleanInt(raw.furthestSegmentIndex, -1, 100000, -1);
    sp.viewedAllSegments = raw.viewedAllSegments === true;
    sp.oralRecitationCount = cleanInt(raw.oralRecitationCount, 0, 1000000, 0);
    sp.lastPracticedAt = cleanIso(raw.lastPracticedAt);
    sp.bestPrimaryScore = cleanScore(raw.bestPrimaryScore);
    sp.bestExactnessScore = cleanScore(raw.bestExactnessScore);
    sp.lastPrimaryScore = cleanScore(raw.lastPrimaryScore);
    sp.testAttemptCount = cleanInt(raw.testAttemptCount, 0, 1000000, 0);
    sp.lastTestedAt = cleanIso(raw.lastTestedAt);
    sp.reviewStep = cleanInt(raw.reviewStep, 0, REVIEW_INTERVAL_DAYS.length - 1, 0);
    sp.reviewDueOn = cleanDateOnly(raw.reviewDueOn);
    return sp;
  }

  function sanitizeWork(raw) {
    var wp = defaultWorkProgress(cleanInt(raw.contentVersion, 1, 1000000, 1));
    wp.lastVisitedAt = cleanIso(raw.lastVisitedAt);
    wp.lastSectionId = cleanId(raw.lastSectionId);
    wp.bestFullTestScore = cleanScore(raw.bestFullTestScore);
    wp.bestFullExactnessScore = cleanScore(raw.bestFullExactnessScore);
    wp.lastFullTestedAt = cleanIso(raw.lastFullTestedAt);
    wp.fullTestAttemptCount = cleanInt(raw.fullTestAttemptCount, 0, 1000000, 0);
    if (isPlainObject(raw.sections)) {
      Object.keys(raw.sections).slice(0, MAX_SECTIONS).forEach(function (sid) {
        if (ID_PATTERN.test(sid)) wp.sections[sid] = sanitizeSection(raw.sections[sid]);
      });
    }
    return wp;
  }

  function sanitizeAttempt(raw) {
    if (!isPlainObject(raw)) return null;
    var workId = cleanId(raw.workId);
    var scope = raw.scope === 'section' || raw.scope === 'full' ? raw.scope : null;
    var sectionId = cleanId(raw.sectionId);
    var primary = cleanScore(raw.primaryScore);
    if (!workId || !scope || primary === null) return null;
    if (scope === 'section' && !sectionId) return null;
    var ec = isPlainObject(raw.editCounts) ? raw.editCounts : {};
    return {
      id: cleanString(raw.id, 64) || ('a-imported-' + Math.random().toString(36).slice(2, 10)),
      workId: workId,
      scope: scope,
      sectionId: scope === 'section' ? sectionId : null,
      primaryScore: primary,
      exactnessScore: cleanScore(raw.exactnessScore),
      expectedWordCount: cleanInt(raw.expectedWordCount, 0, 1000000, 0),
      submittedWordCount: cleanInt(raw.submittedWordCount, 0, 1000000, 0),
      editCounts: {
        matches: cleanInt(ec.matches, 0, 1000000, 0),
        insertions: cleanInt(ec.insertions, 0, 1000000, 0),
        deletions: cleanInt(ec.deletions, 0, 1000000, 0),
        substitutions: cleanInt(ec.substitutions, 0, 1000000, 0)
      },
      startedAt: cleanIso(raw.startedAt),
      completedAt: cleanIso(raw.completedAt),
      durationSeconds: cleanInt(raw.durationSeconds, 0, 604800, 0)
    };
  }

  /*
   * Check parsed data and copy only known, well-formed fields into a fresh
   * object. Unknown properties are dropped. Returns {ok, data} or {ok, reason}.
   */
  function sanitizeData(raw) {
    if (!isPlainObject(raw)) return { ok: false, reason: 'not-object' };
    if (typeof raw.schemaVersion !== 'number') return { ok: false, reason: 'no-schema-version' };
    if (raw.schemaVersion > SCHEMA_VERSION) return { ok: false, reason: 'newer-version' };
    if (raw.schemaVersion !== SCHEMA_VERSION) return { ok: false, reason: 'unknown-version' };
    if (raw.works !== undefined && !isPlainObject(raw.works)) return { ok: false, reason: 'bad-works' };
    if (raw.attempts !== undefined && !Array.isArray(raw.attempts)) return { ok: false, reason: 'bad-attempts' };
    if (raw.student !== undefined && raw.student !== null && !isPlainObject(raw.student)) {
      return { ok: false, reason: 'bad-student' };
    }
    var data = createDefaultData();
    if (raw.student) {
      var name = typeof raw.student.displayName === 'string' ? raw.student.displayName.trim() : '';
      if (!name || name.length > MAX_NAME_LENGTH) return { ok: false, reason: 'bad-name' };
      data.student = {
        displayName: name,
        createdAt: cleanIso(raw.student.createdAt),
        updatedAt: cleanIso(raw.student.updatedAt)
      };
    }
    if (isPlainObject(raw.preferences) && PRACTICE_VIEWS.indexOf(raw.preferences.defaultPracticeView) >= 0) {
      data.preferences.defaultPracticeView = raw.preferences.defaultPracticeView;
    }
    if (isPlainObject(raw.meta)) {
      data.meta.lastExportedAt = cleanIso(raw.meta.lastExportedAt);
    }
    if (raw.works) {
      Object.keys(raw.works).slice(0, MAX_WORKS).forEach(function (wid) {
        if (ID_PATTERN.test(wid) && isPlainObject(raw.works[wid])) {
          data.works[wid] = sanitizeWork(raw.works[wid]);
        }
      });
    }
    if (raw.attempts) {
      var list = [];
      raw.attempts.forEach(function (a) {
        var c = sanitizeAttempt(a);
        if (c) list.push(c);
      });
      data.attempts = list.slice(-MAX_ATTEMPTS);
    }
    return { ok: true, data: data };
  }

  /* ---------- matching saved progress to the current texts ---------- */

  function sectionHash(work, section) {
    return TU.hashString(C.sectionText(work, section));
  }

  /*
   * Make sure every current work and section has a progress record. A section
   * keeps its progress only if its text fingerprint is unchanged, so progress
   * is never applied to a section whose wording changed. Attempt history is
   * always kept. Records for works or sections no longer in the content are
   * left in place untouched.
   */
  function reconcile(data) {
    C.getWorks().forEach(function (work) {
      var wp = data.works[work.id];
      if (!wp) {
        wp = defaultWorkProgress(work.contentVersion);
        data.works[work.id] = wp;
      }
      var versionChanged = wp.contentVersion !== work.contentVersion;
      if (versionChanged) {
        wp.bestFullTestScore = null;
        wp.bestFullExactnessScore = null;
        wp.contentVersion = work.contentVersion;
      }
      work.sections.forEach(function (section) {
        var h = sectionHash(work, section);
        var sp = wp.sections[section.id];
        var keep = !!sp && (sp.textHash ? sp.textHash === h : !versionChanged);
        if (keep) {
          sp.textHash = h;
          if (sp.furthestSegmentIndex > section.segments.length - 1) {
            sp.furthestSegmentIndex = section.segments.length - 1;
          }
        } else {
          wp.sections[section.id] = defaultSectionProgress(h);
        }
      });
      if (wp.lastSectionId && !C.getSection(work, wp.lastSectionId)) wp.lastSectionId = null;
    });
    return data;
  }

  /* ---------- the store ---------- */

  function getLocalStorage() {
    try { return window.localStorage; } catch (e) { return null; }
  }

  function storageAvailable(storage) {
    if (!storage) return false;
    try {
      var probe = STORAGE_KEY + '.__probe__';
      storage.setItem(probe, '1');
      var ok = storage.getItem(probe) === '1';
      storage.removeItem(probe);
      return ok;
    } catch (e) {
      return false;
    }
  }

  /*
   * A store wraps one storage key. options.storage and options.key let tests
   * use a temporary key or a stand-in storage object.
   * mode: 'persistent' (saving works) or 'memory' (nothing survives a reload).
   */
  function createStore(options) {
    options = options || {};
    var storage = options.storage !== undefined ? options.storage : getLocalStorage();
    var store = {
      key: options.key || STORAGE_KEY,
      storage: storage,
      mode: storageAvailable(storage) ? 'persistent' : 'memory',
      data: null,
      raw: null,
      lastError: null
    };

    store.load = function () {
      store.raw = null;
      if (store.mode !== 'persistent') {
        store.data = reconcile(createDefaultData());
        return { status: 'unavailable' };
      }
      var raw;
      try {
        raw = store.storage.getItem(store.key);
      } catch (e) {
        store.mode = 'memory';
        store.data = reconcile(createDefaultData());
        return { status: 'unavailable' };
      }
      if (raw === null || raw === undefined) {
        store.data = reconcile(createDefaultData());
        return { status: 'empty' };
      }
      var parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        store.data = null;
        store.raw = raw;
        return { status: 'corrupt', reason: 'not-json' };
      }
      var res = sanitizeData(parsed);
      if (!res.ok) {
        store.data = null;
        store.raw = raw;
        return { status: 'corrupt', reason: res.reason };
      }
      store.data = reconcile(res.data);
      return { status: 'ok' };
    };

    store.save = function () {
      if (!store.data) return { ok: false, error: 'no-data' };
      store.data.appVersion = APP_VERSION;
      if (store.mode !== 'persistent') return { ok: true, persisted: false };
      try {
        store.storage.setItem(store.key, JSON.stringify(store.data));
        store.lastError = null;
        return { ok: true, persisted: true };
      } catch (e) {
        store.lastError = e;
        return { ok: false, error: e };
      }
    };

    // Keep running without saving, leaving whatever is stored untouched.
    store.useMemoryOnly = function () {
      store.mode = 'memory';
      if (!store.data) store.data = reconcile(createDefaultData());
    };

    // Replace stored data with a fresh start (after the person confirms).
    store.startOver = function () {
      var previous = store.data;
      store.data = reconcile(createDefaultData());
      var r = store.save();
      if (!r.ok) store.data = previous;
      return r;
    };

    // Replace all data, for example from an import. On a failed save the
    // previous data stays in place.
    store.replaceData = function (newData) {
      var previous = store.data;
      store.data = reconcile(newData);
      var r = store.save();
      if (!r.ok) store.data = previous;
      return r;
    };

    // Remove this store's key only. Used by tests for temporary keys.
    store.removeKey = function () {
      try { store.storage.removeItem(store.key); return true; } catch (e) { return false; }
    };

    return store;
  }

  /* ---------- progress updates ---------- */

  function workProgress(data, work) {
    var wp = data.works[work.id];
    if (!wp) {
      reconcile(data);
      wp = data.works[work.id];
    }
    return wp;
  }

  function sectionProgress(data, work, section) {
    var wp = workProgress(data, work);
    var sp = wp.sections[section.id];
    if (!sp) {
      sp = defaultSectionProgress(sectionHash(work, section));
      wp.sections[section.id] = sp;
    }
    return sp;
  }

  function recordPracticeView(data, work, section, segIndex, modeNumber, now) {
    var wp = workProgress(data, work);
    var sp = sectionProgress(data, work, section);
    if (modeNumber > sp.highestPracticeMode) sp.highestPracticeMode = modeNumber;
    if (segIndex > sp.furthestSegmentIndex) sp.furthestSegmentIndex = segIndex;
    if (sp.furthestSegmentIndex >= section.segments.length - 1) sp.viewedAllSegments = true;
    sp.lastPracticedAt = now;
    wp.lastVisitedAt = now;
    wp.lastSectionId = section.id;
  }

  function recordOralRecitation(data, work, section, now) {
    var wp = workProgress(data, work);
    var sp = sectionProgress(data, work, section);
    sp.oralRecitationCount += 1;
    sp.lastPracticedAt = now;
    wp.lastVisitedAt = now;
    wp.lastSectionId = section.id;
    return sp.oralRecitationCount;
  }

  /*
   * Review schedule. A test at or above the mastery mark moves the section to
   * the next, longer interval, unless it was taken before the review was due,
   * in which case the schedule stays as it was. A test below the mark brings
   * the review back to the next day.
   */
  function applyReview(sp, score, today) {
    if (score >= SC.MASTERY_LEVELS.MASTERED_MIN) {
      var early = sp.reviewDueOn && today < sp.reviewDueOn;
      if (!early) {
        sp.reviewStep = Math.min(sp.reviewStep + 1, REVIEW_INTERVAL_DAYS.length - 1);
        sp.reviewDueOn = addDays(today, REVIEW_INTERVAL_DAYS[sp.reviewStep]);
      }
    } else {
      sp.reviewStep = 0;
      sp.reviewDueOn = addDays(today, REVIEW_INTERVAL_DAYS[0]);
    }
  }

  function isReviewDue(sp, today) {
    return !!(sp && sp.reviewDueOn && sp.lastTestedAt && sp.reviewDueOn <= today);
  }

  function recordSectionTest(data, work, section, primaryScore, exactScore, completedAt, today) {
    var wp = workProgress(data, work);
    var sp = sectionProgress(data, work, section);
    var previousBest = sp.bestPrimaryScore;
    if (previousBest === null || primaryScore > previousBest) sp.bestPrimaryScore = primaryScore;
    if (sp.bestExactnessScore === null || exactScore > sp.bestExactnessScore) sp.bestExactnessScore = exactScore;
    sp.lastPrimaryScore = primaryScore;
    sp.testAttemptCount += 1;
    sp.lastTestedAt = completedAt;
    applyReview(sp, primaryScore, today);
    wp.lastVisitedAt = completedAt;
    wp.lastSectionId = section.id;
    return { previousBest: previousBest, newBest: previousBest === null || primaryScore > previousBest };
  }

  /*
   * A whole-work test. Each section's share of the test can only help that
   * section: it raises the section's best score if higher, and a share at or
   * above the mastery mark counts as a passing review. A low share does not
   * reset a section's review schedule, since a long test may be left unfinished.
   * perSection: [{sectionId, score, matches}].
   */
  function recordFullTest(data, work, primaryScore, exactScore, perSection, completedAt, today) {
    var wp = workProgress(data, work);
    var previousBest = wp.bestFullTestScore;
    if (previousBest === null || primaryScore > previousBest) wp.bestFullTestScore = primaryScore;
    if (wp.bestFullExactnessScore === null || exactScore > wp.bestFullExactnessScore) {
      wp.bestFullExactnessScore = exactScore;
    }
    wp.lastFullTestedAt = completedAt;
    wp.fullTestAttemptCount += 1;
    wp.lastVisitedAt = completedAt;
    var credited = [];
    (perSection || []).forEach(function (ps) {
      var section = C.getSection(work, ps.sectionId);
      // A section with no matched words was not attempted; leave it alone.
      if (!section || !ps.matches) return;
      var sp = sectionProgress(data, work, section);
      if (sp.bestPrimaryScore === null || ps.score > sp.bestPrimaryScore) {
        sp.bestPrimaryScore = ps.score;
        credited.push(section.id);
      }
      if (ps.score >= SC.MASTERY_LEVELS.MASTERED_MIN) {
        sp.lastPrimaryScore = ps.score;
        sp.lastTestedAt = completedAt;
        applyReview(sp, ps.score, today);
      } else if (!sp.lastTestedAt) {
        sp.lastTestedAt = completedAt;
        sp.lastPrimaryScore = ps.score;
        applyReview(sp, ps.score, today);
      }
    });
    return { previousBest: previousBest, newBest: previousBest === null || primaryScore > previousBest, raisedSections: credited };
  }

  function newAttemptId() {
    return 'a-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function addAttempt(data, attempt) {
    data.attempts.push(attempt);
    if (data.attempts.length > MAX_ATTEMPTS) {
      data.attempts.splice(0, data.attempts.length - MAX_ATTEMPTS);
    }
  }

  function resetWork(data, workId) {
    var work = C.getWork(workId);
    delete data.works[workId];
    data.attempts = data.attempts.filter(function (a) { return a.workId !== workId; });
    if (work) reconcile(data);
  }

  // Clears all scores and practice records. The name and settings stay.
  function resetAllProgress(data) {
    data.works = {};
    data.attempts = [];
    reconcile(data);
  }

  function setDisplayName(data, name, now) {
    var clean = typeof name === 'string' ? name.trim() : '';
    if (!clean) return { ok: false, reason: 'empty' };
    if (clean.length > MAX_NAME_LENGTH) return { ok: false, reason: 'too-long' };
    if (data.student) {
      data.student.displayName = clean;
      data.student.updatedAt = now;
    } else {
      data.student = { displayName: clean, createdAt: now, updatedAt: now };
    }
    return { ok: true };
  }

  /* ---------- export and import ---------- */

  function buildExport(data, now) {
    return {
      format: EXPORT_FORMAT,
      exportVersion: EXPORT_VERSION,
      exportedAt: now,
      appVersion: APP_VERSION,
      data: JSON.parse(JSON.stringify(data))
    };
  }

  function exportFilename(alias, date) {
    var a = String(alias || '');
    if (typeof a.normalize === 'function') {
      try { a = a.normalize('NFKD'); } catch (e) { /* keep as is */ }
    }
    a = a.replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
    if (!a) a = 'student';
    return 'memorization-progress-' + a + '-' + localDateString(date || new Date()) + '.json';
  }

  /*
   * Check the text of an import file. Never runs anything from the file.
   * Returns {ok, data, preview} or {ok: false, reason}, where reason is one of
   * too-large, not-json, wrong-format, unsupported-version, invalid-data.
   */
  function parseImportText(text) {
    if (typeof text !== 'string') return { ok: false, reason: 'not-json' };
    if (text.length > MAX_IMPORT_BYTES) return { ok: false, reason: 'too-large' };
    var obj;
    try {
      obj = JSON.parse(text);
    } catch (e) {
      return { ok: false, reason: 'not-json' };
    }
    if (!isPlainObject(obj) || obj.format !== EXPORT_FORMAT) return { ok: false, reason: 'wrong-format' };
    if (typeof obj.exportVersion !== 'number') return { ok: false, reason: 'wrong-format' };
    if (obj.exportVersion > EXPORT_VERSION) return { ok: false, reason: 'unsupported-version' };
    if (obj.exportVersion !== EXPORT_VERSION) return { ok: false, reason: 'wrong-format' };
    var exportedAt = cleanIso(obj.exportedAt);
    if (!exportedAt) return { ok: false, reason: 'invalid-data' };
    var res = sanitizeData(obj.data);
    if (!res.ok) {
      return { ok: false, reason: res.reason === 'newer-version' ? 'unsupported-version' : 'invalid-data' };
    }
    return {
      ok: true,
      data: res.data,
      preview: {
        alias: res.data.student ? res.data.student.displayName : null,
        exportedAt: exportedAt,
        attemptCount: res.data.attempts.length,
        appVersion: cleanString(obj.appVersion, 20)
      }
    };
  }

  MA.storage = {
    STORAGE_KEY: STORAGE_KEY,
    SCHEMA_VERSION: SCHEMA_VERSION,
    APP_VERSION: APP_VERSION,
    MAX_ATTEMPTS: MAX_ATTEMPTS,
    EXPORT_FORMAT: EXPORT_FORMAT,
    EXPORT_VERSION: EXPORT_VERSION,
    MAX_IMPORT_BYTES: MAX_IMPORT_BYTES,
    MAX_NAME_LENGTH: MAX_NAME_LENGTH,
    REVIEW_INTERVAL_DAYS: REVIEW_INTERVAL_DAYS,
    nowIso: nowIso,
    localDateString: localDateString,
    addDays: addDays,
    daysBetween: daysBetween,
    createDefaultData: createDefaultData,
    defaultSectionProgress: defaultSectionProgress,
    sanitizeData: sanitizeData,
    reconcile: reconcile,
    sectionHash: sectionHash,
    storageAvailable: storageAvailable,
    createStore: createStore,
    workProgress: workProgress,
    sectionProgress: sectionProgress,
    recordPracticeView: recordPracticeView,
    recordOralRecitation: recordOralRecitation,
    applyReview: applyReview,
    isReviewDue: isReviewDue,
    recordSectionTest: recordSectionTest,
    recordFullTest: recordFullTest,
    newAttemptId: newAttemptId,
    addAttempt: addAttempt,
    resetWork: resetWork,
    resetAllProgress: resetAllProgress,
    setDisplayName: setDisplayName,
    buildExport: buildExport,
    exportFilename: exportFilename,
    parseImportText: parseImportText
  };
})(window.MemorizeApp = window.MemorizeApp || {});
