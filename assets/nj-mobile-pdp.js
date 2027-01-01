/* 9 Dec: mobile PDP (<=767px) - hero slider (Buyback / Store / Returns), wishlist + share on image */
(function () {
  var MQ = window.matchMedia('(max-width:767px)');
  function slider() {
    var src = document.getElementById('mobile-bb-container');
    var price = document.querySelector('.product-price.nj-bb-top');
    if (!src || !price || document.querySelector('.nj-hero')) return;
    var items = [].slice.call(src.querySelectorAll(':scope > .custom-bb-child'));
    if (!items.length) return;
    var wrap = document.createElement('div');
    wrap.className = 'nj-hero';
    var track = document.createElement('div');
    track.className = 'nj-hero__track';
    var dots = document.createElement('div');
    dots.className = 'nj-hero__dots';
    items.forEach(function (it, i) {
      var s = document.createElement('div');
      s.className = 'nj-hero__slide';
      s.appendChild(it);
      track.appendChild(s);
      var d = document.createElement('i');
      if (!i) d.className = 'on';
      dots.appendChild(d);
    });
    wrap.appendChild(track);
    wrap.appendChild(dots);
    price.parentNode.insertBefore(wrap, price.nextSibling);
    src.classList.add('nj-hero-src');
    var n = items.length, cur = 0, timer;
    function go(k) {
      cur = (k + n) % n;
      track.style.transform = 'translateX(' + (-100 * cur) + '%)';
      [].forEach.call(dots.children, function (d, j) { d.className = j === cur ? 'on' : ''; });
    }
    function start() { clearInterval(timer); timer = setInterval(function () { go(cur + 1); }, 3500); }
    var x0 = null;
    wrap.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; clearInterval(timer); }, { passive: true });
    wrap.addEventListener('touchend', function (e) {
      if (x0 !== null) { var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); }
      x0 = null; start();
    });
    start();
  }
  function imgActions(tries) {
    var media = document.querySelector('.product-content-wrapper > .nj-pdp-a-rating');
    var wish = document.querySelector('.nm-PRODUCT_PAGE-wishlist-button');
    var share = document.querySelector('.Share-mobile');
    if (!media) return;
    if ((!wish || !share) && tries < 8) { setTimeout(function () { imgActions(tries + 1); }, 400); return; }
    var ex = document.querySelector('.nj-img-actions'); if (ex) { if (wish && !ex.contains(wish)) { var op = wish.closest('.nm-portal'); ex.insertBefore(wish, ex.firstChild); if (op && !op.children.length) op.style.setProperty('display', 'none', 'important'); } if (!wish && tries < 240) setTimeout(function () { imgActions(tries + 1); }, 500); return; }
    var box = document.createElement('div');
    box.className = 'nj-img-actions'; var fix = function () { if (box.style.position !== 'static' || box.style.left) { box.removeAttribute('style'); box.style.setProperty('position', 'static', 'important'); } }; fix(); if (window.MutationObserver) new MutationObserver(fix).observe(box, { attributes: true, attributeFilter: ['style'] });
    if (wish) { var wishPortal = wish.closest('.nm-portal'); box.appendChild(wish); if (wishPortal && !wishPortal.children.length) wishPortal.style.setProperty('display', 'none', 'important'); }
    if (share) { box.appendChild(share); ['width','height','min-width','max-width','min-height','max-height'].forEach(function (k) { share.style.setProperty(k, '34px', 'important'); }); share.style.setProperty('border-radius', '50%', 'important'); share.style.setProperty('padding', '0', 'important'); share.style.setProperty('border', '1px solid rgb(221,226,231)', 'important'); share.style.setProperty('flex', '0 0 34px', 'important'); }
    if (box.children.length) { media.classList.add('nj-has-row-actions'); media.appendChild(box); } if (!wish) setTimeout(function () { imgActions(tries + 1); }, 500);
  }
  function stickyBar() {
    if (document.querySelector('.nj-mbar')) return;
    var form = document.querySelector('.product-content-wrapper form[action*="/cart/add"]') || document.querySelector('form[action*="/cart/add"]');
    var atc = document.querySelector('.product-content-wrapper form button[name="add"]') || (form && form.querySelector('button[name="add"]'));
    var buy = document.querySelector('.product-content-wrapper .beginCheckoutBuyNow') || document.querySelector('.beginCheckoutBuyNow');
    if (!atc) return;
    var bar = document.createElement('div');
    bar.className = 'nj-mbar';
    bar.innerHTML = '<div class="nj-mbar__p"><b data-nj-mbar-price></b><span data-nj-mbar-emi></span></div>' +
      '<button type="button" class="nj-mbar__atc">Add to cart</button>' +
      (buy ? '<button type="button" class="nj-mbar__buy">' + (buy.getAttribute('buynowtext') || 'Buy now') + '</button>' : '');
    document.body.appendChild(bar);
    document.body.classList.add('nj-has-mbar'); if (window.Shopify && Shopify.theme && Shopify.theme.role !== 'main') document.body.classList.add('nj-mbar-preview');
    bar.querySelector('.nj-mbar__atc').addEventListener('click', function () { atc.click(); });
    if (buy) bar.querySelector('.nj-mbar__buy').addEventListener('click', function () { if (typeof window.clickBreezeButton_productPage === 'function') { window.clickBreezeButton_productPage('product_page'); return; } var b = buy.shadowRoot && buy.shadowRoot.querySelector('button'); (b || buy).click(); });
    function sync() {
      if (bar.classList.contains('nj-mbar--addons') && window.NJProductAddons) {
        return;
      }
      var p = document.querySelector('.product-price.nj-bb-top .nj-pdp-a-price__now');
      var e = document.querySelector('.product-price.nj-bb-top .emi-strip b');
      var pEl = bar.querySelector('[data-nj-mbar-price]');
      var eEl = bar.querySelector('[data-nj-mbar-emi]');
      if (pEl) pEl.textContent = p ? p.textContent.trim() : '';
      var et = e ? e.textContent.replace(/[^0-9,₹]/g, '') : '';
      if (eEl) eEl.textContent = et ? 'or ' + et + '/mo' : '';
      var off = atc.disabled;
      bar.querySelector('.nj-mbar__atc').disabled = off;
      bar.querySelector('.nj-mbar__atc').textContent = off ? 'Sold out' : 'Add to cart';
    }
    sync();
    setInterval(sync, 1500);
  }
  function sheet() {
    var sum = document.querySelector('.nj-cfg-sum');
    var box = document.querySelector('.product_variant_options.nj-vp');
    if (!sum || !box || document.querySelector('.nj-sh')) return;
    var back = document.createElement('div'); back.className = 'nj-sh-back';
    var sh = document.createElement('div'); sh.className = 'nj-sh'; sh.setAttribute('role', 'dialog');
    sh.innerHTML = '<div class="nj-sh__grab"></div><div class="nj-sh__hd"><b data-nj-sh-title>Build your laptop</b><button type="button" class="nj-sh__x" aria-label="Close">&times;</button></div>' +
      '<div class="nj-sh__body"></div><div class="nj-sh__ft"><div class="nj-sh__p"><b data-nj-sh-price></b><span data-nj-sh-emi></span></div><button type="button" class="nj-sh__ok">Confirm</button></div>';
    document.body.appendChild(back); document.body.appendChild(sh);
    var body = sh.querySelector('.nj-sh__body'), timer = null, cur = -1, openRaf = null;
    function clean(s) { return (s || '').replace(/\s+/g, ' ').trim(); }
    function groups() {
      var list = [].slice.call(box.querySelectorAll('.product-selector-option')).filter(function (g) {
        if (g.classList.contains('nj-legacy-warranty-hidden') || g.getAttribute('data-nj-legacy-warranty-option') === 'true' || g.hidden) return false;
        if (g.hasAttribute('data-nj-cfg-warranty-mount') || g.classList.contains('nj-wty-slot')) return true;
        return !!g.querySelector('input[type=radio]:checked');
      });
      function rank(g) {
        var t = g.querySelector('.variant-title');
        var label = (t ? t.textContent : '').toLowerCase();
        if (g.hasAttribute('data-nj-cfg-warranty-mount') || g.classList.contains('nj-wty-slot')) return 3;
        if (g.classList.contains('select-condition') || /condition/.test(label)) return 4;
        if (/memory|ram/.test(label)) return 1;
        if (/storage|hard disk|ssd|hdd/.test(label)) return 2;
        return 2.5;
      }
      return list.sort(function (a, b) { return rank(a) - rank(b); });
    }
    function gname(g) {
      if (g && (g.hasAttribute('data-nj-cfg-warranty-mount') || g.classList.contains('nj-wty-slot'))) return 'Warranty';
      var t = g.querySelector('.variant-title');
      return t ? clean(t.firstChild ? t.firstChild.textContent : t.textContent) : '';
    }
    function escHtml(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function render() {
      var gs = groups(), html = '';
      gs.forEach(function (g, gi) {
        if (cur >= 0 && gi !== cur) return;
        var isWty = g.hasAttribute('data-nj-cfg-warranty-mount') || g.classList.contains('nj-wty-slot');
        if (cur < 0) html += '<div class="nj-sh__name">' + gname(g) + '</div>';
        if (isWty) {
          var wOpts = (window.NJProductAddons && typeof window.NJProductAddons.getWarrantyOptions === 'function')
            ? window.NJProductAddons.getWarrantyOptions()
            : [];
          var shield = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="currentColor" fill-opacity=".14"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/></svg>';
          html += '<div class="nj-sh__list is-single nj-sh__wty-list"><div class="nj-sh__wty-box">';
          var wMenu = (wOpts.length > 1 && typeof window.NJProductAddons.getWarrantyMenu === 'function') ? window.NJProductAddons.getWarrantyMenu() : null;
          wOpts.forEach(function (o) {
            if (o.included) {
              html += '<div class="nj-sh__wty-base"><b>' + escHtml(o.label) + ' Warranty</b> included with this device</div>';
              if (wMenu) {
                html += '<button type="button" class="nj-sh__wty-toggle' + (wMenu.open ? ' is-open' : '') + '" data-nj-sh-wty-toggle aria-expanded="' + (wMenu.open ? 'true' : 'false') + '">' +
                  '<span class="nj-sh__wty-ico" aria-hidden="true">' + shield + '</span>' +
                  '<span class="nj-sh__wty-toggle-copy"><b>' + escHtml(wMenu.title) + '</b><span>' + escHtml(wMenu.sub) + '</span></span>' +
                  '<span class="nj-sh__wty-cta">' + escHtml(wMenu.cta) + '<u aria-hidden="true"></u></span>' +
                '</button><div class="nj-sh__wty-menu"' + (wMenu.open ? '' : ' hidden') + '>';
              }
              return;
            }
            html += '<button type="button" class="nj-sh__opt nj-sh__wty-opt' + (o.selected ? ' on' : '') + '" data-nj-sh-wty="' + escHtml(o.key) + '" aria-pressed="' + (o.selected ? 'true' : 'false') + '">' +
              '<span class="nj-sh__wty-ico" aria-hidden="true">' + shield + '</span>' +
              '<span class="nj-sh__wty-copy">' +
                '<strong>' + escHtml(o.label) + (o.pill ? ' <em class="nj-sh__wty-pill is-total">' + escHtml(o.pill) + '</em>' : '') + '</strong>' +
                '<small>' + escHtml(o.desc) + '</small>' +
                '<b class="nj-sh__wty-price">' + escHtml(o.priceText.replace('+', '+ ')) + '</b>' +
              '</span>' +
              '<span class="nj-sh__wty-add">' + (o.selected ? 'Added' : 'Add') + '</span>' +
            '</button>';
          });
          html += (wMenu ? '</div>' : '') + '</div>';
          var policyLink = g.querySelector('.nj-addon-card__link');
          if (policyLink) {
            html += '<a class="nj-sh__wty-policy" href="' + escHtml(policyLink.getAttribute('href')) + '" target="_blank" rel="noopener">View warranty policy</a>';
          }
          html += '</div>';
          return;
        }
        html += '<div class="nj-sh__list' + (cur >= 0 ? ' is-single' : '') + '">';
        [].forEach.call(g.querySelectorAll('.variant-option'), function (li, li_i) {
          if (li.classList.contains('hidden') || li.classList.contains('nj-sd-addon-value')) return; /* microSD cards are offered in their own add-on box */
          var inp = li.querySelector('input'), lab = li.querySelector('label');
          if (!lab) return;
          var d = lab.querySelector('.nj-bb-delta'), dt = d ? clean(d.textContent) : '';
          var nm = clean(lab.textContent.replace(dt, '')).replace(/\s*[+\u2212-]\s*₹\s*[0-9,]+\s*$/, '');
          var off = !inp || li.classList.contains('nj-bb-cond-off') || inp.classList.contains('not-available') || inp.disabled;
          var on = inp && (inp.checked || li.classList.contains('nj-sd-base-on'));
          html += '<button type="button" class="nj-sh__opt' + (on ? ' on' : '') + (off ? ' off' : '') + '" data-g="' + gi + '" data-i="' + li_i + '"><span>' + nm + '</span>' + (on ? '<i>Selected</i>' : (dt ? '<i>' + dt + '</i>' : '')) + '</button>';
        });
        html += '</div>';
      });
      var note = box.querySelector('.nj-bb-cond-note');
      if (note && (cur < 0 || /condition/i.test(gname(gs[cur] || box)))) html += '<p class="nj-sh__note">' + clean(note.textContent) + '</p>';
      body.innerHTML = html;
    }
    function sync() {
      var p = document.querySelector('.product-price.nj-bb-top .nj-pdp-a-price__now');
      var e = document.querySelector('.product-price.nj-bb-top .emi-strip [data-emi-from]');
      sh.querySelector('[data-nj-sh-price]').textContent = p ? p.textContent.trim() : '';
      sh.querySelector('[data-nj-sh-emi]').textContent = e ? 'or ' + e.textContent.trim() + '/mo' : '';
    }
    body.addEventListener('click', function (e) {
      if (e.target.closest('[data-nj-sh-wty-toggle]')) {
        window.NJProductAddons.setWarrantyMenu(!window.NJProductAddons.getWarrantyMenu().open);
        render();
        return;
      }
      var wb = e.target.closest('[data-nj-sh-wty]');
      if (wb) {
        var wk = wb.classList.contains('on') ? 'none' : wb.getAttribute('data-nj-sh-wty'); /* tap again to remove */
        if (window.NJProductAddons && typeof window.NJProductAddons.selectWarrantyKey === 'function') {
          window.NJProductAddons.selectWarrantyKey(wk);
        }
        render();
        sync();
        return;
      }
      var b = e.target.closest('.nj-sh__opt'); if (!b || b.classList.contains('on')) return;
      var g = groups()[+b.getAttribute('data-g')]; if (!g) return;
      var li = g.querySelectorAll('.variant-option')[+b.getAttribute('data-i')];
      var lab = li && li.querySelector('label'); if (lab) lab.click();
      setTimeout(function () { render(); sync(); }, 350); setTimeout(function () { render(); sync(); }, 1200);
    });
    function open(idx) {
      cur = idx;
      var gs = groups();
      /* tapping the Warranty chip opens the plans straight away */
      if (idx >= 0 && gs[idx] && gname(gs[idx]) === 'Warranty' && window.NJProductAddons && window.NJProductAddons.setWarrantyMenu) window.NJProductAddons.setWarrantyMenu(true);
      sh.querySelector('[data-nj-sh-title]').textContent = (idx >= 0 && gs[idx] && gname(gs[idx])) ? 'Choose ' + gname(gs[idx]) : 'Build your laptop';
      render(); sync(); clearInterval(timer); timer = setInterval(sync, 600);
      document.documentElement.classList.add('nj-sh-lock');
      document.body.classList.add('nj-sh-lock');
      if (openRaf) cancelAnimationFrame(openRaf);
      openRaf = requestAnimationFrame(function () {
        openRaf = null;
        back.classList.add('on');
        sh.classList.add('on');
      });
    }
    function close() {
      if (openRaf) { cancelAnimationFrame(openRaf); openRaf = null; }
      back.classList.remove('on');
      sh.classList.remove('on');
      [].forEach.call(document.querySelectorAll('.nj-sh.on, .nj-sh-back.on'), function (el) { el.classList.remove('on'); });
      document.documentElement.classList.remove('nj-sh-lock');
      document.body.classList.remove('nj-sh-lock');
      clearInterval(timer);
      timer = null;
      if (window.NJProductAddons && typeof window.NJProductAddons.sync === 'function') {
        try { window.NJProductAddons.sync(); } catch (err) {}
      }
      document.dispatchEvent(new CustomEvent('nj:sheet-closed'));
    }
    sum.addEventListener('click', function (e) {
      if (!MQ.matches) return;
      e.stopImmediatePropagation(); e.preventDefault();
      var pill = e.target.closest('.nj-cfg-pill'), idx = -1;
      if (pill) idx = [].indexOf.call(pill.parentNode.children, pill);
      open(idx);
    }, true);
    back.addEventListener('click', function (e) { e.preventDefault(); close(); });
    sh.addEventListener('click', function (e) {
      if (e.target.closest('.nj-sh__ok, .nj-sh__x')) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    }, true);
    var okBtn = sh.querySelector('.nj-sh__ok');
    if (okBtn) {
      var okTouchMoved = false;
      okBtn.addEventListener('touchstart', function () { okTouchMoved = false; }, { passive: true });
      okBtn.addEventListener('touchmove', function () { okTouchMoved = true; }, { passive: true });
      okBtn.addEventListener('touchend', function (e) {
        if (okTouchMoved) return;
        e.preventDefault();
        e.stopPropagation();
        close();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sh.classList.contains('on')) close();
    });
    var y0 = null;
    sh.addEventListener('touchstart', function (e) { if (e.target.closest('.nj-sh__grab,.nj-sh__hd')) y0 = e.touches[0].clientY; }, { passive: true });
    sh.addEventListener('touchend', function (e) { if (y0 !== null && e.changedTouches[0].clientY - y0 > 60) close(); y0 = null; });
  }
  function moveDelivery(tries) {
    var q = document.querySelector('.product-content-wrapper > .product-quantity-wrapper');
    var d = document.querySelector('.product-content-wrapper > .shopify-app-block:has(.clickpost-edd__container)') || (document.querySelector('.clickpost-edd__container') && document.querySelector('.clickpost-edd__container').closest('.product-content-wrapper > *'));
    if (!q || !d) { if (tries < 20) setTimeout(function () { moveDelivery(tries + 1); }, 500); return; }
    if (q.nextElementSibling !== d) q.parentNode.insertBefore(d, q.nextSibling);
  }
  function deliveryText() {
    var c = document.querySelector('.clickpost-edd__container');
    if (!c || c.__njDl) return; c.__njDl = 1;
    var RX = /Delivery between\s*(\d+)\s*(?:st|nd|rd|th)?\s*(?:([A-Za-z]{3})[a-z]*)?\s*and\s*(\d+)\s*(?:st|nd|rd|th)?\s*([A-Za-z]{3})/i;
    function smallest(test) {
      var best = null;
      [].forEach.call(c.querySelectorAll('.response, .response *'), function (el) {
        if (el.tagName === 'IMG' || el.tagName === 'svg') return;
        if (test(el.textContent.replace(/\s+/g, ' '))) { if (!best || best.contains(el)) best = el; }
      });
      return best;
    }
    function fix() {
      [].forEach.call(c.querySelectorAll('.response'), function (r) { r.style.display = ''; r.style.display = (r.innerText || '').replace(/\s+/g, '') ? '' : 'none'; });
      var d = smallest(function (t) { return RX.test(t); });
      if (d) { var m = d.textContent.replace(/\s+/g, ' ').match(RX); d.textContent = 'Delivery by ' + m[1] + (m[2] && m[2].toLowerCase() !== m[4].toLowerCase() ? ' ' + m[2] : '') + '–' + m[3] + ' ' + m[4]; }
      var k = smallest(function (t) { return /Cash on delivery\s*available/i.test(t); });
      if (k) k.textContent = k.textContent.replace(/Cash on delivery\s*available/i, 'COD available');
    }
    if (window.MutationObserver) new MutationObserver(function () { setTimeout(fix, 50); }).observe(c, { childList: true, subtree: true, characterData: true });
    fix();
  }
  function init() { imgActions(0); moveDelivery(0); slider(); setTimeout(deliveryText, 800); setTimeout(deliveryText, 3000); if (!MQ.matches) return; stickyBar(); setTimeout(stickyBar, 600); setTimeout(sheet, 700); }
  if (MQ.addEventListener) MQ.addEventListener('change', init); else if (MQ.addListener) MQ.addListener(init);
  window.addEventListener('resize', function () { clearTimeout(window.__njRz); window.__njRz = setTimeout(init, 300); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
