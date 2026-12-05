/*
 * app.js - screens, routing, and event handling for Memorize.
 *
 * Routes (the part of the address after #):
 *   setup, home, work/WORK, practice/WORK/SECTION, practice/WORK/full,
 *   test/WORK/SECTION, test/WORK/full, results, settings
 */
(function (MA) {
  'use strict';

  var C = MA.content;
  var TU = MA.textUtils;
  var SC = MA.scoring;
  var ST = MA.storage;
  var P = MA.practice;
  var T = MA.testing;
  var U = MA.ui;
  var h = U ? U.h : null;

  var state = {
    store: null,
    route: { name: '', args: [] },
    practice: null,
    practiceStart: null,
    rounds: {},
    drafts: {},
    testStartedAt: {},
    lastResult: null,
    pendingImport: null,
    settingsMessage: null,
    saveFailed: false,
    hadError: false
  };

  var mainEl = null;
  var bannersEl = null;

  /* ---------- small helpers ---------- */

  function data() {
    return state.store.data;
  }

  function today() {
    return ST.localDateString(new Date());
  }

  function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function pct(score) {
    return SC.displayPercent(score) + '%';
  }

  function workHash(work) { return '#work/' + work.id; }
  function practiceHash(work, scope) { return '#practice/' + work.id + '/' + scope; }
  function testHash(work, scope) { return '#test/' + work.id + '/' + scope; }

  function safeDecode(s) {
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }

  function parseHash() {
    var raw = (window.location.hash || '').replace(/^#\/?/, '');
    if (!raw) return { name: '', args: [] };
    var parts = raw.split('/').map(safeDecode);
    return { name: parts[0], args: parts.slice(1) };
  }

  function go(hash, replace) {
    if (window.location.hash === hash) {
      render();
      return;
    }
    if (replace) window.location.replace(hash);
    else window.location.hash = hash;
  }

  function save() {
    var r = state.store.save();
    state.saveFailed = !r.ok;
    if (!r.ok) console.error('Memorize: saving failed.', r.error);
    renderBanners();
    return r;
  }

  function appendAll(parent, nodes) {
    nodes.forEach(function (n) {
      if (!n) return;
      if (Array.isArray(n)) appendAll(parent, n);
      else parent.appendChild(n);
    });
  }

  function show(docTitle, nodes) {
    U.clear(mainEl);
    appendAll(mainEl, nodes);
    document.title = docTitle + ' · Memorize';
    updateNav();
    window.scrollTo(0, 0);
    var heading = mainEl.querySelector('h1');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus();
    }
  }

  function crumbs(links) {
    var nav = h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' });
    var ol = h('ol');
    links.forEach(function (l) {
      ol.appendChild(h('li', null, h('a', { href: l.href }, l.text)));
    });
    nav.appendChild(ol);
    return nav;
  }

  function updateNav() {
    var nav = document.getElementById('site-nav');
    if (!nav) return;
    nav.hidden = !(state.store && state.store.data && state.store.data.student);
  }

  function renderBanners() {
    if (!bannersEl) return;
    U.clear(bannersEl);
    if (state.store && state.store.mode === 'memory' && state.store.data) {
      bannersEl.appendChild(h('div', { class: 'banner banner-warn' }, [
        h('strong', null, 'Progress is not being saved. '),
        'This browser is not letting the app save, so your progress will be lost when you close this page. ' +
        'If this is a Private window, open the app in a normal window instead.'
      ]));
    }
    if (state.saveFailed) {
      bannersEl.appendChild(h('div', { class: 'banner banner-warn' }, [
        h('strong', null, 'The last change could not be saved. '),
        'The browser’s storage may be full or turned off. Progress saved earlier is still there.'
      ]));
    }
    if (state.hadError) {
      bannersEl.appendChild(h('div', { class: 'banner banner-warn' }, [
        h('strong', null, 'Something went wrong on this page. '),
        'Please reload the page. Your saved progress is safe.'
      ]));
    }
  }

  /* ---------- progress summaries ---------- */

  function workSummary(work) {
    var wp = ST.workProgress(data(), work);
    var t = today();
    var weight = 0;
    var mastered = 0;
    var due = [];
    var active = false;
    work.sections.forEach(function (sec) {
      var sp = wp.sections[sec.id];
      var st = SC.sectionStatus(sp);
      weight += SC.STATUS_WEIGHT[st];
      if (st === SC.STATUS.MASTERED) mastered++;
      if (st !== SC.STATUS.NOT_STARTED) active = true;
      if (ST.isReviewDue(sp, t)) due.push(sec);
    });
    return {
      wp: wp,
      percent: Math.floor(weight / work.sections.length * 100 + 1e-9),
      mastered: mastered,
      total: work.sections.length,
      due: due,
      active: active || wp.bestFullTestScore !== null
    };
  }

  // The section to suggest next: a review that is due, else the section in
  // progress, else the first section not yet mastered.
  function nextSection(work, sum) {
    if (sum.due.length) return { section: sum.due[0], reason: 'review due' };
    var wp = sum.wp;
    var last = wp.lastSectionId ? C.getSection(work, wp.lastSectionId) : null;
    if (last && SC.sectionStatus(wp.sections[last.id]) !== SC.STATUS.MASTERED) {
      return { section: last, reason: 'keep going' };
    }
    for (var i = 0; i < work.sections.length; i++) {
      var sec = work.sections[i];
      if (SC.sectionStatus(wp.sections[sec.id]) !== SC.STATUS.MASTERED) {
        return { section: sec, reason: i === 0 && !sum.active ? 'start here' : 'next to learn' };
      }
    }
    return { section: work.sections[0], reason: 'every section is mastered' };
  }

  function reviewText(sp, t) {
    if (!sp || !sp.lastTestedAt || !sp.reviewDueOn) return null;
    if (sp.reviewDueOn <= t) return { due: true, text: 'Review due' };
    return { due: false, text: 'Next review: ' + U.formatDay(sp.reviewDueOn) };
  }

  function hasAnyActivity(d) {
    if (d.attempts.length) return true;
    return C.getWorks().some(function (w) {
      var wp = d.works[w.id];
      return !!wp && w.sections.some(function (s) {
        return SC.sectionStatus(wp.sections[s.id]) !== SC.STATUS.NOT_STARTED;
      });
    });
  }

  /* ---------- setup ---------- */

  function renderSetup() {
    var input = h('input', {
      type: 'text', id: 'display-name', name: 'display-name', maxlength: String(ST.MAX_NAME_LENGTH),
      autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'name-help'
    });
    var errorEl = h('p', { class: 'field-error', id: 'name-error', hidden: true });
    var form = h('form', { class: 'card form-card', novalidate: true }, [
      h('label', { for: 'display-name', class: 'field-label' }, 'Your first name, initials, or a nickname'),
      h('p', { id: 'name-help', class: 'hint' },
        'Up to 30 letters. It stays on this computer and is never sent anywhere.'),
      input,
      errorEl,
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn btn-primary' }, 'Continue'))
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var res = ST.setDisplayName(data(), input.value, ST.nowIso());
      if (!res.ok) {
        errorEl.textContent = res.reason === 'empty'
          ? 'Please type a name, initials, or nickname to continue.'
          : 'Please use 30 letters or fewer.';
        errorEl.hidden = false;
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', 'name-help name-error');
        input.focus();
        return;
      }
      save();
      go('#home', true);
    });
    var nodes = [
      h('div', { class: 'setup' }, [
        h('h1', null, 'Welcome to Memorize'),
        h('p', { class: 'lead' }, 'Learn great poems and speeches by heart, a few lines at a time.'),
        state.store.mode === 'memory'
          ? h('p', { class: 'note note-warn' },
            'This browser is not letting the app save right now. You can still practice, but your name and progress will be lost when you close the page.')
          : null,
        form
      ])
    ];
    show('Welcome', nodes);
  }

  /* ---------- home (dashboard) ---------- */

  function backupReminder() {
    var d = data();
    if (!hasAnyActivity(d)) return null;
    var last = d.meta.lastExportedAt;
    var days = last ? ST.daysBetween(ST.localDateString(new Date(last)), today()) : null;
    if (days !== null && days < 7) return null;
    return h('section', { class: 'note note-info', 'aria-labelledby': 'backup-note-title' }, [
      h('h2', { id: 'backup-note-title', class: 'note-title' }, 'Time to save a backup'),
      h('p', null, 'Your progress is kept only in this browser, and browsers sometimes clear saved website data. ' +
        (last ? 'Your last backup was ' + U.plural(days, 'day') + ' ago.' : 'You have not saved a backup yet.')),
      U.linkButton('Save a backup in Settings', '#settings')
    ]);
  }

  function workCard(work) {
    var sum = workSummary(work);
    var nxt = nextSection(work, sum);
    var wp = sum.wp;
    var wholeWord = work.type === 'poem' ? 'poem' : 'speech';
    var last = wp.lastSectionId ? C.getSection(work, wp.lastSectionId) : null;
    var actions = h('div', { class: 'actions' });
    if (last && sum.active) {
      actions.appendChild(U.linkButton('Continue: ' + last.title, practiceHash(work, last.id), { kind: 'primary' }));
    }
    actions.appendChild(U.linkButton('Practice', practiceHash(work, nxt.section.id), {
      kind: last && sum.active ? null : 'primary',
      ariaLabel: 'Practice ' + nxt.section.title
    }));
    actions.appendChild(U.linkButton('Test', testHash(work, nxt.section.id), { ariaLabel: 'Test ' + nxt.section.title }));
    actions.appendChild(U.linkButton('All sections', workHash(work), { kind: 'quiet' }));
    return h('article', { class: 'card work-card' }, [
      h('h2', { class: 'work-title' }, h('a', { href: workHash(work) }, work.title)),
      h('p', { class: 'byline' }, work.author),
      U.progressBar(sum.percent, 'Overall progress for ' + work.title),
      h('p', { class: 'stat' }, sum.mastered + ' of ' + sum.total + ' sections mastered'),
      h('p', { class: 'stat' }, [
        'Best whole-' + wholeWord + ' test: ',
        h('strong', null, wp.bestFullTestScore === null ? 'Not tested yet' : pct(wp.bestFullTestScore))
      ]),
      sum.due.length
        ? h('p', { class: 'stat review-due' }, [
          h('span', { class: 'mark', 'aria-hidden': 'true' }, '● '),
          U.plural(sum.due.length, 'section') + ' due for review'
        ])
        : null,
      h('p', { class: 'next-up' }, ['Next up: ', h('strong', null, nxt.section.title), ' (' + nxt.reason + ')']),
      actions
    ]);
  }

  function renderHome() {
    var d = data();
    var grid = h('div', { class: 'work-grid' });
    C.getWorks().forEach(function (work) { grid.appendChild(workCard(work)); });
    show('Home', [
      h('h1', null, 'Hello, ' + d.student.displayName),
      h('p', { class: 'lead' }, 'Pick up where you left off, or choose a section to practice. A little each day works best.'),
      backupReminder(),
      grid
    ]);
  }

  /* ---------- work overview ---------- */

  function renderWork(workId) {
    var work = C.getWork(workId);
    if (!work) { renderNotFound('That work could not be found.'); return; }
    var sum = workSummary(work);
    var wp = sum.wp;
    var t = today();
    var whole = C.wholeName(work);
    var totalWords = T.buildExpected(work, 'full').tokens.length;
    var lines = C.segmentTotal(work);

    var wholeCard = h('section', { class: 'card whole-card', 'aria-labelledby': 'whole-title' }, [
      h('h2', { id: 'whole-title' }, capitalize(whole)),
      h('p', null, (work.type === 'poem' ? lines + ' lines, about ' : 'About ') + totalWords + ' words. Best test: ' +
        (wp.bestFullTestScore === null ? 'Not tested yet' : pct(wp.bestFullTestScore)) +
        (wp.lastFullTestedAt ? ' (last tested ' + U.formatDate(wp.lastFullTestedAt) + ')' : '') + '.'),
      totalWords > 400
        ? h('p', { class: 'hint' }, 'Typing ' + whole + ' takes a long time. Most practice works best one section at a time.')
        : null,
      h('div', { class: 'actions' }, [
        U.linkButton('Practice ' + whole, practiceHash(work, 'full')),
        U.linkButton('Test ' + whole, testHash(work, 'full'))
      ])
    ]);

    var list = h('ol', { class: 'section-list' });
    work.sections.forEach(function (sec, i) {
      var sp = wp.sections[sec.id];
      var st = SC.sectionStatus(sp);
      var range = C.sectionRange(work, sec.id);
      var rangeText = work.type === 'poem'
        ? 'Lines ' + range.first + '–' + range.last
        : 'Sentence ' + (i + 1) + ', ' + U.plural(sec.segments.length, 'phrase');
      var rv = reviewText(sp, t);
      list.appendChild(h('li', { class: 'section-row' }, [
        h('div', { class: 'section-info' }, [
          h('h3', { class: 'section-title' }, [h('span', { class: 'section-num' }, (i + 1) + '. '), sec.title]),
          h('p', { class: 'meta' }, rangeText)
        ]),
        h('div', { class: 'section-state' }, [
          U.badge(st, SC.STATUS_LABELS[st]),
          h('span', { class: 'best' }, sp && sp.bestPrimaryScore !== null ? 'Best: ' + pct(sp.bestPrimaryScore) : 'Not tested'),
          rv ? h('span', { class: 'review' + (rv.due ? ' review-due' : '') }, rv.text) : null
        ]),
        h('div', { class: 'section-actions' }, [
          U.linkButton('Practice', practiceHash(work, sec.id), { ariaLabel: 'Practice ' + sec.title }),
          U.linkButton('Test', testHash(work, sec.id), { ariaLabel: 'Test ' + sec.title })
        ])
      ]));
    });

    show(work.title, [
      crumbs([{ href: '#home', text: 'Home' }]),
      h('h1', null, work.title),
      h('p', { class: 'byline' }, work.author + ' · ' + work.edition),
      h('div', { class: 'overview-progress' }, [
        U.progressBar(sum.percent, 'Overall progress'),
        h('p', { class: 'stat' }, sum.mastered + ' of ' + sum.total + ' sections mastered' +
          (sum.due.length ? '; ' + U.plural(sum.due.length, 'section') + ' due for review' : '') + '.')
      ]),
      wholeCard,
      h('h2', null, 'Sections'),
      h('p', { class: 'hint' }, 'A section is mastered at a memory score of 95% or more on a typed test. ' +
        'Tested sections come back for review after a few days, then at longer gaps.'),
      list,
      h('p', { class: 'source' }, 'Text: ' + work.sourceName + '.')
    ]);
  }

  /* ---------- practice ---------- */

  function findItemIndex(items, sectionId, segIndex) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].section.id === sectionId && items[i].segIndex === segIndex) return i;
    }
    return 0;
  }

  function renderPractice(workId, scopeArg) {
    var work = C.getWork(workId);
    if (!work) { renderNotFound('That work could not be found.'); return; }
    var scope = scopeArg === 'full' ? 'full' : scopeArg;
    var section = scope === 'full' ? null : C.getSection(work, scope);
    if (scope !== 'full' && !section) {
      renderNotFound('That section could not be found. It may have been renamed.', work);
      return;
    }
    var d = data();
    var items = P.buildItems(work, scope);
    var index = 0;
    var modeId = 'read';
    var start = state.practiceStart;
    state.practiceStart = null;
    if (start && start.workId === work.id && start.scope === scope) {
      index = findItemIndex(items, start.sectionId, start.segIndex);
      modeId = start.modeId || 'read';
    } else if (section) {
      var sp = ST.sectionProgress(d, work, section);
      if (sp.viewedAllSegments) index = items.length - 1;
      else if (sp.furthestSegmentIndex > 0) index = Math.min(sp.furthestSegmentIndex, items.length - 1);
      if (sp.highestPracticeMode > 0) modeId = P.modeByNumber(sp.highestPracticeMode).id;
    }
    var roundKey = work.id + '/' + scope;
    var ps = {
      work: work,
      scope: scope,
      items: items,
      index: index,
      modeId: modeId,
      view: d.preferences.defaultPracticeView,
      round: state.rounds[roundKey] || 0,
      roundKey: roundKey,
      revealed: new Set(),
      showText: false,
      els: {}
    };
    state.practice = ps;
    var unit = work.unitName;

    ps.els.position = h('p', { class: 'position', id: 'position', 'aria-live': 'polite' });
    ps.els.passage = h('div', { class: 'passage', id: 'passage', lang: 'en' });
    ps.els.endNote = h('p', { class: 'end-note', hidden: true });

    ps.els.revealAll = U.button('Show all hidden words', revealAll);
    ps.els.hideAgain = U.button('Hide them again', hideAgain);
    ps.els.newPattern = U.button('New pattern', newPattern);
    ps.els.toggleText = U.button('Show the text', toggleShowText);
    ps.els.toggleText.setAttribute('aria-controls', 'passage');
    var tools = h('div', { class: 'passage-tools' }, [ps.els.revealAll, ps.els.hideAgain, ps.els.newPattern, ps.els.toggleText]);

    ps.els.prev = U.button('← Previous ' + unit, prev);
    ps.els.next = U.button('Next ' + unit + ' →', next, { kind: 'primary' });
    var restartBtn = U.button('Start the section over', restart);

    var recitedBtn = U.button('I recited this', recited);
    var typeBtn = U.button('Type from memory', function () {
      var item = ps.items[ps.index];
      go(testHash(work, item.section.id));
    });
    ps.els.status = h('p', { class: 'practice-status' });

    var modeFs = h('fieldset', { class: 'choice-group' }, h('legend', null, 'Practice mode'));
    P.MODES.forEach(function (m) {
      var id = 'mode-' + m.id;
      var input = h('input', { type: 'radio', name: 'practice-mode', id: id, value: m.id });
      input.checked = m.id === ps.modeId;
      input.addEventListener('change', function () { if (input.checked) setMode(m.id); });
      modeFs.appendChild(h('div', { class: 'choice' }, [input, h('label', { for: id }, m.number + '. ' + m.label)]));
    });
    ps.els.modeHelp = h('p', { class: 'mode-help' });

    var viewFs = h('fieldset', { class: 'choice-group' }, h('legend', null, 'What to show'));
    [['build-up', 'Build up from the start of the section'], ['current', 'Only the current ' + unit]].forEach(function (v) {
      var id = 'view-' + v[0];
      var input = h('input', { type: 'radio', name: 'practice-view', id: id, value: v[0] });
      input.checked = ps.view === v[0];
      input.addEventListener('change', function () { if (input.checked) setView(v[0]); });
      viewFs.appendChild(h('div', { class: 'choice' }, [input, h('label', { for: id }, v[1])]));
    });

    var title = scope === 'full' ? 'Practice ' + C.wholeName(work) : section.title;
    var sectionNote = scope === 'full'
      ? work.title + ' · ' + work.author
      : work.title + ' · Section ' + (C.sectionIndex(work, section.id) + 1) + ' of ' + work.sections.length;

    show(scope === 'full' ? 'Practice: ' + work.title : 'Practice: ' + section.title, [
      crumbs([{ href: '#home', text: 'Home' }, { href: workHash(work), text: work.title }]),
      h('h1', null, capitalize(title)),
      h('p', { class: 'byline' }, sectionNote),
      h('div', { class: 'practice-layout' }, [
        h('div', { class: 'practice-main' }, [
          ps.els.position,
          ps.els.passage,
          tools,
          ps.els.endNote,
          h('div', { class: 'actions nav-actions' }, [ps.els.prev, ps.els.next, restartBtn]),
          h('div', { class: 'actions' }, [
            recitedBtn,
            typeBtn,
            U.linkButton('Back to sections', workHash(work), { kind: 'quiet' })
          ]),
          ps.els.status
        ]),
        h('aside', { class: 'practice-side', 'aria-label': 'Practice settings' }, [
          modeFs,
          ps.els.modeHelp,
          viewFs,
          h('p', { class: 'hint' }, 'Keyboard: the Left and Right arrow keys move to the previous or next ' + unit +
            '. In No text mode, Escape hides the text again. Each ' + unit + ' you reach is saved, and so is the hardest mode you have used.')
        ])
      ])
    ]);
    updatePractice(true);
  }

  function setAriaDisabled(btn, disabled) {
    if (disabled) btn.setAttribute('aria-disabled', 'true');
    else btn.removeAttribute('aria-disabled');
  }

  function updatePractice(record) {
    var ps = state.practice;
    if (!ps) return;
    var work = ps.work;
    var item = ps.items[ps.index];
    var sec = item.section;
    var mode = P.getMode(ps.modeId);
    var unit = work.unitName;

    var pos = capitalize(unit) + ' ' + (item.segIndex + 1) + ' of ' + sec.segments.length;
    if (ps.scope === 'full') {
      pos += ', section ' + (item.sectionIndex + 1) + ' of ' + work.sections.length + ': ' + sec.title;
    } else if (work.type === 'poem') {
      pos += ' (line ' + (C.sectionRange(work, sec.id).first + item.segIndex) + ' of the poem)';
    }
    pos += '. Mode: ' + mode.label + '.';
    ps.els.position.textContent = pos;
    ps.els.modeHelp.textContent = mode.help.replace(/\{unit\}/g, unit);

    renderPassage();
    renderTools();

    setAriaDisabled(ps.els.prev, ps.index === 0);
    setAriaDisabled(ps.els.next, ps.index === ps.items.length - 1);

    var atSectionEnd = item.segIndex === sec.segments.length - 1;
    var atEnd = ps.index === ps.items.length - 1;
    if (atEnd) {
      ps.els.endNote.textContent = ps.scope === 'full'
        ? 'This is the end of ' + C.wholeName(work) + '. Well done reaching it.'
        : 'This is the last ' + unit + ' of the section. Try a harder mode, say it with no text, or type it from memory.';
      ps.els.endNote.hidden = false;
    } else if (atSectionEnd && ps.scope === 'full') {
      ps.els.endNote.textContent = 'This is the end of the section. Next goes on to the next section.';
      ps.els.endNote.hidden = false;
    } else {
      ps.els.endNote.hidden = true;
    }

    if (record) {
      ST.recordPracticeView(data(), work, sec, item.segIndex, mode.number, ST.nowIso());
      save();
    }
    updatePracticeStatus();
  }

  function updatePracticeStatus() {
    var ps = state.practice;
    if (!ps) return;
    var sec = ps.items[ps.index].section;
    var sp = ST.sectionProgress(data(), ps.work, sec);
    var st = SC.sectionStatus(sp);
    ps.els.status.textContent = (ps.scope === 'full' ? 'This section: ' : 'Section status: ') + SC.STATUS_LABELS[st] +
      '. Said aloud: ' + U.plural(sp.oralRecitationCount, 'time') + '.' +
      (sp.bestPrimaryScore !== null ? ' Best test: ' + pct(sp.bestPrimaryScore) + '.' : '');
  }

  function renderPassage() {
    var ps = state.practice;
    var work = ps.work;
    var mode = P.getMode(ps.modeId);
    var el = ps.els.passage;
    var unit = work.unitName;
    U.clear(el);
    el.className = 'passage passage-' + work.type + ' mode-' + mode.id;
    var range = P.visibleRange(ps.items, ps.index, ps.view);

    if (mode.id === 'none' && !ps.showText) {
      var count = range.end - range.start + 1;
      el.appendChild(h('div', { class: 'hidden-note' }, [
        h('p', { class: 'hidden-note-title' }, 'The text is hidden.'),
        h('p', null, 'Say ' + (count === 1 ? 'this ' + unit : 'these ' + count + ' ' + unit + 's') +
          ' aloud from memory. Then press “Show the text” to check yourself.')
      ]));
      return;
    }
    var renderMode = mode.id === 'none' ? 'read' : mode.id;
    var container = el;
    if (work.type !== 'poem') {
      container = h('p', { class: 'prose' });
      el.appendChild(container);
    }
    for (var k = range.start; k <= range.end; k++) {
      var it = ps.items[k];
      var current = k === ps.index;
      var segEl = h(work.type === 'poem' ? 'div' : 'span', { class: 'seg ' + (current ? 'seg-current' : 'seg-earlier') });
      if (current && range.end > range.start) {
        segEl.appendChild(h('span', { class: 'sr-only' }, 'Current ' + unit + ': '));
      }
      fillSegment(segEl, it, renderMode);
      if (work.type !== 'poem' && k > range.start && C.needsSpaceAfter(ps.items[k - 1].segment.text)) {
        container.appendChild(document.createTextNode(' '));
      }
      container.appendChild(segEl);
    }
  }

  function fillSegment(segEl, item, renderMode) {
    var ps = state.practice;
    var text = item.segment.text;
    if (renderMode === 'read' || renderMode === 'focus') {
      segEl.appendChild(document.createTextNode(text));
      return;
    }
    if (renderMode === 'first') {
      segEl.appendChild(document.createTextNode(P.firstLetters(text)));
      return;
    }
    var mode = P.getMode(renderMode);
    var parts = P.splitWords(text);
    var wordCount = 0;
    parts.forEach(function (p) { if (p.type === 'word') wordCount++; });
    var hidden = P.hiddenWordIndexes(wordCount, mode.fraction,
      P.hideSeed(ps.work.id, item.section.id, item.segment.id, mode.fraction, ps.round));
    parts.forEach(function (p) {
      if (p.type !== 'word' || !hidden.has(p.wordIndex)) {
        segEl.appendChild(document.createTextNode(p.text));
        return;
      }
      var key = item.segment.id + ':' + p.wordIndex;
      if (ps.revealed.has(key)) {
        segEl.appendChild(h('span', { class: 'revealed' }, p.text));
        return;
      }
      var btn = h('button', { type: 'button', class: 'blank', 'aria-label': 'Hidden word. Press to show it.' });
      btn.style.width = (Array.from(p.text).length + 0.6) + 'ch';
      btn.addEventListener('click', function () {
        if (ps.revealed.has(key)) return;
        ps.revealed.add(key);
        btn.textContent = p.text;
        btn.className = 'blank blank-shown';
        btn.setAttribute('aria-label', p.text);
        btn.style.width = '';
        renderTools();
      });
      segEl.appendChild(btn);
    });
  }

  function renderTools() {
    var ps = state.practice;
    var mode = P.getMode(ps.modeId);
    var hiding = !!mode.fraction;
    ps.els.revealAll.hidden = !hiding;
    ps.els.hideAgain.hidden = !hiding;
    ps.els.newPattern.hidden = !hiding;
    setAriaDisabled(ps.els.hideAgain, ps.revealed.size === 0);
    ps.els.toggleText.hidden = mode.id !== 'none';
    ps.els.toggleText.textContent = ps.showText ? 'Hide the text' : 'Show the text';
    ps.els.toggleText.setAttribute('aria-expanded', ps.showText ? 'true' : 'false');
  }

  function moveTo(i) {
    var ps = state.practice;
    if (!ps || i < 0 || i >= ps.items.length) return;
    ps.index = i;
    ps.showText = false;
    updatePractice(true);
  }

  function prev() {
    if (state.practice) moveTo(state.practice.index - 1);
  }

  function next() {
    if (state.practice) moveTo(state.practice.index + 1);
  }

  function restart() {
    var ps = state.practice;
    if (!ps) return;
    moveTo(ps.index - ps.items[ps.index].segIndex);
    U.announce('Back to the start of the section.');
  }

  function setMode(id) {
    var ps = state.practice;
    ps.modeId = id;
    ps.revealed = new Set();
    ps.showText = false;
    updatePractice(true);
  }

  function setView(v) {
    var ps = state.practice;
    ps.view = v;
    data().preferences.defaultPracticeView = v;
    save();
    updatePractice(false);
  }

  function revealAll() {
    var ps = state.practice;
    var buttons = ps.els.passage.querySelectorAll('button.blank:not(.blank-shown)');
    Array.prototype.forEach.call(buttons, function (b) { b.click(); });
    U.announce('All hidden words are shown.');
  }

  function hideAgain() {
    var ps = state.practice;
    if (!ps.revealed.size) return;
    ps.revealed = new Set();
    renderPassage();
    renderTools();
    U.announce('The words are hidden again.');
  }

  function newPattern() {
    var ps = state.practice;
    ps.round += 1;
    state.rounds[ps.roundKey] = ps.round;
    ps.revealed = new Set();
    renderPassage();
    renderTools();
    U.announce('A new set of words is hidden.');
  }

  function toggleShowText() {
    var ps = state.practice;
    ps.showText = !ps.showText;
    renderPassage();
    renderTools();
  }

  function recited() {
    var ps = state.practice;
    var sec = ps.items[ps.index].section;
    var count = ST.recordOralRecitation(data(), ps.work, sec, ST.nowIso());
    save();
    updatePracticeStatus();
    U.announce('Marked as recited. You have said this section aloud ' + U.plural(count, 'time') + '.');
  }

  /* ---------- test ---------- */

  function renderTest(workId, scopeArg) {
    var work = C.getWork(workId);
    if (!work) { renderNotFound('That work could not be found.'); return; }
    var scope = scopeArg === 'full' ? 'full' : scopeArg;
    var section = scope === 'full' ? null : C.getSection(work, scope);
    if (scope !== 'full' && !section) {
      renderNotFound('That section could not be found. It may have been renamed.', work);
      return;
    }
    var key = work.id + '/' + scope;
    if (!state.testStartedAt[key]) state.testStartedAt[key] = ST.nowIso();
    var expected = T.buildExpected(work, scope);
    var unitCount = scope === 'full' ? C.segmentTotal(work) : section.segments.length;
    var whole = C.wholeName(work);

    var textarea = h('textarea', {
      id: 'answer', name: 'answer', rows: scope === 'full' ? '22' : '14',
      spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off', autocomplete: 'off',
      'aria-describedby': 'test-instructions word-count'
    });
    textarea.value = state.drafts[key] || '';
    var countEl = h('p', { id: 'word-count', class: 'word-count' });
    var errorEl = h('p', { class: 'field-error', id: 'test-error', role: 'alert', hidden: true });
    function updateCount() {
      countEl.textContent = 'Words typed: ' + TU.countWords(textarea.value);
    }
    textarea.addEventListener('input', function () {
      state.drafts[key] = textarea.value;
      updateCount();
      if (!errorEl.hidden) errorEl.hidden = true;
    });

    var instructions = h('div', { id: 'test-instructions', class: 'instructions' }, [
      h('p', null, 'The text is hidden during this test. There is no time limit.'),
      h('p', null, work.type === 'poem'
        ? 'Type each line on a line of its own. Capital letters and punctuation do not change your memory score. They do count toward your exactness score, and so do line breaks.'
        : 'Line breaks do not matter. Capital letters and punctuation do not change your memory score, but they do count toward your exactness score.'),
      h('p', null, 'This passage has about ' + expected.tokens.length + ' words' +
        (work.type === 'poem' ? ' in ' + U.plural(unitCount, 'line') : '') + '.' +
        (scope === 'full' && expected.tokens.length > 400 ? ' This is a long test; take breaks if you need them.' : ''))
    ]);

    var submitBtn = h('button', { type: 'button', class: 'btn btn-primary' }, 'Submit answer');
    submitBtn.addEventListener('click', function () { submitTest(work, scope, textarea, errorEl); });
    var cancelBtn = h('button', { type: 'button', class: 'btn' }, 'Cancel');
    cancelBtn.addEventListener('click', function () {
      if (!textarea.value.trim()) {
        delete state.drafts[key];
        delete state.testStartedAt[key];
        go(workHash(work));
        return;
      }
      U.confirmDialog({
        title: 'Leave this test?',
        message: 'What you have typed will be lost.',
        confirmLabel: 'Leave the test',
        cancelLabel: 'Keep typing',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        delete state.drafts[key];
        delete state.testStartedAt[key];
        go(workHash(work));
      });
    });

    var title = scope === 'full' ? 'Test: ' + whole : 'Test: ' + section.title;
    show(title, [
      crumbs([{ href: '#home', text: 'Home' }, { href: workHash(work), text: work.title }]),
      h('h1', null, scope === 'full' ? 'Test: ' + capitalize(whole) : 'Test: ' + section.title),
      h('p', { class: 'byline' }, work.title + ' · ' + work.author +
        (section ? ' · Section ' + (C.sectionIndex(work, section.id) + 1) + ' of ' + work.sections.length : '')),
      instructions,
      h('div', { class: 'answer-field' }, [
        h('label', { for: 'answer', class: 'field-label' }, 'Your answer'),
        textarea,
        countEl,
        errorEl
      ]),
      h('div', { class: 'actions' }, [submitBtn, cancelBtn])
    ]);
    updateCount();
  }

  function submitTest(work, scope, textarea, errorEl) {
    var result = T.runTest(work, scope, textarea.value);
    if (!result.ok) {
      if (result.reason === 'empty') {
        errorEl.textContent = 'The answer box is empty. Type the passage from memory, then submit.';
      } else if (result.reason === 'too-long') {
        errorEl.textContent = 'Your answer has ' + result.submittedCount + ' words, far more than the ' +
          result.expectedCount + ' words in the passage. Please take out the extra text and submit again.';
      } else {
        errorEl.textContent = 'This test could not be scored. Please go back and try again.';
      }
      errorEl.hidden = false;
      textarea.focus();
      return;
    }
    var key = work.id + '/' + scope;
    var completedAt = ST.nowIso();
    var startedAt = state.testStartedAt[key] || completedAt;
    var d = data();
    var t = today();
    var info;
    if (result.scope === 'section') {
      info = ST.recordSectionTest(d, work, C.getSection(work, scope), result.primary.score, result.exact.score, completedAt, t);
    } else {
      info = ST.recordFullTest(d, work, result.primary.score, result.exact.score,
        result.perSection.map(function (p) { return { sectionId: p.sectionId, score: p.score, matches: p.matches }; }),
        completedAt, t);
    }
    ST.addAttempt(d, T.buildAttempt(result, ST.newAttemptId(), startedAt, completedAt));
    var saved = save();
    state.lastResult = { result: result, info: info, workId: work.id, saved: saved.ok };
    delete state.drafts[key];
    delete state.testStartedAt[key];
    go('#results', true);
    U.announce('Test complete. Memory score ' + SC.displayPercent(result.primary.score) + ' percent.');
  }

  /* ---------- results ---------- */

  function comparisonLegend() {
    return h('ul', { class: 'legend' }, [
      h('li', null, [h('span', { class: 'cmp-sample' }, 'word'), ' Matched: in the right place.']),
      h('li', null, [h('ins', { class: 'cmp-missing' }, '[word]'), ' Missing: in the text, but not in your answer.']),
      h('li', null, [h('del', { class: 'cmp-extra' }, 'word'), ' Extra: in your answer, but not in the text.']),
      h('li', null, [
        h('span', { class: 'cmp-sub' }, [h('del', { class: 'cmp-typed' }, 'typed'), ' → ', h('ins', { class: 'cmp-expected' }, 'text')]),
        ' Changed: you typed a different word.'
      ])
    ]);
  }

  function renderComparison(work, result) {
    var exp = result.expected.tokens;
    var sub = result.primary.subTokens;
    var box = h('div', { class: 'comparison ' + (work.type === 'poem' ? 'comparison-poem' : 'comparison-speech'), lang: 'en' });
    var line = h('div', { class: 'cmp-line' });
    box.appendChild(line);
    var lastSeg = null;
    var lastSection = null;
    function add(node) {
      if (line.childNodes.length) line.appendChild(document.createTextNode(' '));
      line.appendChild(node);
    }
    result.primary.ops.forEach(function (op) {
      if (op.e >= 0) {
        var tok = exp[op.e];
        var segKey = tok.sectionIndex + ':' + tok.segIndex;
        if (lastSeg !== null && segKey !== lastSeg && (work.type === 'poem' || tok.sectionIndex !== lastSection)) {
          line = h('div', { class: 'cmp-line' + (tok.sectionIndex !== lastSection ? ' cmp-new-section' : '') });
          box.appendChild(line);
        }
        lastSeg = segKey;
        lastSection = tok.sectionIndex;
      }
      if (op.type === 'match') {
        add(document.createTextNode(exp[op.e].display));
      } else if (op.type === 'del') {
        add(h('ins', { class: 'cmp-missing' }, [h('span', { class: 'sr-only' }, 'missing word: '), '[' + exp[op.e].display + ']']));
      } else if (op.type === 'ins') {
        add(h('del', { class: 'cmp-extra' }, [h('span', { class: 'sr-only' }, 'extra word: '), sub[op.s[0]].display]));
      } else {
        add(h('span', { class: 'cmp-sub' }, [
          h('del', { class: 'cmp-typed' }, [h('span', { class: 'sr-only' }, 'you typed: '), sub[op.s[0]].display]),
          h('span', { 'aria-hidden': 'true' }, ' → '),
          h('ins', { class: 'cmp-expected' }, [h('span', { class: 'sr-only' }, ', the text says: '), exp[op.e].display])
        ]));
      }
    });
    return box;
  }

  function renderResults() {
    var lr = state.lastResult;
    if (!lr) {
      show('Results', [
        h('h1', null, 'No recent result'),
        h('p', null, 'Results appear right after a test. Your best scores are kept on each work’s page.'),
        h('div', { class: 'actions' }, U.linkButton('Go to Home', '#home', { kind: 'primary' }))
      ]);
      return;
    }
    var work = C.getWork(lr.workId);
    var r = lr.result;
    var section = r.scope === 'section' ? C.getSection(work, r.sectionId) : null;
    var whole = C.wholeName(work);
    var counts = r.primary.counts;
    var hasMisses = counts.deletions + counts.substitutions + counts.insertions > 0;
    var d = data();
    var t = today();

    var statusNodes = [];
    if (section) {
      var sp = ST.sectionProgress(d, work, section);
      var st = SC.sectionStatus(sp);
      statusNodes.push(h('p', { class: 'stat' }, [
        'Section status: ', U.badge(st, SC.STATUS_LABELS[st]),
        ' Best memory score: ' + pct(sp.bestPrimaryScore) + '.',
        lr.info.newBest && lr.info.previousBest !== null ? ' That is a new best.' : ''
      ]));
      if (sp.reviewDueOn) {
        statusNodes.push(h('p', { class: 'stat' }, sp.reviewDueOn <= t
          ? 'Review this section again today.'
          : 'Next review: ' + U.formatDay(sp.reviewDueOn) + '.'));
      }
    } else {
      var wp = ST.workProgress(d, work);
      statusNodes.push(h('p', { class: 'stat' }, 'Best test of ' + whole + ': ' + pct(wp.bestFullTestScore) + '.' +
        (lr.info.newBest && lr.info.previousBest !== null ? ' That is a new best.' : '')));
      if (lr.info.raisedSections && lr.info.raisedSections.length) {
        statusNodes.push(h('p', { class: 'stat' }, 'This test raised the best score of ' +
          U.plural(lr.info.raisedSections.length, 'section') + '.'));
      }
    }

    var table = h('table', { class: 'counts' }, [
      h('caption', null, 'Word counts'),
      h('tbody', null, [
        ['Words in the passage', r.primary.expectedCount],
        ['Words you typed', r.primary.submittedCount],
        ['Words in the right place', counts.matches],
        ['Missing words', counts.deletions],
        ['Extra words', counts.insertions],
        ['Changed words', counts.substitutions]
      ].map(function (row) {
        return h('tr', null, [h('th', { scope: 'row' }, row[0]), h('td', null, String(row[1]))]);
      }))
    ]);

    var actions = h('div', { class: 'actions' });
    if (hasMisses && r.firstMiss) {
      actions.appendChild(U.button('Practice missed material', function () {
        var miss = r.firstMiss;
        state.practiceStart = { workId: work.id, scope: miss.sectionId, sectionId: miss.sectionId, segIndex: miss.segIndex, modeId: 'read' };
        go(practiceHash(work, miss.sectionId));
      }, { kind: 'primary' }));
    }
    // Replace the results entry so that Back after another try does not
    // land on an older results page.
    actions.appendChild(U.button('Try again', function () {
      go(testHash(work, section ? section.id : 'full'), true);
    }, { kind: hasMisses ? null : 'primary' }));
    actions.appendChild(U.linkButton('Return to ' + work.title, workHash(work)));

    var nodes = [
      crumbs([{ href: '#home', text: 'Home' }, { href: workHash(work), text: work.title }]),
      h('h1', null, 'Results: ' + (section ? section.title : capitalize(whole))),
      h('p', { class: 'byline' }, work.title + ' · ' + work.author),
      lr.saved ? null : h('p', { class: 'note note-warn' }, 'This result could not be saved in the browser, so it will not appear in your progress.'),
      h('div', { class: 'score-row' }, [
        h('div', { class: 'score-box score-main' }, [
          h('p', { class: 'score-label' }, 'Memory score'),
          h('p', { class: 'score-value' }, pct(r.primary.score)),
          h('p', { class: 'score-note' }, 'Words recalled in the right order. Capitals and punctuation do not count.')
        ]),
        h('div', { class: 'score-box' }, [
          h('p', { class: 'score-label' }, 'Exactness score'),
          h('p', { class: 'score-value' }, pct(r.exact.score)),
          h('p', { class: 'score-note' }, work.type === 'poem'
            ? 'Capitals, punctuation, and line breaks count too.'
            : 'Capitals and punctuation count too.')
        ])
      ]),
      h('p', { class: 'feedback' }, T.feedbackMessage(r.primary.score)),
      statusNodes,
      table,
      actions
    ];

    if (!section) {
      var rows = r.perSection.map(function (ps) {
        var cell = ps.matches === 0 ? 'Not typed' : pct(ps.score);
        var sec = C.getSection(work, ps.sectionId);
        return h('tr', null, [
          h('th', { scope: 'row' }, ps.title),
          h('td', null, cell),
          h('td', null, ps.score < SC.MASTERY_LEVELS.MASTERED_MIN
            ? U.linkButton('Practice', practiceHash(work, sec.id), { ariaLabel: 'Practice ' + sec.title, kind: 'small' })
            : 'Mastery mark met')
        ]);
      });
      nodes.push(h('h2', null, 'How each section went'));
      nodes.push(h('table', { class: 'section-results' }, [
        h('thead', null, h('tr', null, [h('th', { scope: 'col' }, 'Section'), h('th', { scope: 'col' }, 'Memory score'), h('th', { scope: 'col' }, 'Next step')])),
        h('tbody', null, rows)
      ]));
      nodes.push(h('h2', null, 'Word by word'));
      nodes.push(h('details', { class: 'comparison-details' }, [
        h('summary', null, 'Show your answer compared with the text'),
        comparisonLegend(),
        renderComparison(work, r)
      ]));
    } else {
      nodes.push(h('h2', null, 'Your answer compared with the text'));
      nodes.push(comparisonLegend());
      nodes.push(renderComparison(work, r));
    }
    show('Results', nodes);
  }

  /* ---------- settings ---------- */

  function downloadText(text, filename, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Keep the address alive long enough for the browser to start the download.
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  function exportProgress() {
    var d = data();
    try {
      var now = ST.nowIso();
      var wrapper = ST.buildExport(d, now);
      var filename = ST.exportFilename(d.student ? d.student.displayName : '', new Date());
      downloadText(JSON.stringify(wrapper, null, 2), filename, 'application/json');
      d.meta.lastExportedAt = now;
      save();
      state.settingsMessage = {
        area: 'backup', kind: 'ok',
        text: 'Backup file created: ' + filename + '. Look for it in your Downloads folder. ' +
          'If Safari opened the file in a tab instead of saving it, choose File, then Save As, to save it.'
      };
      U.announce('Backup file created.');
    } catch (e) {
      console.error('Memorize: export failed.', e);
      state.settingsMessage = { area: 'backup', kind: 'error', text: 'The backup file could not be created. Please try again.' };
    }
    renderSettings('backup-heading');
  }

  var IMPORT_ERRORS = {
    'too-large': 'This file is larger than 2 MB, so it cannot be a backup from this app.',
    'not-json': 'This file is not a backup from this app. It could not be read as a progress file.',
    'wrong-format': 'This file is not a backup from this app.',
    'unsupported-version': 'This backup was made by a newer version of the app, and this version cannot read it.',
    'invalid-data': 'This backup file is damaged or incomplete, so it was not used.',
    'read-failed': 'The file could not be read. Please try again.'
  };

  function onImportFile(input) {
    var file = input.files && input.files[0];
    if (!file) return;
    state.pendingImport = null;
    if (file.size > ST.MAX_IMPORT_BYTES) {
      state.settingsMessage = { area: 'restore', kind: 'error', text: IMPORT_ERRORS['too-large'] };
      renderSettings();
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var res = ST.parseImportText(String(reader.result));
      if (!res.ok) {
        state.settingsMessage = { area: 'restore', kind: 'error', text: IMPORT_ERRORS[res.reason] || IMPORT_ERRORS['invalid-data'] };
      } else {
        state.pendingImport = res;
        state.settingsMessage = null;
      }
      renderSettings('restore-heading');
    };
    reader.onerror = function () {
      state.settingsMessage = { area: 'restore', kind: 'error', text: IMPORT_ERRORS['read-failed'] };
      renderSettings('restore-heading');
    };
    try {
      reader.readAsText(file, 'utf-8');
    } catch (e) {
      console.error('Memorize: reading the file failed.', e);
      state.settingsMessage = { area: 'restore', kind: 'error', text: IMPORT_ERRORS['read-failed'] };
      renderSettings('restore-heading');
    }
  }

  function applyImport() {
    var pending = state.pendingImport;
    if (!pending) return;
    U.confirmDialog({
      title: 'Replace your progress?',
      message: 'This replaces all progress in this browser with the backup. Your current progress will be gone. This cannot be undone.',
      confirmLabel: 'Replace my progress',
      cancelLabel: 'Keep my progress',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      var r = state.store.replaceData(pending.data);
      if (!r.ok) {
        console.error('Memorize: saving the import failed.', r.error);
        state.settingsMessage = { area: 'restore', kind: 'error', text: 'The backup could not be saved. Your current progress has not changed.' };
      } else {
        state.pendingImport = null;
        state.lastResult = null;
        state.saveFailed = false;
        state.settingsMessage = { area: 'restore', kind: 'ok', text: 'Backup restored.' };
        U.announce('Backup restored.');
        if (!data().student) { go('#setup', true); return; }
      }
      renderSettings('restore-heading');
    });
  }

  function messageFor(area) {
    var m = state.settingsMessage;
    if (!m || m.area !== area) return null;
    return h('p', { class: 'note ' + (m.kind === 'ok' ? 'note-ok' : 'note-warn'), role: m.kind === 'ok' ? 'status' : 'alert' }, m.text);
  }

  function renderSettings(focusId) {
    var d = data();
    var nameInput = h('input', { type: 'text', id: 'settings-name', maxlength: String(ST.MAX_NAME_LENGTH), autocomplete: 'off', spellcheck: 'false' });
    nameInput.value = d.student.displayName;
    var nameForm = h('form', { class: 'inline-form', novalidate: true }, [
      h('label', { for: 'settings-name', class: 'field-label' }, 'Name shown in the app'),
      h('div', { class: 'inline-row' }, [nameInput, h('button', { type: 'submit', class: 'btn' }, 'Save name')])
    ]);
    nameForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var res = ST.setDisplayName(data(), nameInput.value, ST.nowIso());
      if (!res.ok) {
        state.settingsMessage = { area: 'name', kind: 'error', text: res.reason === 'empty' ? 'Please type a name.' : 'Please use 30 letters or fewer.' };
      } else {
        save();
        state.settingsMessage = { area: 'name', kind: 'ok', text: 'Name saved.' };
        U.announce('Name saved.');
      }
      renderSettings('name-heading');
    });

    var lastExport = d.meta.lastExportedAt;
    var fileInput = h('input', { type: 'file', id: 'import-file', accept: '.json,application/json' });
    fileInput.addEventListener('change', function () { onImportFile(fileInput); });

    var preview = null;
    if (state.pendingImport) {
      var pv = state.pendingImport.preview;
      preview = h('div', { class: 'card preview', 'aria-labelledby': 'preview-title' }, [
        h('h3', { id: 'preview-title' }, 'Backup found'),
        h('dl', { class: 'facts' }, [
          h('dt', null, 'Name'), h('dd', null, pv.alias || '(no name)'),
          h('dt', null, 'Saved on'), h('dd', null, U.formatDate(pv.exportedAt) || pv.exportedAt),
          h('dt', null, 'Test records'), h('dd', null, String(pv.attemptCount))
        ]),
        h('div', { class: 'actions' }, [
          U.button('Replace my progress with this backup', applyImport, { kind: 'danger' }),
          U.button('Cancel', function () { state.pendingImport = null; renderSettings('restore-heading'); })
        ])
      ]);
    }

    var workSelect = h('select', { id: 'reset-work' });
    C.getWorks().forEach(function (w) { workSelect.appendChild(h('option', { value: w.id }, w.title)); });

    var storageText = state.store.mode === 'persistent'
      ? 'Saved in this browser under the name ' + ST.STORAGE_KEY + '.'
      : 'Not saving. Progress lasts only until this page is closed.';

    show('Settings', [
      crumbs([{ href: '#home', text: 'Home' }]),
      h('h1', null, 'Settings'),

      h('section', { class: 'card settings-card', 'aria-labelledby': 'name-heading' }, [
        h('h2', { id: 'name-heading', tabindex: '-1' }, 'Your name'),
        nameForm,
        messageFor('name')
      ]),

      h('section', { class: 'card settings-card', 'aria-labelledby': 'backup-heading' }, [
        h('h2', { id: 'backup-heading', tabindex: '-1' }, 'Back up your progress'),
        h('p', null, 'A backup is a small file with your name, scores, and practice records. Save one every week or so, ' +
          'because browsers sometimes clear saved website data. Keep backup files out of the project’s code folder.'),
        h('p', { class: 'stat' }, 'Last backup: ' + (lastExport ? U.formatDate(lastExport) : 'never') + '.'),
        h('div', { class: 'actions' }, U.button('Save a backup file', exportProgress, { kind: 'primary' })),
        messageFor('backup')
      ]),

      h('section', { class: 'card settings-card', 'aria-labelledby': 'restore-heading' }, [
        h('h2', { id: 'restore-heading', tabindex: '-1' }, 'Restore from a backup'),
        h('p', null, 'Choose a backup file saved by this app. You will see what is in it before anything changes.'),
        h('label', { for: 'import-file', class: 'field-label' }, 'Backup file'),
        fileInput,
        preview,
        messageFor('restore')
      ]),

      h('section', { class: 'card settings-card', 'aria-labelledby': 'reset-heading' }, [
        h('h2', { id: 'reset-heading', tabindex: '-1' }, 'Start over'),
        h('p', null, 'Resetting removes scores and practice records. Save a backup first if you might want them back.'),
        h('label', { for: 'reset-work', class: 'field-label' }, 'Work to reset'),
        h('div', { class: 'inline-row' }, [
          workSelect,
          U.button('Reset this work', function () {
            var w = C.getWork(workSelect.value);
            if (!w) return;
            U.confirmDialog({
              title: 'Reset ' + w.title + '?',
              message: 'This removes all scores and practice records for ' + w.title + '. This cannot be undone.',
              confirmLabel: 'Reset ' + w.title,
              cancelLabel: 'Keep it',
              danger: true
            }).then(function (ok) {
              if (!ok) return;
              ST.resetWork(data(), w.id);
              var r = save();
              state.lastResult = null;
              state.settingsMessage = { area: 'reset', kind: r.ok ? 'ok' : 'error', text: r.ok ? w.title + ' has been reset.' : 'The reset could not be saved.' };
              renderSettings('reset-heading');
            });
          }, { kind: 'danger' })
        ]),
        h('div', { class: 'actions' }, U.button('Reset all progress', function () {
          U.confirmDialog({
            title: 'Reset all progress?',
            message: 'This removes every score and practice record for every work. Your name stays. This cannot be undone.',
            confirmLabel: 'Reset everything',
            cancelLabel: 'Keep my progress',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            ST.resetAllProgress(data());
            var r = save();
            state.lastResult = null;
            state.settingsMessage = { area: 'reset', kind: r.ok ? 'ok' : 'error', text: r.ok ? 'All progress has been reset.' : 'The reset could not be saved.' };
            renderSettings('reset-heading');
          });
        }, { kind: 'danger' })),
        messageFor('reset')
      ]),

      h('section', { class: 'card settings-card', 'aria-labelledby': 'about-heading' }, [
        h('h2', { id: 'about-heading' }, 'About this app'),
        h('dl', { class: 'facts' }, [
          h('dt', null, 'App version'), h('dd', null, ST.APP_VERSION),
          h('dt', null, 'Data format'), h('dd', null, String(ST.SCHEMA_VERSION)),
          h('dt', null, 'Storage'), h('dd', null, storageText),
          h('dt', null, 'Texts'), h('dd', null, C.getWorks().map(function (w) {
            return w.title + ' (' + w.edition + ', text version ' + w.contentVersion + ')';
          }).join('; ')),
          h('dt', null, 'Privacy'), h('dd', null, 'Nothing is sent over the internet. Your name and progress stay in this browser.'),
          h('dt', null, 'Keyboard'), h('dd', null, 'In practice, the Left and Right arrow keys move between lines. Escape hides shown text in No text mode, closes a confirmation box, or cancels a restore preview.')
        ])
      ])
    ]);

    if (focusId) {
      var target = document.getElementById(focusId);
      if (target) target.focus();
    }
  }

  /* ---------- problems ---------- */

  function renderNotFound(message, work) {
    show('Not found', [
      h('h1', null, 'Page not found'),
      h('p', null, message || 'That page is not part of this app.'),
      h('div', { class: 'actions' }, [
        work ? U.linkButton('Back to ' + work.title, workHash(work), { kind: 'primary' }) : null,
        U.linkButton('Go to Home', '#home', { kind: work ? null : 'primary' })
      ])
    ]);
  }

  function renderCorrupt() {
    show('Saved progress problem', [
      h('h1', null, 'Your saved progress could not be read'),
      h('p', null, 'The progress saved in this browser is damaged, or it is in a form this version of the app does not understand. Nothing has been deleted.'),
      h('p', null, 'You can save a copy of the stored data for a grown-up to look at, use the app for now without saving, or start over. ' +
        'If you have a backup file, start over and then restore it from Settings.'),
      h('div', { class: 'actions' }, [
        U.button('Download the stored data', function () {
          try {
            downloadText(state.store.raw || '', 'memorization-stored-data-' + today() + '.txt', 'text/plain');
            U.announce('The stored data was downloaded.');
          } catch (e) {
            console.error('Memorize: download failed.', e);
          }
        }),
        U.button('Use without saving for now', function () {
          state.store.useMemoryOnly();
          renderBanners();
          go('#setup', true);
        }),
        U.button('Start over', function () {
          U.confirmDialog({
            title: 'Start over?',
            message: 'This replaces the damaged saved data with a fresh start. Download the stored data first if you might need it.',
            confirmLabel: 'Start over',
            cancelLabel: 'Go back',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            var r = state.store.startOver();
            if (!r.ok) {
              console.error('Memorize: start over failed.', r.error);
              state.saveFailed = true;
              renderBanners();
              return;
            }
            go('#setup', true);
          });
        }, { kind: 'danger' })
      ])
    ]);
  }

  function renderProblem() {
    U.clear(mainEl);
    mainEl.appendChild(h('h1', { tabindex: '-1' }, 'Something went wrong'));
    mainEl.appendChild(h('p', null, 'This page could not be shown. Your saved progress is safe.'));
    mainEl.appendChild(h('div', { class: 'actions' }, U.linkButton('Go to Home', '#home', { kind: 'primary' })));
    mainEl.querySelector('h1').focus();
  }

  /* ---------- routing ---------- */

  function render() {
    if (!state.store || !state.store.data) {
      renderCorrupt();
      renderBanners();
      return;
    }
    var r = parseHash();
    var d = data();
    if (!d.student) {
      if (r.name !== 'setup') { go('#setup', true); return; }
    } else if (r.name === 'setup' || r.name === '') {
      go('#home', true);
      return;
    }
    state.route = r;
    if (r.name !== 'practice') state.practice = null;
    if (r.name !== 'settings') {
      state.pendingImport = null;
      state.settingsMessage = null;
    }
    try {
      switch (r.name) {
        case 'setup': renderSetup(); break;
        case 'home': renderHome(); break;
        case 'work': renderWork(r.args[0]); break;
        case 'practice': renderPractice(r.args[0], r.args[1]); break;
        case 'test': renderTest(r.args[0], r.args[1]); break;
        case 'results': renderResults(); break;
        case 'settings': renderSettings(); break;
        default: renderNotFound();
      }
    } catch (e) {
      console.error('Memorize: a screen failed to draw.', e);
      renderProblem();
    }
    renderBanners();
  }

  function onKeyDown(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var dlg = document.getElementById('confirm-dialog');
    if (dlg && dlg.open) return;
    var target = e.target;
    var tag = target && target.tagName;
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable);
    var route = state.route ? state.route.name : '';
    if (route === 'practice' && state.practice && !e.shiftKey) {
      if (!typing && e.key === 'ArrowLeft') { e.preventDefault(); prev(); return; }
      if (!typing && e.key === 'ArrowRight') { e.preventDefault(); next(); return; }
      if (e.key === 'Escape' && state.practice.showText) {
        e.preventDefault();
        toggleShowText();
        state.practice.els.toggleText.focus();
        return;
      }
    }
    if (route === 'settings' && e.key === 'Escape' && state.pendingImport) {
      e.preventDefault();
      state.pendingImport = null;
      renderSettings('restore-heading');
    }
  }

  function onBeforeUnload(e) {
    if (!state.route || state.route.name !== 'test') return;
    var key = state.route.args.join('/');
    var draft = state.drafts[key];
    if (draft && draft.trim()) {
      e.preventDefault();
      e.returnValue = '';
    }
  }

  function renderFatal() {
    var main = document.getElementById('main');
    if (!main) return;
    while (main.firstChild) main.removeChild(main.firstChild);
    var h1 = document.createElement('h1');
    h1.textContent = 'The app could not start';
    h1.setAttribute('tabindex', '-1');
    var p = document.createElement('p');
    p.textContent = 'The texts or program files for this app did not load. Please reload the page. ' +
      'If the problem continues, the site files may be incomplete. Your saved progress has not been changed.';
    main.appendChild(h1);
    main.appendChild(p);
    h1.focus();
  }

  function init() {
    mainEl = document.getElementById('main');
    bannersEl = document.getElementById('banners');
    if (!C || !TU || !SC || !ST || !P || !T || !U || !C.getWorks || !C.getWorks().length) {
      console.error('Memorize: a program file or the content failed to load.');
      renderFatal();
      return;
    }
    try {
      state.store = ST.createStore();
      var loaded = state.store.load();
      if (loaded.status === 'corrupt') {
        console.error('Memorize: saved progress could not be read (' + loaded.reason + ').');
      }
    } catch (e) {
      console.error('Memorize: start-up failed.', e);
      renderFatal();
      return;
    }
    window.addEventListener('hashchange', render);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('error', function (ev) {
      console.error('Memorize: unexpected error.', ev.error || ev.message);
      state.hadError = true;
      renderBanners();
    });
    window.addEventListener('unhandledrejection', function (ev) {
      console.error('Memorize: unexpected error.', ev.reason);
      state.hadError = true;
      renderBanners();
    });
    var skip = document.getElementById('skip-link');
    if (skip) {
      skip.addEventListener('click', function (e) {
        e.preventDefault();
        var heading = mainEl.querySelector('h1');
        if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus(); } else { mainEl.focus(); }
      });
    }
    render();
  }

  MA.app = { state: state, render: render };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.MemorizeApp = window.MemorizeApp || {});
