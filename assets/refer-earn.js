/* NewJaisa — Refer & Earn page behaviour. Loaded once per page (guarded). */
(function () {
  if (window.__njReferEarn) return;
  window.__njReferEarn = true;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function headerOffset() {
    var h = document.querySelector('.shopify-section-group-header-group, #shopify-section-header, header');
    var sticky = 0;
    if (h) {
      var r = h.getBoundingClientRect();
      if (r.bottom > 0 && r.bottom < window.innerHeight / 2) sticky = r.bottom;
    }
    return Math.max(sticky, 0) + 16;
  }

  /* ---------- reveal on scroll ---------- */
  function initReveal() {
    var els = document.querySelectorAll('.re [data-re-rv]');
    if (reduce || !hasIO) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var d = parseInt(e.target.getAttribute('data-re-d') || '0', 10);
        setTimeout(function () { e.target.classList.add('is-in'); }, d);
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- step connector draw ---------- */
  function initSteps() {
    var lists = document.querySelectorAll('.re-steps__list');
    lists.forEach(function (list) {
      if (reduce || !hasIO) { list.classList.add('is-drawn'); return; }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('is-drawn'); io.unobserve(e.target); }
        });
      }, { threshold: 0.45 });
      io.observe(list);
    });
  }

  /* ---------- height-animated disclosure ---------- */
  function openPanel(panel, done) {
    panel.style.height = panel.scrollHeight + 'px';
    var end = function () { panel.style.height = 'auto'; panel.removeEventListener('transitionend', end); if (done) done(); };
    if (reduce) { end(); return; }
    panel.addEventListener('transitionend', end);
  }
  function closePanel(panel) {
    panel.style.height = panel.scrollHeight + 'px';
    panel.offsetHeight; /* reflow */
    panel.style.height = '0px';
  }

  /* ---------- FAQ accordion ---------- */
  function initFaq() {
    document.querySelectorAll('.re-faq').forEach(function (faq) {
      var single = faq.getAttribute('data-single') === 'true';
      var items = faq.querySelectorAll('.re-faq__item');
      items.forEach(function (item) {
        var btn = item.querySelector('.re-faq__q');
        var panel = item.querySelector('.re-faq__a');
        if (!btn || !panel || item.__re) return;
        item.__re = 1;
        btn.addEventListener('click', function () {
          var open = item.classList.contains('is-open');
          if (single && !open) {
            items.forEach(function (o) {
              if (o !== item && o.classList.contains('is-open')) {
                o.classList.remove('is-open');
                o.querySelector('.re-faq__q').setAttribute('aria-expanded', 'false');
                closePanel(o.querySelector('.re-faq__a'));
              }
            });
          }
          item.classList.toggle('is-open', !open);
          btn.setAttribute('aria-expanded', String(!open));
          if (open) closePanel(panel); else openPanel(panel);
        });
      });
    });
  }

  /* ---------- Terms toggle ---------- */
  function initTerms() {
    document.querySelectorAll('.re-terms').forEach(function (t) {
      var btn = t.querySelector('.re-terms__toggle');
      var panel = t.querySelector('.re-terms__panel');
      var label = t.querySelector('.re-terms__label');
      if (!btn || !panel || t.__re) return;
      t.__re = 1;
      btn.addEventListener('click', function () {
        var open = t.classList.contains('is-open');
        t.classList.toggle('is-open', !open);
        btn.setAttribute('aria-expanded', String(!open));
        if (label) label.textContent = open ? (btn.getAttribute('data-open-label') || 'View terms') : (btn.getAttribute('data-close-label') || 'Hide terms');
        if (open) closePanel(panel); else openPanel(panel);
      });
      if (location.hash === '#terms') btn.click();
    });
  }

  /* ---------- CTA -> the one referral form ---------- */
  function initScroll() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-re-scroll]');
      if (!a) return;
      var id = (a.getAttribute('href') || '').replace(/^.*#/, '');
      var target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      var dest = target;
      if (window.innerWidth < 768) { var body = target.querySelector('.re-form__body'); if (body) dest = body; }
      var y = dest.getBoundingClientRect().top + window.pageYOffset - headerOffset();
      window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', '#' + id);
      target.setAttribute('tabindex', '-1');
      setTimeout(function () { try { target.focus({ preventScroll: true }); } catch (err) {} }, reduce ? 0 : 600);
    });
  }

  /* ---------- Referral widget state (Loox app block renders in an iframe) ---------- */
  function initWidget() {
    document.querySelectorAll('.re-form').forEach(function (form) {
      var box = form.querySelector('.re-form__widget');
      if (!box || form.__re) return;
      form.__re = 1;
      if (!box.querySelector('.loox-widget, .shopify-app-block')) { form.classList.add('is-ready'); return; }

      var settled = false;
      function check() {
        var f = box.querySelector('iframe');
        if (f && f.offsetHeight > 40) {
          settled = true;
          form.classList.remove('is-error');
          form.classList.add('is-ready');
          return true;
        }
        return false;
      }
      if (check()) return;

      var mo = new MutationObserver(function () { if (check()) mo.disconnect(); });
      mo.observe(box, { childList: true, subtree: true, attributes: true });
      var poll = setInterval(function () { if (check()) clearInterval(poll); }, 500);

      /* Third-party scripts on this store are deferred until the visitor interacts,
         so only start the failure timer after the first interaction. */
      var armed = false;
      function arm() {
        if (armed) return; armed = true;
        setTimeout(function () {
          if (!settled && !check()) form.classList.add('is-error');
        }, 15000);
      }
      ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove', 'wheel'].forEach(function (ev) {
        window.addEventListener(ev, arm, { once: true, passive: true });
      });
    });
  }

  ready(function () {
    initReveal();
    initSteps();
    initFaq();
    initTerms();
    initScroll();
    initWidget();
  });

  /* Theme editor: re-run when sections are re-rendered */
  document.addEventListener('shopify:section:load', function () {
    initReveal(); initSteps(); initFaq(); initTerms(); initWidget();
    document.querySelectorAll('.re [data-re-rv]').forEach(function (el) { el.classList.add('is-in'); });
  });
})();