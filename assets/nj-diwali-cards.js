/* NewJaisa product cards — Diwali (27 Oct 2026 experiment).
   Decorates the shared main collection card (snippets/collection-card-grid.liquid) wherever it appears: collection,
   search, home, product and Diwali pages. Loaded by snippets/nj-card-assets.liquid and the collection/search
   loader sections. Each card gets gold brackets on its top corners, and its photo area gets a diya on both top
   corners and a gold hover shine. Cards re-rendered by filters, sorting, tabs or carousels are decorated as they appear. */
(function () {
  'use strict';

  if (window.__njDiwaliCards) return;
  window.__njDiwaliCards = true;

  var DIYA = '<svg viewBox="0 0 64 52" aria-hidden="true" focusable="false"><g class="nj-col-diya__flame"><path d="M32 2c6 9 8 14 8 18a8 8 0 01-16 0c0-4 2-9 8-18z" fill="#ffae2b"/><path d="M32 11c3 5 4 7.5 4 9.5a4 4 0 01-8 0c0-2 1-4.5 4-9.5z" fill="#fff1b8"/></g><path d="M4 30h56c-2.5 11-13 18-28 18S6.5 41 4 30z" fill="#b8452b"/><path d="M4 30h56c-.6 2.6-1.6 4.8-3 6.8H7c-1.4-2-2.4-4.2-3-6.8z" fill="#e9a33f"/><path d="M14 40h36" stroke="#f6d37a" stroke-width="1.6" stroke-linecap="round" opacity=".7"/></svg>';

  function span(className, html) {
    var el = document.createElement('span');
    el.className = className;
    el.setAttribute('aria-hidden', 'true');
    if (html) el.innerHTML = html;
    return el;
  }

  function decorate(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('.nj-card'), function (card) {
      if (card.querySelector(':scope > .nj-col-corner')) return;
      // Top corners only: the Add to cart button runs close to the bottom edge.
      ['tl', 'tr'].forEach(function (pos) {
        card.appendChild(span('nj-col-corner nj-col-corner--' + pos));
      });
      var media = card.querySelector('.nj-card__media');
      if (!media) return;
      media.appendChild(span('nj-col-shine'));
      media.appendChild(span('nj-col-diya nj-col-diya--l', DIYA));
      media.appendChild(span('nj-col-diya nj-col-diya--r', DIYA));
    });
  }

  // Equal cards: cards that sit side by side (one carousel, or one grid row) get the same height for each part,
  // so a product without reviews, pills or a shipping line keeps that space and everything lines up.
  // A part missing from a card gets an empty spacer in its place.
  var PARTS = ['.nj-card__title', '.nj-card__rating', '.nj-card__specs', '.nj-card__price-row', '.nj-card__emi', '.nj-card__configs', '.nj-card__meta-row'];
  var SLIDERS = '.flickity-slider, .swiper-wrapper, .slick-track';

  function partsOf(card) {
    var body = card.querySelector('.nj-card__body');
    if (!body) return null;
    var cta = body.querySelector(':scope > .nj-card__cta');
    var list = [];
    for (var i = PARTS.length - 1; i >= 0; i--) {
      var el = body.querySelector(':scope > ' + PARTS[i]) || body.querySelector(':scope > .nj-eq-ph--' + i);
      if (!el) {
        el = document.createElement('div');
        el.className = 'nj-eq-ph nj-eq-ph--' + i;
        el.setAttribute('aria-hidden', 'true');
        body.insertBefore(el, list[i + 1] || cta);
      }
      list[i] = el;
    }
    return list;
  }

  function equalize() {
    var groups = [];
    var byBox = new Map();
    Array.prototype.forEach.call(document.querySelectorAll('body [id^="shopify-section-template--"] .nj-card'), function (card) {
      if (!card.offsetWidth) return;
      var item = card.closest('.nj-card-item') || card;
      var slider = item.closest(SLIDERS);
      var box = slider || (item.parentElement && item.parentElement.parentElement) || document.body;
      // A carousel is one row; a grid is grouped by row.
      var row = slider ? 0 : Math.round(item.getBoundingClientRect().top / 8);
      var rows = byBox.get(box);
      if (!rows) { rows = {}; byBox.set(box, rows); }
      if (!rows[row]) { rows[row] = { box: box, cards: [] }; groups.push(rows[row]); }
      rows[row].cards.push(card);
    });

    groups.forEach(function (g) {
      if (g.cards.length < 2) return;
      var rows = g.cards.map(function (card) {
        card.style.minHeight = '';
        var parts = partsOf(card);
        if (parts) parts.forEach(function (el) { el.style.minHeight = ''; el.style.display = ''; });
        return parts;
      });
      for (var i = 0; i < PARTS.length; i++) {
        var max = 0;
        rows.forEach(function (parts) { if (parts) max = Math.max(max, parts[i].offsetHeight); });
        rows.forEach(function (parts) {
          if (!parts) return;
          // Spacers stay out of the layout when no card in the row has that part.
          if (max) parts[i].style.minHeight = max + 'px';
          else if (parts[i].classList.contains('nj-eq-ph')) parts[i].style.display = 'none';
        });
      }
      var tallest = 0;
      g.cards.forEach(function (card) { tallest = Math.max(tallest, card.offsetHeight); });
      g.cards.forEach(function (card) { card.style.minHeight = tallest + 'px'; });

      // Let the carousel grow to the new card height.
      var flick = g.box.closest('.flickity-enabled');
      if (flick) {
        var api = window.Flickity && window.Flickity.data && window.Flickity.data(flick);
        if (api && api.resize) api.resize();
        else {
          var viewport = flick.querySelector('.flickity-viewport');
          var slide = g.cards[0].closest('.flickity-slider > *');
          if (viewport && slide) viewport.style.height = slide.offsetHeight + 'px';
        }
      }
    });
  }

  var eqTimer = null;
  function queueEqualize(delay) {
    clearTimeout(eqTimer);
    eqTimer = setTimeout(equalize, delay || 150);
  }

  function init() {
    decorate(document);
    queueEqualize(300);
    var main = document.querySelector('main') || document.body;
    var pending = false;
    new MutationObserver(function (list) {
      if (pending) return;
      for (var i = 0; i < list.length; i++) {
        var added = list[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          // Our own spacers and decorations don't need another pass.
          if (added[j].nodeType === 1 && !/\bnj-(eq-ph|col-)/.test(added[j].getAttribute('class') || '')) {
            pending = true;
            setTimeout(function () { pending = false; decorate(document); queueEqualize(); }, 80);
            return;
          }
        }
      }
    }).observe(main, { childList: true, subtree: true });
    window.addEventListener('load', function () { queueEqualize(); });
    window.addEventListener('resize', function () { queueEqualize(200); });
    // Tabs and carousel arrows can reveal cards that were hidden when we measured.
    document.addEventListener('click', function () { queueEqualize(250); }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
