/*
 * ui.js - small helpers for building the page. All text is inserted with text
 * nodes (textContent), never as HTML, so names and typed answers cannot
 * inject markup.
 */
(function (MA) {
  'use strict';

  function appendChildren(el, children) {
    if (children === null || children === undefined || children === false) return;
    if (!Array.isArray(children)) children = [children];
    children.forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) {
        appendChildren(el, c);
      } else if (typeof c === 'string' || typeof c === 'number') {
        el.appendChild(document.createTextNode(String(c)));
      } else {
        el.appendChild(c);
      }
    });
  }

  /*
   * h('button', {class: 'btn', type: 'button', onclick: fn}, ['Label'])
   * Attribute values are set with setAttribute; text goes in as text nodes.
   */
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') {
          el.className = v;
        } else if (k === 'text') {
          el.textContent = v;
        } else if (k.indexOf('on') === 0 && typeof v === 'function') {
          el.addEventListener(k.slice(2), v);
        } else if (v === true) {
          el.setAttribute(k, '');
        } else {
          el.setAttribute(k, String(v));
        }
      });
    }
    appendChildren(el, children);
    return el;
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  var announceTimer = null;

  // Short message for screen readers through the polite live region.
  function announce(message) {
    var live = document.getElementById('live');
    if (!live) return;
    live.textContent = '';
    if (announceTimer) clearTimeout(announceTimer);
    announceTimer = setTimeout(function () { live.textContent = message; }, 80);
  }

  function button(label, onClick, options) {
    options = options || {};
    return h('button', {
      type: 'button',
      class: 'btn' + (options.kind ? ' btn-' + options.kind : ''),
      'aria-label': options.ariaLabel || null,
      disabled: options.disabled || null,
      id: options.id || null,
      onclick: onClick
    }, label);
  }

  function linkButton(label, href, options) {
    options = options || {};
    return h('a', {
      class: 'btn' + (options.kind ? ' btn-' + options.kind : ''),
      href: href,
      'aria-label': options.ariaLabel || null
    }, label);
  }

  function progressBar(percent, label) {
    var p = Math.max(0, Math.min(100, Math.floor(percent)));
    var fill = h('div', { class: 'progress-fill' });
    fill.style.width = p + '%';
    return h('div', { class: 'progress' }, [
      h('div', {
        class: 'progress-track',
        role: 'progressbar',
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-valuenow': String(p),
        'aria-label': label
      }, fill),
      h('span', { class: 'progress-text', 'aria-hidden': 'true' }, p + '%')
    ]);
  }

  function badge(status, labelText) {
    return h('span', { class: 'badge badge-' + status }, labelText);
  }

  function formatDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return d.toDateString();
    }
  }

  // YYYY-MM-DD as a readable local date.
  function formatDay(ymd) {
    if (!ymd) return '';
    var p = ymd.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    try {
      return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    } catch (e) {
      return d.toDateString();
    }
  }

  function plural(n, one, many) {
    return n + ' ' + (n === 1 ? one : (many || one + 's'));
  }

  /*
   * Ask before a destructive step. Resolves true only if the person chooses
   * the confirm button. Escape or Cancel resolve false.
   */
  function confirmDialog(opts) {
    var dlg = document.getElementById('confirm-dialog');
    if (!dlg || typeof dlg.showModal !== 'function') {
      return Promise.resolve(window.confirm(opts.title + '\n\n' + opts.message));
    }
    var titleEl = document.getElementById('confirm-title');
    var msgEl = document.getElementById('confirm-message');
    var okBtn = document.getElementById('confirm-ok');
    var cancelBtn = document.getElementById('confirm-cancel');
    titleEl.textContent = opts.title;
    msgEl.textContent = opts.message;
    okBtn.textContent = opts.confirmLabel || 'Yes';
    cancelBtn.textContent = opts.cancelLabel || 'Cancel';
    okBtn.className = 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary');
    var returnFocus = document.activeElement;
    return new Promise(function (resolve) {
      var settled = false;
      function done(value) {
        if (settled) return;
        settled = true;
        okBtn.onclick = null;
        cancelBtn.onclick = null;
        dlg.oncancel = null;
        if (dlg.open) dlg.close();
        if (returnFocus && typeof returnFocus.focus === 'function' && document.body.contains(returnFocus)) {
          returnFocus.focus();
        }
        resolve(value);
      }
      okBtn.onclick = function () { done(true); };
      cancelBtn.onclick = function () { done(false); };
      dlg.oncancel = function (e) { e.preventDefault(); done(false); };
      dlg.showModal();
      cancelBtn.focus();
    });
  }

  MA.ui = {
    h: h,
    clear: clear,
    announce: announce,
    button: button,
    linkButton: linkButton,
    progressBar: progressBar,
    badge: badge,
    formatDate: formatDate,
    formatDay: formatDay,
    plural: plural,
    confirmDialog: confirmDialog
  };
})(window.MemorizeApp = window.MemorizeApp || {});
