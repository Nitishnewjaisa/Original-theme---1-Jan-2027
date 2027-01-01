/* NewJaisa collection and search pages — Diwali (27 Oct 2026 experiment).
   Loaded only by the "NJ Collection Diwali" (templates/collection.json) and "NJ Search Diwali"
   (templates/search.json) Custom Liquid sections.
   Each product card gets gold brackets on its top corners, and its photo area gets a diya on both top corners and a gold hover
   shine. Cards are re-rendered when filters, sorting or pages change, so new cards are decorated as they appear. */
(function () {
  'use strict';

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

  function init() {
    decorate(document);
    var main = document.querySelector('main') || document.body;
    var pending = false;
    new MutationObserver(function (list) {
      if (pending) return;
      for (var i = 0; i < list.length; i++) {
        if (list[i].addedNodes.length) {
          pending = true;
          setTimeout(function () { pending = false; decorate(document); }, 80);
          return;
        }
      }
    }).observe(main, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
