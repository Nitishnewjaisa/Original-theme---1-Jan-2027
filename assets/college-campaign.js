/* ================================================================
   NewJaisa — College Student Campaign
   File    : assets/college-campaign.js
   Purpose : Scroll-reveal animations, slideshow carousel, FAQ
             accordion (legacy), coupon copy (legacy).
   Scope   : Self-contained, no external dependencies.
   ================================================================ */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    initScrollReveal();
    initSlideshow();
    initFaqAccordion();
    initCouponCopy();
  });

  function initScrollReveal() {
    var items = document.querySelectorAll('.ncp-page [data-ncp-animate]');
    if (!items.length) return;

    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('ncp-in-view'); });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry, i) {
        if (entry.isIntersecting) {
          setTimeout(function () {
            entry.target.classList.add('ncp-in-view');
          }, (i % 4) * 80);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

    items.forEach(function (el) { observer.observe(el); });
  }

  function initSlideshow() {
    var roots = document.querySelectorAll('.ncp-page [data-ncp-slideshow]');
    roots.forEach(function (root) {
      var track = root.querySelector('[data-ncp-slideshow-track]');
      var slides = Array.prototype.slice.call(root.querySelectorAll('[data-ncp-slide]'));
      var dots = Array.prototype.slice.call(root.querySelectorAll('[data-ncp-slideshow-dot]'));
      var prevBtn = root.querySelector('[data-ncp-slideshow-prev]');
      var nextBtn = root.querySelector('[data-ncp-slideshow-next]');
      if (!track || !slides.length) return;

      var index = 0;
      var autoplay = root.getAttribute('data-autoplay') === 'true';
      var delay = parseInt(root.getAttribute('data-delay'), 10) || 5000;
      var timer = null;
      var scrollTimeout = null;

      function updateDots() {
        dots.forEach(function (d, di) { d.classList.toggle('is-active', di === index); });
      }

      function goTo(i) {
        index = (i + slides.length) % slides.length;
        track.scrollTo({ left: slides[index].offsetLeft, behavior: 'smooth' });
        updateDots();
      }

      function next() { goTo(index + 1); }
      function prev() { goTo(index - 1); }

      function restart() {
        if (!autoplay || slides.length < 2) return;
        clearInterval(timer);
        timer = setInterval(next, delay);
      }

      if (nextBtn) nextBtn.addEventListener('click', function () { next(); restart(); });
      if (prevBtn) prevBtn.addEventListener('click', function () { prev(); restart(); });
      dots.forEach(function (d, di) {
        d.addEventListener('click', function () { goTo(di); restart(); });
      });

      track.addEventListener('scroll', function () {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(function () {
          var closest = 0, min = Infinity;
          slides.forEach(function (s, si) {
            var diff = Math.abs(s.offsetLeft - track.scrollLeft);
            if (diff < min) { min = diff; closest = si; }
          });
          index = closest;
          updateDots();
        }, 120);
      });

      root.addEventListener('mouseenter', function () { clearInterval(timer); });
      root.addEventListener('mouseleave', restart);

      restart();
    });
  }

  function initFaqAccordion() {
    var faqItems = document.querySelectorAll('.ncp-page [data-ncp-faq-item]');
    faqItems.forEach(function (item) {
      var toggle = item.querySelector('[data-ncp-faq-toggle]');
      if (!toggle) return;
      toggle.addEventListener('click', function () {
        var isOpen = item.getAttribute('data-open') === 'true';
        faqItems.forEach(function (other) {
          other.setAttribute('data-open', 'false');
          var otherToggle = other.querySelector('[data-ncp-faq-toggle]');
          if (otherToggle) otherToggle.setAttribute('aria-expanded', 'false');
        });
        if (!isOpen) {
          item.setAttribute('data-open', 'true');
          toggle.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  function initCouponCopy() {
    var buttons = document.querySelectorAll('.ncp-page [data-ncp-coupon-copy]');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var code = btn.getAttribute('data-code');
        if (!code) return;
        var restore = btn.textContent;

        function done(ok) {
          btn.textContent = ok ? 'Copied!' : 'Copy failed';
          setTimeout(function () { btn.textContent = restore; }, 1800);
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(function () { done(true); }, function () { done(false); });
        } else {
          try {
            var ta = document.createElement('textarea');
            ta.value = code;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            done(true);
          } catch (e) {
            done(false);
          }
        }
      });
    });
  }
})();
