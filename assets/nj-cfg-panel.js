/* 30 Nov 2026: PDP options as a "Build your laptop" card + Customise panel (bottom sheet on mobile).
   Reuses the theme's own option inputs, so variant switching, price and stock logic are unchanged. */
(function () {
  function txt(lab) {
    var c = lab.cloneNode(true);
    c.querySelectorAll('.nj-bb-delta,.nj-vp-addon').forEach(function (d) { d.remove(); });
    return c.textContent.replace(/\s+/g, ' ').trim();
  }
  function init() {
    var box = document.querySelector('.product_variant_options.nj-bb-bottom');
    if (!box || box.dataset.njCfg) return;
    box.dataset.njCfg = '1';
    var noun = /chromebook|laptop|macbook|notebook|latitude|thinkpad|probook|elitebook/i.test(document.title) ? 'laptop' : 'device';
    var sum = document.createElement('div');
    sum.className = 'nj-cfg-sum';
    sum.setAttribute('role', 'button');
    sum.tabIndex = 0;
    sum.innerHTML =
      '<div class="nj-cfg-sum__top"><span class="nj-cfg-sum__ico" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg></span>' +
      '<div><b>Build your ' + noun + '</b><span data-nj-cfg-hint>Choose memory and storage</span></div>' +
      '<span class="nj-cfg-sum__btn">Customise <span aria-hidden="true">›</span></span></div>' +
      '<div class="nj-cfg-sum__pills" data-nj-cfg-pills></div>';
    box.parentNode.insertBefore(sum, box);
    var back = document.createElement('div');
    back.className = 'nj-cfg-back';
    document.body.appendChild(back);
    var head = document.createElement('div');
    head.className = 'nj-cfg-head';
    head.innerHTML = '<span>Build your ' + noun + '</span><button type="button" class="nj-cfg-x" aria-label="Close">&times;</button>';
    box.insertBefore(head, box.firstChild);
    var done = document.createElement('button');
    done.type = 'button';
    done.className = 'nj-cfg-done';
    box.appendChild(done);
    box.classList.add('nj-cfg-closed');
    var saved = [];

    function update() {
      var pills = [], extra = 0;
      var orderedGroups = Array.prototype.slice.call(box.querySelectorAll('.product-selector-option')).filter(function (g) {
        return !g.classList.contains('nj-legacy-warranty-hidden') && g.getAttribute('data-nj-legacy-warranty-option') !== 'true' && !g.hidden;
      });
      function groupRank(g) {
        var t = g.querySelector('.variant-title');
        var label = (t ? t.textContent : '').toLowerCase();
        if (g.hasAttribute('data-nj-cfg-warranty-mount') || g.classList.contains('nj-wty-slot')) return 3;
        if (g.classList.contains('select-condition') || /condition/.test(label)) return 4;
        if (/memory|ram/.test(label)) return 1;
        if (/storage|hard disk|ssd|hdd/.test(label)) return 2;
        return 2.5;
      }
      orderedGroups.sort(function (a, b) { return groupRank(a) - groupRank(b); });
      orderedGroups.forEach(function (g) {
        if (g.hasAttribute('data-nj-cfg-warranty-mount') || g.classList.contains('nj-wty-slot')) {
          var wtyOpts = g.querySelectorAll('.nj-wty__opt').length;
          if (wtyOpts > 1) extra++;
          var wLabel = (window.NJProductAddons && typeof window.NJProductAddons.getWarrantySummaryLabel === 'function')
            ? window.NJProductAddons.getWarrantySummaryLabel()
            : 'Free 6 Months';
          pills.push('<span class="nj-cfg-pill" data-nj-pill-warranty="1"><em>Warranty</em>' + wLabel + '</span>');
          return;
        }
        var inp = g.querySelector('input[type=radio]:checked');
        var t = g.querySelector('.variant-title');
        var name = t ? (t.firstChild ? t.firstChild.textContent : t.textContent).replace(/\s+/g, ' ').trim() : '';
        var opts = g.querySelectorAll('.variant-option:not(.hidden):not(.nj-bb-cond-off) input[type=radio]').length;
        if (opts > 1) extra++;
        if (!inp) return;
        var lab = g.querySelector('label[for="' + inp.id + '"]') || inp.nextElementSibling;
        pills.push('<span class="nj-cfg-pill"><em>' + name + '</em>' + (lab ? txt(lab) : inp.value) + '</span>');
      });
      sum.querySelector('[data-nj-cfg-pills]').innerHTML = pills.join('');
      sum.querySelector('[data-nj-cfg-hint]').textContent = extra ? 'Choose memory, storage and warranty' : 'See the options for this ' + noun;
      var p = document.querySelector('.nj-pp [data-regular-price]');
      done.textContent = 'Done' + (p ? ' · ' + p.textContent.trim() : '');
    }
    function liftAncestors() {
      var el = box.parentElement;
      while (el && el !== document.body) {
        var cs = getComputedStyle(el);
        if (cs.transform !== 'none' || cs.filter !== 'none' || cs.zIndex !== 'auto' || cs.contain !== 'none' || cs.willChange !== 'auto' || cs.overflow !== 'visible') {
          saved.push([el, el.getAttribute('style')]);
          el.style.setProperty('transform', 'none', 'important');
          el.style.setProperty('filter', 'none', 'important');
          el.style.setProperty('contain', 'none', 'important');
          el.style.setProperty('will-change', 'auto', 'important');
          el.style.setProperty('overflow', 'visible', 'important');
          if (cs.position !== 'static') el.style.setProperty('z-index', '2147483000', 'important');
        }
        el = el.parentElement;
      }
    }
    function restore() { saved.forEach(function (s) { if (s[1] === null) s[0].removeAttribute('style'); else s[0].setAttribute('style', s[1]); }); saved = []; }
    function open() { box.classList.remove('nj-cfg-closed'); box.classList.add('nj-cfg-open'); sum.classList.add('is-open'); btnTxt.innerHTML = 'Hide options <span aria-hidden="true">⌃</span>'; update(); }
    function close() { box.classList.remove('nj-cfg-open'); box.classList.add('nj-cfg-closed'); sum.classList.remove('is-open'); btnTxt.innerHTML = 'Customise <span aria-hidden="true">›</span>'; update(); }
    var btnTxt = sum.querySelector('.nj-cfg-sum__btn');
    function toggle() { if (box.classList.contains('nj-cfg-open')) close(); else open(); }
    sum.addEventListener('click', toggle);
    sum.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    head.querySelector('.nj-cfg-x').addEventListener('click', close);
    done.addEventListener('click', close);
    back.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('nj-cfg-open')) close(); });
    box.addEventListener('change', function () { setTimeout(update, 80); });
    document.addEventListener('nj:warranty-changed', update);
    setInterval(update, 1000);
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
