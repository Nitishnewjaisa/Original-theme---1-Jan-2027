/* NewJaisa Black Friday (23 Nov 2026): countdowns, sale-time ring, scheduled Vault Drops, copy-code buttons,
   rails and the floating countdown pill. Every time is read from the theme (ISO dates with +05:30), so all
   visitors count down to the same IST moment. No invented numbers: drops open/close only at the times set
   in the theme editor, and stock meters are rendered server-side from real inventory. */
(function () {
  if (window.__njBF) return;
  window.__njBF = true;

  function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  function parts(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
  }
  function short(p) { return (p.d > 0 ? p.d + 'd ' : '') + pad(p.h) + ':' + pad(p.m) + ':' + pad(p.s); }
  function parse(v) { if (!v) return null; var t = Date.parse(v); return isNaN(t) ? null : t; }

  function tickCountdowns(now) {
    var els = document.querySelectorAll('[data-bf-countdown]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], end = parse(el.getAttribute('data-bf-countdown'));
      if (end === null) continue;
      var left = end - now, p = parts(left);
      var units = el.querySelectorAll('[data-bf-unit]');
      for (var j = 0; j < units.length; j++) {
        var k = units[j].getAttribute('data-bf-unit');
        var txt = pad(p[k]);
        if (units[j].textContent !== txt) units[j].textContent = txt;
      }
      var texts = el.querySelectorAll('[data-bf-text]');
      for (var t = 0; t < texts.length; t++) texts[t].textContent = short(p);
      el.classList.toggle('is-ended', left <= 0);
    }
  }

  function tickRings(now) {
    var els = document.querySelectorAll('[data-bf-ring]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], s = parse(el.getAttribute('data-start')), e = parse(el.getAttribute('data-end'));
      if (s === null || e === null || e <= s) continue;
      var done = Math.min(1, Math.max(0, (now - s) / (e - s)));
      el.style.setProperty('--bf-left', (1 - done).toFixed(4));
      var pct = el.querySelector('[data-bf-left-pct]');
      if (pct) pct.textContent = Math.round((1 - done) * 100) + '%';
    }
  }

  function tickDrops(now) {
    var secs = document.querySelectorAll('[data-bf-drops]');
    for (var i = 0; i < secs.length; i++) {
      var sec = secs[i], next = null, liveCount = 0;
      var cards = sec.querySelectorAll('[data-bf-drop]');
      for (var j = 0; j < cards.length; j++) {
        var c = cards[j], o = parse(c.getAttribute('data-open')), cl = parse(c.getAttribute('data-close'));
        if (o === null) continue;
        var state = now < o ? 'locked' : (cl !== null && now >= cl ? 'ended' : 'live');
        if (c.getAttribute('data-state') !== state) {
          c.setAttribute('data-state', state);
          c.classList.remove('is-locked', 'is-live', 'is-ended');
          c.classList.add('is-' + state);
        }
        var timer = c.querySelector('[data-bf-drop-timer]');
        if (timer) {
          var target = state === 'locked' ? o : (state === 'live' ? cl : null);
          timer.textContent = target ? short(parts(target - now)) : '';
        }
        if (state === 'locked' && (next === null || o < next)) next = o;
        if (state === 'live') liveCount++;
        if (state !== 'locked' && c.hasAttribute('data-hidden')) revealSection(sec);
      }
      sec.classList.toggle('has-live', liveCount > 0);
      var nx = sec.querySelector('[data-bf-next]');
      if (nx) {
        if (next !== null) { nx.hidden = false; var nt = nx.querySelector('[data-bf-next-time]'); if (nt) nt.textContent = short(parts(next - now)); }
        else nx.hidden = true;
      }
      if (!sec.__bfScrolled) {
        var live = sec.querySelector('[data-bf-drop].is-live'), rail = sec.querySelector('[data-bf-rail]');
        if (live && rail && rail.scrollWidth > rail.clientWidth) rail.scrollLeft = Math.max(0, live.offsetLeft - rail.offsetLeft - 16);
        sec.__bfScrolled = true;
      }
    }
  }

  /* A secret pick just opened: fetch this section again (Section Rendering API) so the product appears. */
  function revealSection(sec) {
    var id = sec.getAttribute('data-section-id');
    if (!id || (sec.__bfRevealAt && Date.now() - sec.__bfRevealAt < 20000)) return;
    sec.__bfRevealAt = Date.now();
    fetch(location.pathname + '?section_id=' + encodeURIComponent(id) + '&t=' + Date.now(), { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        if (!html) return;
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var fresh = doc.querySelector('[data-bf-drops]');
        if (fresh && sec.parentNode) { sec.parentNode.replaceChild(document.importNode(fresh, true), sec); tick(); }
      })
      .catch(function () {});
  }

  function tick() { var now = Date.now(); tickCountdowns(now); tickRings(now); tickDrops(now); }

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-bf-copy]') : null;
    if (b) {
      e.preventDefault();
      e.stopPropagation();
      var code = b.getAttribute('data-bf-copy');
      var label = b.querySelector('[data-bf-copy-label]');
      var done = function () {
        b.classList.add('is-copied');
        if (label) {
          if (!label.getAttribute('data-orig')) label.setAttribute('data-orig', label.textContent);
          label.textContent = 'Copied!';
          setTimeout(function () { label.textContent = label.getAttribute('data-orig'); b.classList.remove('is-copied'); }, 1800);
        }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, done);
      else {
        var ta = document.createElement('textarea'); ta.value = code; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (x) {}
        document.body.removeChild(ta); done();
      }
      return;
    }
    var arrow = e.target.closest ? e.target.closest('[data-bf-rail-dir]') : null;
    if (arrow) {
      var wrap = arrow.closest('[data-bf-rail-wrap]');
      var rail = wrap && wrap.querySelector('[data-bf-rail]');
      if (rail) rail.scrollBy({ left: (arrow.getAttribute('data-bf-rail-dir') === 'prev' ? -1 : 1) * rail.clientWidth * 0.85, behavior: 'smooth' });
      return;
    }
    var close = e.target.closest ? e.target.closest('[data-bf-float-close]') : null;
    if (close) {
      var f = close.closest('[data-bf-float]');
      if (f) { f.classList.remove('is-visible'); f.setAttribute('data-dismissed', ''); }
      try { sessionStorage.setItem('njBfFloatClosed', '1'); } catch (x) {}
    }
  });

  function initFloat() {
    var f = document.querySelector('[data-bf-float]');
    var bar = document.querySelector('[data-bf-bar]');
    if (!f) return;
    var closed = false;
    try { closed = sessionStorage.getItem('njBfFloatClosed') === '1'; } catch (x) {}
    if (closed) return;
    var show = function (v) { if (!f.hasAttribute('data-dismissed')) f.classList.toggle('is-visible', v); };
    if (bar && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { show(!en[0].isIntersecting && window.scrollY > 200); }).observe(bar);
    } else {
      window.addEventListener('scroll', function () { show(window.scrollY > 400); }, { passive: true });
    }
  }

  /* Product page: the low-stock meter follows the selected variant (map rendered from real inventory). */
  function initPdpStock() {
    var box = document.querySelector('[data-bf-pdp-stock]');
    var mapEl = document.querySelector('[data-bf-stock-map]');
    if (!box || !mapEl) return;
    var map = {}; try { map = JSON.parse(mapEl.textContent || '{}'); } catch (x) { return; }
    var t = parseInt(box.getAttribute('data-threshold'), 10) || 5;
    var last = null;
    function current() {
      var m = location.search.match(/[?&]variant=(\d+)/);
      if (m) return m[1];
      var inp = document.querySelector('form[action*="/cart/add"] [name="id"]');
      return inp ? String(inp.value) : null;
    }
    function render() {
      var id = current();
      if (id === last) return;
      last = id;
      var q = id && map[id] ? map[id] : 0;
      if (q > 0 && q <= t) {
        box.hidden = false;
        box.querySelector('[data-bf-stock-n]').textContent = q;
        box.querySelector('[data-bf-stock-fill]').style.width = Math.round((q / t) * 100) + '%';
      } else box.hidden = true;
    }
    render();
    setInterval(render, 500);
  }

  function start() { tick(); setInterval(tick, 1000); initFloat(); initPdpStock(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();


/* ---- Laptop Finder, Desk Setup Builder, Black Friday Bill (23 Nov 2026) ---- */
(function () {
  if (window.__njBFTools) return;
  window.__njBFTools = true;
  function rs(paise) { return '₹' + Math.round(paise / 100).toLocaleString('en-IN'); }
  /* Same "EMI from" estimate the product cards use: price + 5% GST, over 12 months. */
  function emi(paise) { return '₹' + Math.round((paise / 100) * 1.05 / 12).toLocaleString('en-IN'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function initFinder(root) {
    var raw = []; try { raw = JSON.parse(root.querySelector('[data-bf-f-data]').textContent); } catch (e) { return; }
    var seen = {}, data = raw.filter(function (it) { if (seen[it.url]) return false; seen[it.url] = 1; return true; });
    var max = parseInt(root.getAttribute('data-max'), 10) || 6, expanded = false;
    var KINDS = [['laptop', 'Laptop'], ['desktop', 'Desktop PC'], ['mini', 'Mini PC'], ['aio', 'All-in-One set']];
    var BUDGETS = [['any', 'Any', 0, 0], ['u15', 'Under ₹15k', 0, 1500000], ['15-25', '₹15k–25k', 1500000, 2500000], ['25-35', '₹25k–35k', 2500000, 3500000], ['35', '₹35k+', 3500000, 0]];
    var brands = {}; data.forEach(function (it) { if (it.b) brands[it.b] = (brands[it.b] || 0) + 1; });
    var BRANDS = [['any', 'Any brand']].concat(Object.keys(brands).sort(function (a, b) { return brands[b] - brands[a]; }).map(function (b) { return [b, b]; }));
    var state = { kind: 'laptop', brand: 'any', budget: 'any' };
    var list = root.querySelector('[data-bf-f-list]'), count = root.querySelector('[data-bf-f-count]'), more = root.querySelector('[data-bf-f-more]');
    function budgetOf(v) { for (var i = 0; i < BUDGETS.length; i++) if (BUDGETS[i][0] === v) return BUDGETS[i]; return BUDGETS[0]; }
    function match(it, s) {
      if (it.k !== s.kind) return false;
      if (s.brand !== 'any' && it.b !== s.brand) return false;
      var b = budgetOf(s.budget);
      if (b[0] !== 'any') { if (it.p < b[2]) return false; if (b[3] && it.p >= b[3]) return false; }
      return true;
    }
    function countWith(key, val) { var s = { kind: state.kind, brand: state.brand, budget: state.budget }; s[key] = val; return data.filter(function (it) { return match(it, s); }).length; }
    function chips(key, opts) {
      var g = root.querySelector('[data-bf-f-group="' + key + '"]');
      g.innerHTML = opts.filter(function (o) { return key !== 'brand' || o[0] === 'any' || state.brand === o[0] || countWith(key, o[0]) > 0; }).map(function (o) {
        var n = countWith(key, o[0]), on = state[key] === o[0];
        return '<button type="button" class="bf-chip" data-k="' + key + '" data-v="' + esc(o[0]) + '" aria-pressed="' + on + '"' + (n === 0 && !on ? ' disabled' : '') + '>' + esc(o[1]) + ' <small>' + n + '</small></button>';
      }).join('');
    }
    function render() {
      /* if a choice has no matches after another change, fall back to "any" so results are never empty */
      if (countWith('brand', state.brand) === 0) state.brand = 'any';
      if (countWith('budget', state.budget) === 0) state.budget = 'any';
      chips('kind', KINDS); chips('brand', BRANDS); chips('budget', BUDGETS);
      var out = data.filter(function (it) { return match(it, state); }).sort(function (a, b) { return a.p - b.p; });
      var shown = expanded ? out : out.slice(0, max);
      count.textContent = out.length + (out.length === 1 ? ' device matches' : ' devices match');
      more.hidden = out.length <= max;
      more.textContent = expanded ? 'Show fewer' : 'Show all ' + out.length;
      list.innerHTML = shown.map(function (it) {
        return '<a class="bf-fcard" href="' + esc(it.url) + '">' +
          '<span class="bf-fcard__img">' + (it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy">' : '') + '</span>' +
          '<span class="bf-fcard__body"><span class="bf-fcard__t">' + esc(it.t) + '</span>' +
          (it.s ? '<span class="bf-fcard__s">' + esc(it.s) + '</span>' : '') +
          '<span class="bf-fcard__p">' + (it.from ? '<small>From</small> ' : '') + rs(it.p) + '</span>' +
          (it.q ? '<span class="bf-fcard__q">Only ' + it.q + ' left in stock</span>' : '') +
          '</span></a>';
      }).join('');
    }
    root.addEventListener('click', function (e) {
      var c = e.target.closest('.bf-chip[data-k]');
      if (c && !c.disabled) { state[c.getAttribute('data-k')] = c.getAttribute('data-v'); expanded = false; render(); return; }
      if (e.target.closest('[data-bf-f-more]')) { expanded = !expanded; render(); }
    });
    if (!data.some(function (it) { return it.k === 'laptop'; }) && data.length) state.kind = data[0].k;
    render();
  }

  function initBuilder(root) {
    var lines = root.querySelector('[data-bf-b-lines]'), total = root.querySelector('[data-bf-b-total]'), emiEl = root.querySelector('[data-bf-b-emi]');
    var gifts = root.querySelector('[data-bf-b-gifts]'), btn = root.querySelector('[data-bf-b-add]'), err = root.querySelector('[data-bf-b-err]');
    function chosen() { return Array.prototype.slice.call(root.querySelectorAll('input[type="radio"]:checked')).filter(function (i) { return i.value; }); }
    function render() {
      var c = chosen(), sum = 0;
      lines.innerHTML = c.map(function (i) { sum += +i.getAttribute('data-price'); return '<li><span>' + esc(i.getAttribute('data-title')) + '</span><b>' + rs(+i.getAttribute('data-price')) + '</b></li>'; }).join('');
      total.textContent = rs(sum); emiEl.textContent = emi(sum);
      var dev = root.querySelector('input[name="bf-device"]:checked');
      var g = '';
      if (dev && dev.getAttribute('data-apple') !== 'true') g = dev.getAttribute('data-kind') === 'laptop' ? 'Free with code: QuickHeal and extra 1.5-year warranty.' : 'Free with code: extra 1.5-year warranty.';
      gifts.textContent = g; gifts.hidden = !g;
      btn.disabled = c.length === 0;
    }
    root.addEventListener('change', function (e) { if (e.target.matches('input[type="radio"]')) render(); });
    btn.addEventListener('click', function () {
      var items = chosen().map(function (i) { return { id: +i.value, quantity: 1 }; });
      if (!items.length) return;
      btn.disabled = true; err.hidden = true;
      var label = btn.firstChild && btn.firstChild.nodeType === 3 ? btn.firstChild : null, orig = label ? label.textContent : '';
      if (label) label.textContent = 'Adding… ';
      fetch((window.Shopify && Shopify.routes && Shopify.routes.root || '/') + 'cart/add.js', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items: items })
      }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw j; return j; }); })
        .then(function () { window.location.href = (window.Shopify && Shopify.routes && Shopify.routes.root || '/') + 'cart'; })
        .catch(function (j) {
          err.textContent = (j && (j.description || j.message)) || 'Could not add the setup. Please try again.';
          err.hidden = false; btn.disabled = false; if (label) label.textContent = orig;
        });
    });
    render();
  }

  function initBill(root) {
    var vals = { bag: +root.getAttribute('data-bag') || 0, qh: +root.getAttribute('data-qh') || 0, wty: +root.getAttribute('data-wty') || 0 };
    function q(s) { return root.querySelector(s); }
    function show(btn) {
      root.querySelectorAll('[data-bf-bill-item]').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      var price = +btn.getAttribute('data-price'), kind = btn.getAttribute('data-kind'), apple = btn.getAttribute('data-apple') === 'true';
      var on = { bag: !apple && kind === 'laptop' && vals.bag > 0, qh: !apple && kind === 'laptop', wty: !apple && (kind === 'laptop' || kind === 'desktop') };
      var extra = 0;
      ['bag', 'qh', 'wty'].forEach(function (k) {
        q('[data-bf-r-line="' + k + '"]').hidden = !on[k];
        q('[data-bf-r-v="' + k + '"]').textContent = vals[k] ? '₹' + vals[k].toLocaleString('en-IN') : '';
        if (on[k]) extra += vals[k];
      });
      q('[data-bf-r-none]').hidden = !apple;
      q('[data-bf-r-title]').textContent = btn.getAttribute('data-title') + (btn.getAttribute('data-from') === 'true' ? ' (starting config)' : '');
      q('[data-bf-r-price]').textContent = rs(price);
      /* flat-coupon products: coupon line, price after coupon and the code that gives it */
      var off = +btn.getAttribute('data-off') || 0, cc = btn.getAttribute('data-code') || '';
      q('[data-bf-r-off-row]').hidden = !off;
      q('[data-bf-r-off-code]').textContent = cc;
      q('[data-bf-r-off]').textContent = off ? '-' + rs(off) : '';
      q('[data-bf-r-pay]').textContent = rs(Math.max(0, price - off));
      var fine = q('.bf-receipt__fine'), dc = fine.getAttribute('data-default-code'), ce = q('[data-bf-r-code]');
      if (ce) ce.textContent = off ? cc : dc;
      q('[data-bf-r-fine]').textContent = off ? rs(off) + ' off applies with code ' + cc + ' at checkout.' : 'Gifts apply when code ' + dc + ' is used at checkout.';
      q('[data-bf-r-extra]').textContent = '₹' + extra.toLocaleString('en-IN');
      q('[data-bf-r-extra-row]').hidden = extra === 0;
      q('[data-bf-r-emi]').textContent = emi(price);
      q('[data-bf-r-url]').setAttribute('href', btn.getAttribute('data-url'));
      var paper = q('.bf-receipt__paper'); paper.classList.remove('is-printing'); void paper.offsetWidth; paper.classList.add('is-printing');
    }
    root.addEventListener('click', function (e) { var b = e.target.closest('[data-bf-bill-item]'); if (b) show(b); });
    var first = root.querySelector('[data-bf-bill-item][aria-pressed="true"]') || root.querySelector('[data-bf-bill-item]');
    if (first) show(first);
  }

  function start() {
    document.querySelectorAll('[data-bf-finder]').forEach(initFinder);
    document.querySelectorAll('[data-bf-builder]').forEach(initBuilder);
    document.querySelectorAll('[data-bf-bill]').forEach(initBill);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ---- Product page: gallery ribbon, mini bill, sticky buy bar (23 Nov 2026) ---- */
(function () {
  if (window.__njBFPdp) return;
  window.__njBFPdp = true;
  function rs(p) { return '₹' + Math.round(p / 100).toLocaleString('en-IN'); }
  function emi(p) { return '₹' + Math.round((p / 100) * 1.05 / 12).toLocaleString('en-IN'); }
  function currentVariant() {
    var m = location.search.match(/[?&]variant=(\d+)/);
    if (m) return m[1];
    var inp = document.querySelector('form[action*="/cart/add"] [name="id"]');
    return inp ? String(inp.value) : null;
  }
  function visibleAtc() {
    var list = document.querySelectorAll('form[action*="/cart/add"] [data-add-to-cart], form[action*="/cart/add"] button[type="submit"]');
    for (var i = 0; i < list.length; i++) if (list[i].offsetParent !== null && !list[i].closest('[data-bf-buybar]')) return list[i];
    return null;
  }
  function start() {
    var mapEl = document.querySelector('[data-bf-mb-map]');
    var map = {}; try { map = mapEl ? JSON.parse(mapEl.textContent || '{}') : {}; } catch (e) {}


    var last = null;
    function sync() {
      var id = currentVariant(); if (!id || id === last || !map[id]) return; last = id;
      var v = map[id];
      document.querySelectorAll('[data-bf-mb-price]').forEach(function (e) { e.textContent = rs(v.p); });
      document.querySelectorAll('[data-bf-mb-emi]').forEach(function (e) { e.textContent = emi(v.p); });
      document.querySelectorAll('[data-bf-mb-cfg]').forEach(function (e) { if (v.t && v.t !== 'Default Title') e.textContent = v.t; });
      var b = document.querySelector('[data-bf-buybar-add]');
      if (b && v.a !== undefined) { b.disabled = !v.a; b.textContent = v.a ? 'Add to cart' : 'Sold out'; }
    }
    sync(); setInterval(sync, 500);

    var bar = document.querySelector('[data-bf-buybar]');
    if (bar) {
      var btn = bar.querySelector('[data-bf-buybar-add]');
      var show = function (v) { bar.classList.toggle('is-visible', v); bar.setAttribute('aria-hidden', v ? 'false' : 'true'); btn.tabIndex = v ? 0 : -1; };
      var check = function () {
        var atc = visibleAtc();
        if (!atc) { show(false); return; }
        show(atc.getBoundingClientRect().bottom < 0);
        /* sit above the referral banner (#njrb) when it is on screen */
        var rb = document.getElementById('njrb'), off = 0;
        if (rb && getComputedStyle(rb).display !== 'none' && getComputedStyle(rb).visibility !== 'hidden') { var rr = rb.getBoundingClientRect(); if (rr.top < innerHeight && rr.bottom > innerHeight - 4) off = Math.round(rr.height); }
        bar.style.bottom = off + 'px';
      };
      window.addEventListener('scroll', check, { passive: true });
      window.addEventListener('resize', check);
      setInterval(check, 1000);
      check();
      btn.addEventListener('click', function () {
        var atc = visibleAtc();
        if (!atc || atc.disabled) return;
        atc.scrollIntoView({ block: 'center', behavior: 'smooth' });
        atc.click();
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* v9 (25 Nov 2026): homepage "Today's Deal" receipt: print on scroll, scratch to reveal, stamp, cut-out coupon,
   and a fresh copy of the section when the deal changes at 12 PM. The countdown text and the thinning barcode use the
   shared [data-bf-countdown] / [data-bf-ring] timers above. */
(function () {
  if (window.__njBFReceipt) return;
  window.__njBFReceipt = true;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function parse(v) { var t = Date.parse(v || ''); return isNaN(t) ? null : t; }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).catch(function () {}); return; }
    var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (x) {}
    document.body.removeChild(ta);
  }
  var toastEl, toastT;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'bf-rd-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    requestAnimationFrame(function () { toastEl.classList.add('is-on'); });
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2600);
  }

  function initPrint(root) {
    var printer = root.querySelector('.bf-rd__printer'), feed = root.querySelector('.bf-rd__feed');
    var designMode = window.Shopify && window.Shopify.designMode;
    if (!feed || reduce || designMode || !('IntersectionObserver' in window)) { root.classList.add('is-printed'); return; }
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) continue;
        io.disconnect();
        root.classList.add('is-printed');
        if (printer) { printer.classList.add('is-printing'); setTimeout(function () { printer.classList.remove('is-printing'); }, 1800); }
        return;
      }
    }, { threshold: 0.3 });
    io.observe(feed);
  }

  function initScratch(root) {
    var box = root.querySelector('[data-bf-scratch]');
    if (!box) return;
    var cv = box.querySelector('canvas'), paper = root.querySelector('.bf-rd__paper');
    var done = false, down = false, last = null, moves = 0;
    function reveal() {
      if (done) return;
      done = true;
      box.classList.add('is-revealed');
      root.classList.add('is-revealed');
      setTimeout(function () { if (paper) paper.classList.add('is-stamped'); }, 550);
    }
    var btn = box.querySelector('[data-bf-reveal]');
    if (btn) btn.addEventListener('click', reveal);
    if (!cv || !cv.getContext) { reveal(); return; }
    var ctx = cv.getContext('2d');
    root.__bfScratchReset = function () { done = false; moves = 0; last = null; down = false; box.classList.remove('is-revealed'); root.classList.remove('is-revealed'); if (paper) paper.classList.remove('is-stamped'); paint(); };
    function paint() {
      if (done) return;
      var r = box.getBoundingClientRect();
      if (!r.width) return;
      var d = window.devicePixelRatio || 1, W = r.width, H = r.height;
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#b6c3ce'); g.addColorStop(0.42, '#eef3f7'); g.addColorStop(0.58, '#c2cdd6'); g.addColorStop(1, '#e2e8ed');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(24,35,45,0.08)';
      for (var i = 0; i < 240; i++) ctx.fillRect(Math.random() * W, Math.random() * H, 1.6, 1.6);
      ctx.fillStyle = '#18232d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '800 ' + (W < 300 ? 11 : 13) + 'px Urbanist, sans-serif';
      ctx.fillText('✦  SCRATCH TO SEE YOUR SAVINGS  ✦', W / 2, H / 2 + 1);
    }
    paint();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!moves) paint(); });
    window.addEventListener('resize', function () { if (!done && !moves) paint(); });
    function pt(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function check() {
      try {
        var data = ctx.getImageData(0, 0, cv.width, cv.height).data, clear = 0, total = 0;
        for (var i = 3; i < data.length; i += 64) { total++; if (data[i] === 0) clear++; }
        if (total && clear / total > 0.42) reveal();
      } catch (x) { reveal(); }
    }
    function scratch(p) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 38;
      if (last) { ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(p.x, p.y, 19, 0, Math.PI * 2); ctx.fill();
      last = p; moves++;
      if (moves % 5 === 0) check();
    }
    cv.addEventListener('pointerdown', function (e) { if (done) return; down = true; last = null; try { cv.setPointerCapture(e.pointerId); } catch (x) {} scratch(pt(e)); e.preventDefault(); });
    cv.addEventListener('pointermove', function (e) { if (down && !done) { scratch(pt(e)); e.preventDefault(); } });
    function up() { if (down) { down = false; last = null; check(); } }
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
  }

  function init(root) {
    if (root.__bfRd) return;
    root.__bfRd = true;
    root.classList.add('js-ready');
    initPrint(root);
    initScratch(root);
  }

  function refresh(root) {
    var id = root.getAttribute('data-section-id');
    if (!id || (root.__bfFetchAt && Date.now() - root.__bfFetchAt < 30000)) return;
    root.__bfFetchAt = Date.now();
    fetch(location.pathname + '?section_id=' + encodeURIComponent(id) + '&t=' + Date.now(), { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        if (!html || !root.parentNode) return;
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var fresh = doc.querySelector('[data-bf-rd]');
        if (!fresh) { root.parentNode.removeChild(root); return; }
        if (fresh.getAttribute('data-bf-rd-swap') === root.getAttribute('data-bf-rd-swap')) return;
        var node = document.importNode(fresh, true);
        root.parentNode.replaceChild(node, root);
        init(node);
      })
      .catch(function () {});
  }

  function scan() {
    var els = document.querySelectorAll('[data-bf-rd]'), now = Date.now();
    for (var i = 0; i < els.length; i++) {
      init(els[i]);
      var s = parse(els[i].getAttribute('data-bf-rd-swap'));
      if (s !== null && now >= s) refresh(els[i]);
    }
  }
  scan();
  setInterval(scan, 1000);
  document.addEventListener('shopify:section:load', scan);

  document.addEventListener('click', function (e) {
    var rp = e.target.closest ? e.target.closest('[data-bf-reprint]') : null;
    if (rp) {
      var rroot = rp.closest('[data-bf-rd]');
      if (rroot) {
        if (rroot.__bfScratchReset) rroot.__bfScratchReset();
        rroot.classList.remove('is-printed');
        void rroot.offsetWidth;
        rroot.classList.add('is-printed');
        var pr = rroot.querySelector('.bf-rd__printer');
        if (pr) { pr.classList.add('is-printing'); setTimeout(function () { pr.classList.remove('is-printing'); }, 1800); }
      }
      return;
    }
    var b = e.target.closest ? e.target.closest('[data-bf-cut]') : null;
    if (!b) return;
    e.preventDefault();
    if (b.classList.contains('is-cutting')) return;
    var code = b.getAttribute('data-bf-cut'), hint = b.querySelector('[data-bf-cut-hint]');
    var orig = hint ? hint.textContent : '';
    copyText(code);
    b.classList.add('is-cutting');
    setTimeout(function () {
      b.classList.add('is-cut');
      if (hint) hint.textContent = 'Copied! Paste it at checkout';
      toast('Coupon ' + code + ' copied');
    }, reduce ? 0 : 900);
    setTimeout(function () { b.classList.remove('is-cutting', 'is-cut'); if (hint) hint.textContent = orig; }, 4000);
  });
})();

