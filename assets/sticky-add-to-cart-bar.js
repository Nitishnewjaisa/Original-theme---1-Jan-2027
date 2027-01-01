(function () {
  "use strict";

  function formatMoney(cents) {
    var rupees = Math.round(cents / 100);
    try {
      return "₹" + rupees.toLocaleString("en-IN");
    } catch (e) {
      return "₹" + rupees;
    }
  }

  function withWidth(src, width) {
    if (!src) return src;
    return src + (src.indexOf("?") > -1 ? "&" : "?") + "width=" + width;
  }

  function initStickyAtcBar() {
    var bar = document.querySelector("[data-sticky-atc-bar]");
    if (!bar) return;

    var formId = bar.getAttribute("data-formid");
    var wrapper = document.querySelector("[data-main-product-form-wrapper]");

    var footer = document.querySelector("footer, .footer");
    var ticking = false;
    var lastShown = null;

    // Keep this in sync with the max-width: 1199px rule in the stylesheet.
    var desktop = window.matchMedia("(min-width: 1200px)");

    function evaluateVisibility() {
      ticking = false;

      if (!desktop.matches) {
        if (lastShown !== false) {
          lastShown = false;
          bar.classList.remove("is-visible");
          document.body.classList.remove("sticky-atc-bar-visible");
        }
        return;
      }

      var nearFooter = footer
        ? footer.getBoundingClientRect().top <= window.innerHeight * 0.75
        : false;
      var show = !nearFooter;

      if (show) {
        var height = Math.ceil(bar.getBoundingClientRect().height);
        if (height) {
          document.documentElement.style.setProperty(
            "--sticky-atc-bar-h",
            height + "px"
          );
        }
      }

      if (show === lastShown) return;
      lastShown = show;

      bar.classList.toggle("is-visible", show);
      document.body.classList.toggle("sticky-atc-bar-visible", show);
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(evaluateVisibility);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    if (desktop.addEventListener) {
      desktop.addEventListener("change", onScroll);
    } else if (desktop.addListener) {
      desktop.addListener(onScroll);
    }
    evaluateVisibility();

    var variants = [];
    var variantScript =
      wrapper && wrapper.querySelector("script[data-product-variants]");
    if (variantScript) {
      try {
        variants = JSON.parse(variantScript.textContent) || [];
      } catch (e) {
        variants = [];
      }
    }

    var idInput =
      wrapper &&
      wrapper.querySelector('form[data-type="add-to-cart-form"] input[name="id"]');

    var elVariant = bar.querySelector("[data-sticky-atc-variant]");
    var elNow = bar.querySelector("[data-sticky-atc-price-current]");
    var elWas = bar.querySelector("[data-sticky-atc-price-compare]");
    var elOff = bar.querySelector("[data-sticky-atc-price-off]");
    var elPromo = bar.querySelector("[data-sticky-atc-promo]");
    var elImg = bar.querySelector("[data-sticky-atc-image]");
    var stickyAdd = bar.querySelector("[data-sticky-atc-add-to-cart]");
    var stickyBuy = bar.querySelector("[data-sticky-atc-buy-now]");

    var lastVariantId = idInput ? parseInt(idInput.value, 10) || null : null;

    function mainAddButton() {
      var desktopBtn = document.getElementById("AddToCart-" + formId);
      var mobileBtn = document.getElementById("AddToCart-mobile-" + formId);
      if (desktopBtn && desktopBtn.offsetParent !== null) return desktopBtn;
      if (mobileBtn && mobileBtn.offsetParent !== null) return mobileBtn;
      return desktopBtn || mobileBtn;
    }

    function syncCta() {
      var main = mainAddButton();
      if (!main || !stickyAdd) return;

      var label = (main.textContent || "").trim();
      if (label) stickyAdd.textContent = label;

      stickyAdd.disabled = !!main.disabled;
      if (stickyBuy) stickyBuy.classList.toggle("is-hidden", !!main.disabled);
    }

    function syncVariant() {
      syncCta();

      if (!idInput || !variants.length) return;

      var id = parseInt(idInput.value, 10);
      if (!id || id === lastVariantId) return;

      var variant = null;
      for (var i = 0; i < variants.length; i++) {
        if (variants[i].id === id) {
          variant = variants[i];
          break;
        }
      }
      if (!variant) return;
      lastVariantId = id;

      if (elVariant && variant.title && variant.title !== "Default Title") {
        elVariant.textContent = variant.title.split(" / ").join(" · ");
      }

      if (elNow) elNow.textContent = formatMoney(variant.price);

      var discounted =
        variant.compare_at_price && variant.compare_at_price > variant.price;

      if (elWas) {
        elWas.textContent = discounted ? formatMoney(variant.compare_at_price) : "";
        elWas.classList.toggle("is-hidden", !discounted);
      }

      if (elOff) {
        elOff.textContent = discounted
          ? Math.round(
              ((variant.compare_at_price - variant.price) * 100) /
                variant.compare_at_price
            ) + "% OFF"
          : "";
        elOff.classList.toggle("is-hidden", !discounted);
      }

      if (elPromo) {
        elPromo.classList.toggle("is-hidden", !!discounted);
      }

      if (elImg && variant.featured_image && variant.featured_image.src) {
        elImg.src = withWidth(variant.featured_image.src, 120);
      }
    }

    var syncTimer = null;
    function scheduleSync() {
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(syncVariant, 120);
    }

    if (wrapper) {
      if ("MutationObserver" in window) {
        new MutationObserver(scheduleSync).observe(wrapper, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ["value", "class", "disabled"],
        });
      }
      wrapper.addEventListener("change", scheduleSync);
      wrapper.addEventListener("click", scheduleSync);
    }

    if (stickyAdd && formId) {
      stickyAdd.addEventListener("click", function () {
        var target = mainAddButton();
        if (target && !target.disabled) target.click();
      });
    }

    if (stickyBuy) {
      stickyBuy.addEventListener("click", function () {
        if (typeof window.clickBreezeButton_productPage === "function") {
          window.clickBreezeButton_productPage("product_page");
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initStickyAtcBar);
  } else {
    initStickyAtcBar();
  }

  window.StickyAddToCartBar = { init: initStickyAtcBar };
})();