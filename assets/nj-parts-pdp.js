/* Parts & Accessories PDP only (sections/main-product-parts.liquid).
   Cart, Buy Now, price, variant and quantity logic all stay in theme.js / cart.js / nj-qty-limit.js.
   This file only keeps the parts-specific labels in step and runs the offer coupon / countdown. */
(function () {
  var root = document.querySelector("[data-nj-parts]");
  if (!root) return;

  var variants = {};
  var dataEl = root.querySelector("[data-nj-parts-variants]");
  try { variants = JSON.parse(dataEl.textContent); } catch (e) {}

  var shownVariant = null;
  function syncVariant(id) {
    var v = variants[id];
    if (!v || id === shownVariant) return;
    var firstRun = shownVariant === null;
    shownVariant = id;
    if (v.grade) {
      root.querySelectorAll("[data-nj-parts-grade]").forEach(function (el) { el.textContent = v.grade; });
    }
    root.querySelectorAll("[data-nj-parts-soldout]").forEach(function (el) { el.hidden = v.available; });
    if (!firstRun && v.media) {
      var thumb = root.querySelector('[data-nj-parts-thumb="' + v.media + '"]');
      if (thumb) thumb.click();
    }
  }
  var idInput = root.querySelector('form[action*="/cart/add"] input[name="id"]');
  if (idInput) syncVariant(String(idInput.value));
  /* theme.js fires "change" on [name="id"] after every variant switch. */
  root.addEventListener("change", function (e) {
    if (e.target.name === "id") syncVariant(String(e.target.value));
  });

  /* + / - work as soon as this file runs. cart.js binds them only after all theme scripts load, so early taps were lost.
     Handled in the capture phase and stopped there, so cart.js never counts the same tap twice. */
  var formQty = root.querySelector('.pdp-action-wrapper [name="quantity"]');
  root.addEventListener("click", function (e) {
    var step = e.target.closest("[data-quantity-increment], [data-quantity-decrement]");
    if (!step) return;
    var input = step.closest("[data-quantity-wrapper]").querySelector("[data-desktop-quantity]");
    if (!input) return;
    e.preventDefault();
    e.stopPropagation();
    var next = (parseInt(input.value, 10) || 1) + (step.hasAttribute("data-quantity-increment") ? 1 : -1);
    if (next < 1) return;
    if (window.NJQtyLimit) {
      if (!window.NJQtyLimit.checkQuantity(input, next)) return;
    } else if (formQty && formQty.max && next > parseInt(formQty.max, 10)) {
      return;
    }
    input.value = next;
    if (formQty) formQty.value = next;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);

  /* Phone bar: price for the chosen quantity and item count, like the default PDP's bar */
  var actions = root.querySelector(".pdp-action-wrapper");
  var qtyInput = root.querySelector("[data-desktop-quantity]");
  if (actions && qtyInput && idInput) {
    var bar = document.createElement("div");
    bar.className = "nj-parts-bar";
    bar.innerHTML = "<b></b><span></span>";
    actions.insertBefore(bar, actions.firstChild);
    var syncBar = function () {
      var v = variants[String(idInput.value)];
      if (!v) return;
      var qty = Math.max(parseInt(qtyInput.value, 10) || 1, 1);
      bar.firstChild.textContent = "\u20B9" + ((v.price * qty) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
      bar.lastChild.textContent = qty + (qty === 1 ? " item selected" : " items selected");
    };
    var later = function () { setTimeout(syncBar, 60); };
    ["click", "input", "change"].forEach(function (type) { root.addEventListener(type, later); });
    syncBar();

    /* The wishlist app puts its heart in the bar on phones; keep it next to the title instead. */
    var titleRow = root.querySelector("[data-product-title-row]");
    var phone = window.matchMedia("(max-width: 768px)");
    var placeHeart = function () {
      var heart = actions.querySelector(".nm-portal");
      if (phone.matches && heart && titleRow && !titleRow.querySelector(".nm-portal")) titleRow.appendChild(heart);
    };
    placeHeart();
    new MutationObserver(placeHeart).observe(actions, { childList: true });
  }

  root.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-nj-parts-copy]");
    if (!btn || !navigator.clipboard) return;
    navigator.clipboard.writeText(btn.getAttribute("data-nj-parts-copy")).then(function () {
      var label = btn.querySelector("[data-nj-parts-copy-label]");
      label.textContent = "Copied";
      setTimeout(function () { label.textContent = "Copy"; }, 1800);
    }, function () {});
  });

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function tick() {
    var pending = 0;
    root.querySelectorAll("[data-nj-parts-offer-end]").forEach(function (offer) {
      var left = parseInt(offer.getAttribute("data-nj-parts-offer-end"), 10) - Math.floor(Date.now() / 1000);
      if (left <= 0) { offer.remove(); return; }
      pending += 1;
      var out = offer.querySelector("[data-nj-parts-timer]");
      if (!out) return;
      var d = Math.floor(left / 86400);
      out.textContent = (d ? d + "d " : "") + pad(Math.floor((left % 86400) / 3600)) + ":" + pad(Math.floor((left % 3600) / 60)) + ":" + pad(left % 60);
    });
    var box = root.querySelector("[data-nj-parts-offers]");
    if (box && !box.querySelector(".nj-parts-offer")) box.remove();
    return pending;
  }
  if (tick()) {
    var timer = setInterval(function () { if (!tick()) clearInterval(timer); }, 1000);
  }
})();
