/* ================================================================
   NewJaisa — College Laptop Landing Pages
   File    : assets/college-landing.js
   Scope   : FAQ accordion toggle only — no global conflicts
   ================================================================ */

(function () {
  'use strict';

  function njcInitFAQ() {
    var faqRoot = document.getElementById('njc-faq');
    if (!faqRoot) return;

    var items = faqRoot.querySelectorAll('.njc-faq-item');

    items.forEach(function (item) {
      var btn = item.querySelector('.njc-faq-q');
      if (!btn) return;

      btn.addEventListener('click', function () {
        var isOpen = item.getAttribute('data-open') === 'true';

        /* Close all other items (accordion behaviour) */
        items.forEach(function (other) {
          other.setAttribute('data-open', 'false');
          var otherBtn = other.querySelector('.njc-faq-q');
          if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
        });

        /* Toggle current item */
        if (!isOpen) {
          item.setAttribute('data-open', 'true');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', njcInitFAQ);
  } else {
    njcInitFAQ();
  }
})();
