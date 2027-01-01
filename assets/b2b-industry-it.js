/* ═══════════════════════════════════════════════════
   NEWJAISA — IT & TECH INDUSTRY PAGE
   File: assets/component-b2b-industry-it.js
   Namespace: ItPage · No global leaks · No jQuery
═══════════════════════════════════════════════════ */

'use strict';

var ItPage = (function () {

  function $(id)   { return document.getElementById(id); }
  function $$(sel) { return Array.from(document.querySelectorAll(sel)); }

  /* ── PRICE TABLE ────────────────────────── */
  var PRICES = {
    dev:    { 'i5-16-512': { nj: 26000, nw: 65000  }, 'i7-16-512': { nj: 38000, nw: 90000  }, 'i7-32-1tb': { nj: 48000, nw: 115000 }, 'i9-32-1tb': { nj: 58000, nw: 140000 } },
    qa:     { 'i5-16-512': { nj: 22000, nw: 55000  }, 'i7-16-512': { nj: 32000, nw: 80000  }, 'i7-32-1tb': { nj: 42000, nw: 105000 }, 'i9-32-1tb': { nj: 52000, nw: 128000 } },
    ops:    { 'i5-16-512': { nj: 20000, nw: 50000  }, 'i7-16-512': { nj: 28000, nw: 70000  }, 'i7-32-1tb': { nj: 36000, nw: 88000  }, 'i9-32-1tb': { nj: 45000, nw: 110000 } },
    remote: { 'i5-16-512': { nj: 24000, nw: 60000  }, 'i7-16-512': { nj: 36000, nw: 88000  }, 'i7-32-1tb': { nj: 46000, nw: 110000 }, 'i9-32-1tb': { nj: 55000, nw: 135000 } }
  };

  var activeRole = 'dev';

  /* ── FORMAT INR ─────────────────────────── */
  function fmtINR(n) {
    if (n >= 10000000) return '₹' + (n / 10000000).toFixed(1) + ' Cr';
    if (n >= 100000)   return '₹' + (n / 100000).toFixed(1) + ' L';
    return '₹' + n.toLocaleString('en-IN');
  }

  /* ── ESTIMATOR ──────────────────────────── */
  function calcSpec() {
    var qtyEl    = $('it-spec-qty');
    var configEl = $('it-spec-config');
    if (!qtyEl || !configEl) return;

    var qty    = parseInt(qtyEl.value) || 1;
    var spec   = configEl.value || 'i7-16-512';
    var table  = PRICES[activeRole] || PRICES.dev;
    var p      = table[spec] || { nj: 38000, nw: 90000 };

    var disc     = qty >= 500 ? 0.15 : qty >= 100 ? 0.12 : qty >= 50 ? 0.08 : qty >= 10 ? 0.05 : 0;
    var njUnit   = Math.round(p.nj * (1 - disc));
    var njTotal  = njUnit * qty;
    var newTotal = p.nw   * qty;
    var saving   = newTotal - njTotal;
    var pct      = Math.round((saving / newTotal) * 100);

    var njEl   = $('it-sr-nj');
    var newEl  = $('it-sr-new');
    var saveEl = $('it-sr-save');
    var discEl = $('it-sr-disc');

    if (njEl)   njEl.textContent   = fmtINR(njTotal);
    if (newEl)  newEl.textContent  = fmtINR(newTotal);
    if (saveEl) saveEl.textContent = fmtINR(saving) + ' · ' + pct + '%';

    if (discEl) {
      // if (disc > 0) {
      //   discEl.textContent  = '✓ ' + (disc * 100) + '% volume discount applied';
      //   discEl.style.display = 'block';
      // } else {
      //   discEl.style.display = 'none';
      // }
    }
  }

  /* ── ROLE PILLS ─────────────────────────── */
  function initRolePills() {
    $$('.it-role-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        $$('.it-role-pill').forEach(function (p) { p.classList.remove('it-on'); });
        pill.classList.add('it-on');
        activeRole = pill.getAttribute('data-role') || 'dev';
        calcSpec();
      });
    });
  }

  /* ── FAQ ACCORDION ──────────────────────── */
  function initFAQ() {
    $$('.it-faq-q').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item   = btn.closest('.it-faq-item');
        if (!item) return;
        var isOpen = item.classList.contains('open');
        $$('.it-faq-item.open').forEach(function (i) {
          i.classList.remove('open');
          var q = i.querySelector('.it-faq-q');
          if (q) q.setAttribute('aria-expanded', 'false');
        });
        if (!isOpen) {
          item.classList.add('open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  /* ── SCROLL REVEAL ──────────────────────── */
  function initReveal() {
    if (!('IntersectionObserver' in window)) {
      $$('.it-reveal').forEach(function (el) { el.classList.add('it-vis'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var parent   = entry.target.parentElement;
        var siblings = parent
          ? Array.from(parent.children).filter(function (el) {
              return el.classList.contains('it-reveal') && !el.classList.contains('it-vis');
            })
          : [];
        var idx = siblings.indexOf(entry.target);
        setTimeout(function () { entry.target.classList.add('it-vis'); }, Math.max(0, idx * 80));
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    $$('.it-reveal').forEach(function (el) { io.observe(el); });
  }

  /* ── ANCHOR SMOOTH SCROLL ───────────────── */
  function initAnchors() {
    $$('a[href="#it-cta"]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        var el = document.getElementById('it-cta');
        if (!el) return;
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ── GUIDE DOWNLOAD PLACEHOLDER ─────────── */
  function initDownloads() {
    var dlBtn = $('it-dl-guide');
    if (dlBtn) {
      dlBtn.addEventListener('click', function () {
        alert('Downloading: Tech Procurement Guide\n\nContact business@newjaisa.com to receive the full guide.');
      });
    }
  }

  /* ── INIT ───────────────────────────────── */
  function init() {
    initRolePills();
    initFAQ();
    initReveal();
    initAnchors();
    initDownloads();

    /* Live estimator listeners */
    var qtyEl    = $('it-spec-qty');
    var configEl = $('it-spec-config');
    if (qtyEl)    qtyEl.addEventListener('input',  calcSpec);
    if (configEl) configEl.addEventListener('change', calcSpec);
    calcSpec();
  }

  return { init: init };

})();

document.addEventListener('DOMContentLoaded', function () {
  ItPage.init();
});
