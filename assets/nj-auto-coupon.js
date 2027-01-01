/* nj-auto-coupon.js - New Year Dhamaka Sale
   21 Dec 2026: NO LONGER AUTO-APPLIES. The sale code is applied only after the shopper taps
   "Apply" in the offer box (.njcp-apply-btn). Once they have, it keeps the code with them:
   1. GET /discount/<CODE> once per session, so "Buy it now" (dynamic checkout, skips the cart) gets it.
   2. After every Add to cart the code is written to the cart (POST /cart/update.js { discount }),
      keeping any other codes already there.
   Tapping "Remove" stops all of this until they tap Apply again.
   Shoppers who never tap Apply: no requests, nothing applied.
   Code and dates come from data attributes (Theme settings > NJ Clearance Sale). */
(function () {
  'use strict';
  var me = document.currentScript || document.querySelector('script[src*="nj-auto-coupon"]');
  if (!me) return;
  var CODE = (me.getAttribute('data-code') || '').trim();
  var START = Date.parse(me.getAttribute('data-start') || '');
  var END = Date.parse(me.getAttribute('data-end') || '');
  var now = Date.now();
  if (!CODE || (END && now > END) || (START && now < START)) return;
  var USER_KEY = 'nj_coupon_user_applied', SESSION_KEY = 'nj_auto_coupon_' + CODE;
  var root = (window.Shopify && Shopify.routes && Shopify.routes.root) || '/';

  function userApplied() { try { return localStorage.getItem(USER_KEY) === CODE; } catch (e) { return false; } }
  function setUserApplied(on) {
    try {
      if (on) localStorage.setItem(USER_KEY, CODE);
      else { localStorage.removeItem(USER_KEY); sessionStorage.removeItem(SESSION_KEY); }
    } catch (e) {}
  }

  function rememberForCheckout() {
    if (!userApplied()) return;
    try { if (sessionStorage.getItem(SESSION_KEY) === '1') return; } catch (e) {}
    fetch(root + 'discount/' + encodeURIComponent(CODE) + '?redirect=' + encodeURIComponent(root + 'cart.js'), { credentials: 'same-origin' })
      .then(function () { try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {} })
      .catch(function () {});
  }
  function codesOf(cart) {
    var out = [];
    ((cart && cart.discount_codes) || []).forEach(function (d) { if (d && d.code) out.push(d.code); });
    return out;
  }
  function applyToCart() {
    if (!userApplied()) return;
    fetch(root + 'cart.js', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (cart) {
      if (!cart || !cart.item_count) return;
      var codes = codesOf(cart);
      if (codes.some(function (c) { return c.toUpperCase() === CODE.toUpperCase(); })) return;
      codes.push(CODE);
      return fetch(root + 'cart/update.js', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ discount: codes.join(',') })
      });
    }).catch(function () {});
  }

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f && f.action && /\/cart\/add/.test(f.action) && userApplied()) setTimeout(applyToCart, 1500);
  }, true);
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    if (t.closest('.njcp-remove-btn')) { setUserApplied(false); return; }
    if (t.closest('.njcp-apply-btn')) { setUserApplied(true); rememberForCheckout(); applyToCart(); return; }
    if (!userApplied()) return;
    if (t.closest('[name="add"], .product-form__submit, .add-to-cart, [data-add-to-cart]')) { setTimeout(applyToCart, 1500); setTimeout(applyToCart, 4000); }
    if (t.closest('.shopify-payment-button, shopify-buy-it-now-button, .shopify-payment-button__button')) rememberForCheckout();
  }, true);
  document.addEventListener('cart:updated', function () { setTimeout(applyToCart, 300); });
  if (userApplied()) rememberForCheckout();
})();
