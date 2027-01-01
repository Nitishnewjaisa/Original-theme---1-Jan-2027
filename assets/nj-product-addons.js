/* ==========================================================================
   NewJaisa Product Add-Ons & Dynamic Warranty Engine (Local Implementation)
   - Zero hardcoded business prices or catalog data.
   - Reads real Shopify catalog/metafield JSON from [data-nj-addons-data]
     (or separated local test fixture [data-nj-addons-test-data] when present).
   - Shared state & pricing logic across mobile and desktop.
   - Local cart payload builder prepared for Shopify /cart/add.js (_line_id,
     _addon_for, _addon_type) without firing remote Shopify requests here.
   ========================================================================== */
(function () {
  'use strict';

  var rupeesFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

  var WTY_SHIELD = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="currentColor" fill-opacity=".14"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/></svg>';
  var WTY_TICK = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

  function formatINR(paise) {
    var val = Math.round((Number(paise) || 0) / 100);
    return '₹' + rupeesFmt.format(val);
  }

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function normalizeBrand(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/\b(refurbished|india|inc|corp|technologies|limited|ltd)\b/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function isWarrantyOptionName(name) {
    var s = String(name || '').toLowerCase();
    return s.indexOf('warranty') > -1 || s.indexOf('wty') > -1;
  }

  function isBaseWarrantyValue(val) {
    var s = String(val || '').toLowerCase();
    if (/(1\s*y|2\s*y|3\s*y|12\s*m|18\s*m|24\s*m|36\s*m|extra|additional|extended)/i.test(s)) {
      return false;
    }
    return /(6\s*m|free|base|standard|default)/i.test(s);
  }

  function classifyWarrantyDurationKey(val) {
    var s = String(val || '').toLowerCase();
    if (/(2\s*y|24\s*m)/i.test(s)) return 'add_2y';
    if (/(1\s*y|12\s*m)/i.test(s)) return 'add_1y';
    if (/(6\s*m|extra\s*6)/i.test(s) && !isBaseWarrantyValue(s)) return 'add_6m';
    return null;
  }

  function parseJsonScript(root, selector) {
    var el = root.querySelector(selector);
    if (!el) return null;
    try {
      return JSON.parse(el.textContent);
    } catch (e) {
      return null;
    }
  }

  function initAddons(root) {
    if (!root || root.dataset.njAddonsInit === '1') return;
    root.dataset.njAddonsInit = '1';

    var data = parseJsonScript(root, 'script[data-nj-addons-data]');
    var testOverride = parseJsonScript(document, 'script[data-nj-addons-test-data]');
    if (testOverride && typeof testOverride === 'object') {
      data = Object.assign({}, data || {}, testOverride);
    }
    if (!data || !data.mainProduct) return;

    var scope = root.closest('[data-product-wrapper]') || document;
    var formId = root.getAttribute('data-form-id') || '';
    var mainProduct = data.mainProduct;
    var variants = Array.isArray(mainProduct.variants) ? mainProduct.variants : [];
    var optionNames = Array.isArray(mainProduct.options) ? mainProduct.options : [];
    var warrantyOptIdx = -1;
    for (var oi = 0; oi < optionNames.length; oi++) {
      if (isWarrantyOptionName(optionNames[oi])) {
        warrantyOptIdx = oi;
        break;
      }
    }

    var state = {
      mainVariant: variants[0] || null,
      quantity: 1,
      warrantyKey: 'none',
      selectedMonitor: null,     // item object or null
      selectedKbMouse: null,     // item object or null
      selectedAccessories: {}    // map of variantId -> item object (speakers & other accessories)
    };

    /* ---- Main Variant & Quantity Resolution ---- */
    function getSelectedVariantId() {
      var input =
        (formId && document.querySelector('#' + CSS.escape(formId) + ' [name="id"]')) ||
        scope.querySelector('form[action*="/cart/add"] [name="id"]');
      return input ? String(input.value) : '';
    }

    function getSelectedQuantity() {
      var inputs = scope.querySelectorAll('[data-quantity-input], input[name="quantity"]');
      for (var i = 0; i < inputs.length; i++) {
        if (inputs[i].offsetParent !== null) {
          var v = parseInt(inputs[i].value, 10);
          if (v > 0) return v;
        }
      }
      var fallback = scope.querySelector('input[name="quantity"]');
      var fv = fallback ? parseInt(fallback.value, 10) : 1;
      return fv > 0 ? fv : 1;
    }

    function resolveVariantById(vid) {
      for (var i = 0; i < variants.length; i++) {
        if (String(variants[i].id) === String(vid)) return variants[i];
      }
      return variants[0] || null;
    }

    /* Resolve canonical base (6-month free) variant matching non-warranty options */
    function resolveBaseVariantFor(variant) {
      if (!variant || warrantyOptIdx < 0) return variant;
      var matches = variants.filter(function (v) {
        if (!v || !Array.isArray(v.options)) return false;
        for (var i = 0; i < v.options.length; i++) {
          if (i === warrantyOptIdx) continue;
          if (v.options[i] !== variant.options[i]) return false;
        }
        return true;
      });
      if (!matches.length) return variant;
      matches.sort(function (a, b) {
        var availDiff = (b.available ? 1 : 0) - (a.available ? 1 : 0);
        if (availDiff !== 0) return availDiff;
        var baseDiff = (isBaseWarrantyValue(b.options[warrantyOptIdx]) ? 1 : 0) - (isBaseWarrantyValue(a.options[warrantyOptIdx]) ? 1 : 0);
        if (baseDiff !== 0) return baseDiff;
        return (a.price || 0) - (b.price || 0);
      });
      return matches[0];
    }

    /* ---- Dynamic Warranty Resolution (No Hardcoded Business Prices) ---- */
    function computeWarrantyOptions(mainVariant) {
      var wCfg = data.warranty || {};
      if (!wCfg.eligible || !mainVariant) return [];
      if (root.getAttribute('data-warranty-fixed') === 'true') return []; // MacBook: fixed 6-month warranty, no upgrades

      var optionsByKey = {};
      var basePricePaise = Number(mainVariant.price) || 0;
      var kind = String(mainProduct.kind || '').toLowerCase();

      // Source 1: Product/Shop Metafield plans (JSON array or object)
      var mf = wCfg.metafieldPlans;
      if (Array.isArray(mf)) {
        mf.forEach(function (plan) {
          if (!plan || !plan.key) return;
          if (plan.enabled === false) {
            optionsByKey[plan.key] = { key: plan.key, enabled: false };
            return;
          }
          var pricePaise = null;
          if (plan.by_variant && plan.by_variant[String(mainVariant.id)] != null) {
            pricePaise = Number(plan.by_variant[String(mainVariant.id)]);
          } else if (Array.isArray(plan.price_tiers)) {
            for (var ti = 0; ti < plan.price_tiers.length; ti++) {
              var tier = plan.price_tiers[ti];
              var minP = Number(tier.min_price || 0);
              var maxP = Number(tier.max_price || 0);
              var catOk = !tier.category || String(tier.category).toLowerCase() === kind;
              if (catOk && basePricePaise >= minP && (!maxP || basePricePaise <= maxP)) {
                pricePaise = Number(tier.price);
                break;
              }
            }
          } else if (plan.price != null) {
            pricePaise = Number(plan.price);
          }

          if (pricePaise != null && !isNaN(pricePaise) && pricePaise >= 0) {
            optionsByKey[plan.key] = {
              key: plan.key,
              enabled: true,
              label: plan.label || plan.title || plan.key,
              description: plan.description || '',
              price: pricePaise,
              variantId: plan.variant_id || null,
              productHandle: plan.product_handle || null,
              source: 'metafield'
            };
          }
        });
      }

      // Source 2: Configured Warranty Service Products in Theme Settings
      var svcList = Array.isArray(wCfg.serviceProducts) ? wCfg.serviceProducts : [];
      svcList.forEach(function (slot) {
        if (!slot || !slot.key) return;
        if (slot.enabled === false) {
          optionsByKey[slot.key] = { key: slot.key, enabled: false };
          return;
        }
        if (optionsByKey[slot.key]) return; // metafield wins if present
        if (!slot.product || !Array.isArray(slot.product.variants) || !slot.product.variants.length) return;

        var matchedVariant = null;
        for (var vi = 0; vi < slot.product.variants.length; vi++) {
          var wv = slot.product.variants[vi];
          var catMatch = !wv.category || String(wv.category).toLowerCase() === kind;
          var minOk = !wv.minPrice || basePricePaise >= Number(wv.minPrice);
          var maxOk = !wv.maxPrice || basePricePaise <= Number(wv.maxPrice);
          if (catMatch && minOk && maxOk) {
            matchedVariant = wv;
            break;
          }
        }
        if (!matchedVariant) matchedVariant = slot.product.variants[0];

        if (matchedVariant && matchedVariant.price != null) {
          optionsByKey[slot.key] = {
            key: slot.key,
            enabled: true,
            label: slot.label || slot.product.title,
            description: 'Extended hardware protection',
            price: Number(matchedVariant.price),
            variantId: matchedVariant.id,
            productHandle: slot.product.handle,
            source: 'service_product'
          };
        }
      });

      // Source 3: Legacy Shopify variant price deltas (read-only if product still carries warranty variants)
      if (warrantyOptIdx >= 0) {
        var baseVar = resolveBaseVariantFor(mainVariant);
        var baseVarPrice = Number(baseVar && baseVar.price) || 0;
        variants.forEach(function (v) {
          if (!v || !Array.isArray(v.options)) return;
          for (var i = 0; i < v.options.length; i++) {
            if (i === warrantyOptIdx) continue;
            if (v.options[i] !== mainVariant.options[i]) return;
          }
          var wVal = v.options[warrantyOptIdx];
          if (isBaseWarrantyValue(wVal)) return;
          var key = classifyWarrantyDurationKey(wVal);
          if (!key || optionsByKey[key]) return;
          var delta = (Number(v.price) || 0) - baseVarPrice;
          if (delta > 0) {
            var labelMap = {
              add_6m: 'Additional 6 Months',
              add_1y: 'Additional 1 Year',
              add_2y: 'Additional 2 Years'
            };
            optionsByKey[key] = {
              key: key,
              enabled: true,
              label: labelMap[key] || wVal,
              description: 'Extended hardware protection',
              price: delta,
              variantId: null,
              legacySourceVariantId: v.id,
              source: 'variant_delta'
            };
          }
        });
      }

      var order = ['add_6m', 'add_1y', 'add_2y']; /* 6 Months, 1.5 Years, 2.5 Years */
      var out = [];
      order.forEach(function (k) {
        var item = optionsByKey[k];
        if (item && item.enabled !== false && item.variantId && typeof item.price === 'number') {
          out.push(item);
        }
      });
      return out;
    }

    /* ---- Brand Priority Sorting & Deduplication ---- */
    function sortByBrandPriority(items, preferredBrandNorm) {
      var seen = {};
      var available = (items || []).filter(function (it) {
        if (!it || !it.available || !it.variantId) return false;
        var key = String(it.id || it.variantId);
        if (seen[key]) return false;
        seen[key] = true;
        return true;
      });

      var sameBrand = [];
      var otherBrands = [];
      available.forEach(function (it) {
        var bn = normalizeBrand(it.brandNorm || it.brand);
        var copy = Object.assign({}, it, { isSameBrand: !!(preferredBrandNorm && bn && bn === preferredBrandNorm) });
        if (copy.isSameBrand) sameBrand.push(copy);
        else otherBrands.push(copy);
      });

      return {
        items: sameBrand.concat(otherBrands),
        hasSameBrand: sameBrand.length > 0,
        usedFallback: Boolean(preferredBrandNorm && sameBrand.length === 0 && otherBrands.length > 0)
      };
    }

    /* ---- DOM References ---- */
    var wtySection = root.querySelector('[data-nj-warranty-section]');
    var wtyDetails = root.querySelector('[data-nj-warranty-details]');
    var wtyUpgradeBox = root.querySelector('[data-nj-warranty-upgrade-box]');
    var wtyOptionsWrap = root.querySelector('[data-nj-warranty-options]');
    var wtyStatusPill = root.querySelector('[data-nj-wty-status-pill]');
    var wtySub = root.querySelector('[data-nj-wty-sub]');
    var wtyTitle = root.querySelector('[data-nj-warranty-section] .nj-acc__title');
    var wtyTitleBase = wtyTitle ? wtyTitle.textContent.trim() : '';

    /* Mount warranty selector inside the main "Build your laptop" configurator
       between Storage and Condition so warranty is shown ONCE in a clear section. */
    var cfgMount = scope.querySelector('[data-nj-cfg-warranty-mount]');
    var isEmbeddedWarranty = false;
    if (wtySection && cfgMount) {
      isEmbeddedWarranty = true;
      cfgMount.hidden = false;
      cfgMount.classList.add('product-selector-option', 'nj-wty-slot');
      var cfgLabel = cfgMount.querySelector('.variant-title');
      if (!cfgLabel) {
        cfgLabel = document.createElement('span');
        cfgLabel.className = 'variant-title heading-font';
        cfgLabel.textContent = 'Warranty';
        cfgMount.appendChild(cfgLabel);
      }
      wtySection.classList.add('nj-wty--embedded');
      if (wtyDetails) wtyDetails.open = true;
      cfgMount.appendChild(wtySection);
      /* Add the class on the mount wrapper too so CSS can scope reliably */
      cfgMount.setAttribute('data-nj-warranty-embedded', 'true');
    }

    /* "Additional 1.5 Years" -> heading "1.5 Years + 6 Months Warranty", total "2 Years" (6 months are always free). */
    function warrantyHeading(label) {
      var m = String(label || '').match(/(\d+(?:\.\d+)?)\s*(year|month)/i);
      if (!m) return null;
      var isYear = /year/i.test(m[2]);
      var total = Math.round(Number(m[1]) * (isYear ? 12 : 1)) + 6;
      var years = total / 12;
      return {
        title: isYear ? m[1] + (Number(m[1]) === 1 ? ' Year' : ' Years') + ' + 6 Months Warranty' : m[1] + ' + 6 Months Warranty',
        total: total % 6 === 0 && total >= 12 ? years + (years === 1 ? ' Year' : ' Years') : total + ' Months',
        extra: m[1] + ' ' + (isYear ? 'year' : 'month') + (Number(m[1]) === 1 ? '' : 's')
      };
    }
    var wtyBadge = root.querySelector('[data-nj-wty-badge]');
    var monSection = root.querySelector('[data-nj-monitor-section]');
    var monList = root.querySelector('[data-nj-monitor-list]');
    var monFallbackNote = root.querySelector('[data-nj-monitor-fallback-note]');
    var monBadge = root.querySelector('[data-nj-monitor-badge]');
    var kbmSection = root.querySelector('[data-nj-kbmouse-section]');
    var kbmList = root.querySelector('[data-nj-kbmouse-list]');
    var kbmFallbackNote = root.querySelector('[data-nj-kbmouse-fallback-note]');
    var kbmBadge = root.querySelector('[data-nj-kbmouse-badge]');
    var setupSection = root.querySelector('[data-nj-setup-section]');
    var speakersGroup = root.querySelector('[data-nj-speakers-group]');
    var speakersList = root.querySelector('[data-nj-speakers-list]');
    var otherAccGroup = root.querySelector('[data-nj-other-acc-group]');
    var otherAccList = root.querySelector('[data-nj-other-acc-list]');
    var setupBadge = root.querySelector('[data-nj-setup-badge]');

    var sumMainTitle = root.querySelector('[data-nj-sum-main-title]');
    var sumMainVariant = root.querySelector('[data-nj-sum-main-variant]');
    var sumMainPrice = root.querySelector('[data-nj-sum-main-price]');
    var sumWtyLabel = root.querySelector('[data-nj-sum-wty-label]');
    var sumWtyPrice = root.querySelector('[data-nj-sum-wty-price]');
    var sumAddons = root.querySelector('[data-nj-sum-addons]');
    var sumCount = root.querySelector('[data-nj-sum-count]');
    var sumCompare = root.querySelector('[data-nj-sum-compare]');
    var sumTotal = root.querySelector('[data-nj-sum-total]');
    var sumSavings = root.querySelector('[data-nj-sum-savings]');
    var sumAtcBtn = root.querySelector('[data-nj-addons-atc]');
    var sumAtcText = root.querySelector('[data-nj-addons-atc-text]');
    var sumStatus = root.querySelector('[data-nj-addons-status]');

    var activeWarrantyOptions = [];

    /* NJ 29 Dec 2026: paid warranties sit in a dropdown; its header always says what is on offer or what was added */
    var wtyMenuOpen = false;

    function warrantyName(label) {
      return /warranty/i.test(label) ? label : label + ' Warranty';
    }

    function warrantyMenuInfo() {
      var sel = activeWarrantyOptions.filter(function (o) { return o.key === state.warrantyKey; })[0] || null;
      var maxTotal = '';
      var minPrice = null;
      activeWarrantyOptions.forEach(function (o) {
        var h = warrantyHeading(o.label);
        if (h) maxTotal = h.total;
        if (minPrice === null || o.price < minPrice) minPrice = o.price;
      });
      var head = sel ? warrantyHeading(sel.label) : null;
      return {
        open: wtyMenuOpen,
        added: !!sel,
        title: sel ? warrantyName(sel.label) : 'Extend Your Warranty',
        sub: sel
          ? (head ? head.total + ' total cover \u00b7 ' : '') + '+' + formatINR(sel.price)
          : (maxTotal ? 'Get up to ' + maxTotal + ' total cover, ' : '') + 'from ' + formatINR(minPrice),
        cta: wtyMenuOpen ? 'Close' : (sel ? 'Change' : 'View plans')
      };
    }

    function syncWarrantyMenu() {
      if (!wtyOptionsWrap) return;
      var btn = wtyOptionsWrap.querySelector('[data-nj-wty-toggle]');
      var menu = wtyOptionsWrap.querySelector('[data-nj-wty-menu]');
      if (!btn || !menu) return;
      var info = warrantyMenuInfo();
      btn.setAttribute('aria-expanded', info.open ? 'true' : 'false');
      btn.classList.toggle('is-open', info.open);
      btn.classList.toggle('is-added', info.added);
      btn.querySelector('[data-nj-wty-t]').textContent = info.title;
      btn.querySelector('[data-nj-wty-s]').textContent = info.sub;
      btn.querySelector('[data-nj-wty-c]').textContent = info.cta;
      menu.hidden = !info.open;
    }

    function setWarrantyMenu(open) {
      wtyMenuOpen = !!open;
      syncWarrantyMenu();
    }

    function renderWarrantyOptions() {
      if (!wtyOptionsWrap || !wtyUpgradeBox) return;
      activeWarrantyOptions = computeWarrantyOptions(state.mainVariant);

      // Clear previous dynamic options
      wtyOptionsWrap.innerHTML = '';

      var inputName = 'nj_extended_warranty_' + (root.id || 'pdp');
      var includedTitle = (data.warranty && data.warranty.includedTitle) || 'Free 6 Months Warranty';
      var includedBadge = (data.warranty && data.warranty.includedBadge) || 'Included';

      // Always render the Included Free 6 Months Warranty option first (single-select radio group)
      var baseSelected = state.warrantyKey === 'none';
      var baseLab = document.createElement('label');
      baseLab.className = 'nj-wty__opt nj-wty__opt--included' + (baseSelected ? ' is-selected' : '');
      baseLab.setAttribute('data-nj-warranty-base', 'none');
      baseLab.innerHTML =
        '<input type="radio" name="' + esc(inputName) + '" value="none"' + (baseSelected ? ' checked' : '') + '>' +
        '<span class="nj-wty__tick" aria-hidden="true">' + WTY_TICK + '</span>' +
        '<span class="nj-wty__base-text"><b>' + esc(includedTitle) + '</b> ' + esc(includedBadge.toLowerCase()) + ' with this device</span>';
      wtyOptionsWrap.appendChild(baseLab);

      if (!activeWarrantyOptions.length) {
        var wtyFixed = root.getAttribute('data-warranty-fixed') === 'true' || !(data.warranty && data.warranty.eligible);
        var none = wtyUpgradeBox.querySelector('[data-nj-wty-none]');
        if (!none) {
          none = document.createElement('p');
          none.className = 'nj-wty__none';
          none.setAttribute('data-nj-wty-none', '');
          wtyOptionsWrap.parentNode.insertBefore(none, wtyOptionsWrap.nextSibling);
        }
        wtyUpgradeBox.hidden = false;
        if (wtyDetails) {
          wtyDetails.open = isEmbeddedWarranty;
          wtyDetails.classList.toggle('is-static', wtyFixed);
        }
        if (wtyFixed) {
          none.hidden = true;
        } else {
          none.hidden = false;
          none.textContent = 'Extended warranty upgrades are not available for this product right now.';
        }
        if (wtySub) wtySub.textContent = 'Automatically included with your purchase';
        state.warrantyKey = 'none';
        baseLab.classList.add('is-selected');
        var baseInp = baseLab.querySelector('input[type="radio"]');
        if (baseInp) baseInp.checked = true;
        return;
      }
      var noneNote = wtyUpgradeBox.querySelector('[data-nj-wty-none]');
      if (noneNote) noneNote.hidden = true;
      if (wtyDetails) {
        wtyDetails.classList.remove('is-static');
        if (isEmbeddedWarranty) wtyDetails.open = true;
      }

      wtyUpgradeBox.hidden = false;
      if (wtyDetails) {
        var chevShow = wtyDetails.querySelector('.nj-acc__chev');
        if (chevShow) chevShow.hidden = false;
      }

      // Validate currently selected warranty key is still enabled
      var stillValid = state.warrantyKey === 'none' || activeWarrantyOptions.some(function (o) { return o.key === state.warrantyKey; });
      if (!stillValid) {
        state.warrantyKey = 'none';
        baseLab.classList.add('is-selected');
        var r0 = baseLab.querySelector('input[type="radio"]');
        if (r0) r0.checked = true;
      }

      var toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'nj-wty__toggle';
      toggle.setAttribute('data-nj-wty-toggle', '');
      toggle.innerHTML =
        '<span class="nj-wty__ico" aria-hidden="true">' + WTY_SHIELD + '</span>' +
        '<span class="nj-wty__toggle-copy"><b data-nj-wty-t></b><span data-nj-wty-s></span></span>' +
        '<span class="nj-wty__toggle-cta"><span data-nj-wty-c></span><i aria-hidden="true"></i></span>';
      var menu = document.createElement('div');
      menu.className = 'nj-wty__menu';
      menu.setAttribute('data-nj-wty-menu', '');
      wtyOptionsWrap.appendChild(toggle);
      wtyOptionsWrap.appendChild(menu);

      activeWarrantyOptions.forEach(function (opt) {
        var meta = warrantyHeading(opt.label);
        var desc = meta ? ('6 months free + ' + meta.extra + ' extra') : (opt.description || 'Extended hardware protection');
        var isSel = state.warrantyKey === opt.key;
        var lab = document.createElement('label');
        lab.className = 'nj-wty__opt' + (isSel ? ' is-selected' : '');
        lab.setAttribute('data-nj-warranty-paid', opt.key);
        lab.innerHTML =
          '<input type="radio" name="' + esc(inputName) + '" value="' + esc(opt.key) + '"' + (isSel ? ' checked' : '') + '>' +
          '<span class="nj-wty__ico" aria-hidden="true">' + WTY_SHIELD + '</span>' +
          '<span class="nj-wty__opt-copy">' +
            '<span class="nj-wty__opt-name">' + esc(warrantyName(opt.label)) + (meta ? ' <span class="nj-pill nj-wty__total">' + esc(meta.total) + ' total</span>' : '') + '</span>' +
            '<span class="nj-wty__opt-desc">' + esc(desc) + '</span>' +
            '<span class="nj-wty__opt-price">+ ' + esc(formatINR(opt.price)) + '</span>' +
          '</span>' +
          '<span class="nj-wty__add" data-nj-wty-add aria-hidden="true">' + (isSel ? 'Added' : 'Add') + '</span>';
        menu.appendChild(lab);
      });
      syncWarrantyMenu();
    }

    function buildAddonCardHtml(item, role, isSelected) {
      var imgHtml = item.image
        ? '<img src="' + esc(item.image) + '" alt="' + esc(item.title) + '" loading="lazy">'
        : '<span aria-hidden="true" style="font-size:11px;color:#687782;">No image</span>';
      var specParts = [];
      if (item.screenSize) specParts.push(esc(item.screenSize) + '" Display');
      var btnLabel = isSelected ? 'Selected ✓' : 'Add';

      return (
        '<div class="nj-item-card' + (isSelected ? ' is-selected' : '') + '" data-nj-addon-card data-role="' + esc(role) + '" data-variant-id="' + esc(item.variantId) + '">' +
          '<div class="nj-item-card__img">' + imgHtml + '</div>' +
          '<div class="nj-item-card__body">' +
            '<div class="nj-item-card__tags">' +
              (item.brand ? '<span class="nj-item-card__brand">' + esc(item.brand) + '</span>' : '') +
              (item.isSameBrand ? '<span class="nj-pill nj-pill--rec">Recommended</span>' : '') +
            '</div>' +
            '<div class="nj-item-card__name">' + esc(item.title) + '</div>' +
            '<div class="nj-item-card__meta">' +
              (specParts.length ? '<span>' + specParts.join(' · ') + '</span>' : '') +
              '<span class="nj-item-card__stock">In Stock</span>' +
            '</div>' +
          '</div>' +
          '<div class="nj-item-card__price-col">' +
            '<span class="nj-item-card__price">' + esc(formatINR(item.price)) + '</span>' +
            '<button type="button" class="nj-item-card__btn" data-nj-addon-toggle aria-pressed="' + (isSelected ? 'true' : 'false') + '">' + btnLabel + '</button>' +
          '</div>' +
        '</div>'
      );
    }

    var catalog = data.catalog || {};
    var mainBrandNorm = normalizeBrand(mainProduct.brandNorm || mainProduct.brand);
    var sortedMonitors = sortByBrandPriority(catalog.monitors || [], mainBrandNorm);

    // Partition accessories into Keyboard & Mouse Combos, Speakers, and Other Accessories
    var rawAcc = catalog.accessories || [];
    var rawKbMouse = rawAcc.filter(function (it) { return it.category === 'kb_mouse'; });
    if (!rawKbMouse.length) {
      rawKbMouse = rawAcc.filter(function (it) { return it.category === 'mouse'; });
    }
    var sortedKbMouse = sortByBrandPriority(rawKbMouse, mainBrandNorm);

    var kbMouseIds = {};
    sortedKbMouse.items.forEach(function (it) { kbMouseIds[String(it.id || it.variantId)] = true; });

    var rawSpeakers = rawAcc.filter(function (it) {
      return it.category === 'speaker' && !kbMouseIds[String(it.id || it.variantId)];
    });
    var sortedSpeakers = sortByBrandPriority(rawSpeakers, mainBrandNorm);

    var rawOthers = rawAcc.filter(function (it) {
      var k = String(it.id || it.variantId);
      return it.category !== 'speaker' && !kbMouseIds[k];
    });
    var sortedOthers = sortByBrandPriority(rawOthers, mainBrandNorm);

    /* ---- Monitor Size Dropdown (sizes from section setting, default 19" / 22") ----
       One option per size. For each size the best monitor is chosen: in stock first,
       then same brand as the desktop, then lowest price. Out-of-stock sizes stay listed
       but disabled. */
    var monSelect = root.querySelector('[data-nj-monitor-select]');
    var monPick = root.querySelector('[data-nj-monitor-pick]');
    var monitorSizes = String(root.getAttribute('data-monitor-sizes') || '19,22')
      .split(',')
      .map(function (s) { return parseFloat(s); })
      .filter(function (n) { return n > 0; });

    function monitorSizeOf(it) {
      var s = parseFloat(it && it.screenSize);
      if (!s) {
        var m = String((it && it.title) || '').match(/(\d{2}(?:\.\d)?)\s*(?:"|\u201d|''|-?\s*inch|in\b)/i);
        s = m ? parseFloat(m[1]) : 0;
      }
      return s || 0;
    }

    function isSameBrandItem(it) {
      return !!(mainBrandNorm && normalizeBrand(it.brandNorm || it.brand) === mainBrandNorm);
    }

    var monitorChoices = monitorSizes.map(function (size) {
      var pool = (catalog.monitors || []).filter(function (it) {
        return it && it.variantId && Math.abs(monitorSizeOf(it) - size) <= 0.6;
      });
      pool.sort(function (a, b) {
        var av = (b.available ? 1 : 0) - (a.available ? 1 : 0);
        if (av) return av;
        var sb = (isSameBrandItem(b) ? 1 : 0) - (isSameBrandItem(a) ? 1 : 0);
        if (sb) return sb;
        return (Number(a.price) || 0) - (Number(b.price) || 0);
      });
      var best = pool[0] ? Object.assign({}, pool[0], { isSameBrand: isSameBrandItem(pool[0]) }) : null;
      return { size: size, item: best };
    }).filter(function (c) { return !!c.item; });

    function monitorPool() {
      return monitorChoices
        .map(function (c) { return c.item; })
        .filter(function (it) { return it.available; });
    }

    function renderMonitorDropdown() {
      if (!monSection || !monSelect) return;
      var showMonitors = root.getAttribute('data-show-monitors') === 'true';
      if (!showMonitors || !monitorChoices.length) {
        monSection.hidden = true;
        return;
      }
      monSection.hidden = false;
      var html = '<option value="">No monitor</option>';
      monitorChoices.forEach(function (c) {
        var it = c.item;
        var txt = c.size + '" Monitor';
        if (it.available) txt += ' \u2014 ' + (it.brand ? it.brand + ' \u00b7 ' : '') + '+' + formatINR(it.price);
        else txt += ' \u2014 Out of stock';
        html += '<option value="' + esc(it.variantId) + '"' + (it.available ? '' : ' disabled') + '>' + esc(txt) + '</option>';
      });
      monSelect.innerHTML = html;
      monSelect.value = state.selectedMonitor ? String(state.selectedMonitor.variantId) : '';

      if (monPick) {
        var sm = state.selectedMonitor;
        if (sm) {
          monPick.hidden = false;
          monPick.innerHTML =
            (sm.image ? '<img src="' + esc(sm.image) + '" alt="" loading="lazy" width="48" height="48">' : '') +
            '<span class="nj-mon-dd__pick-copy">' +
              '<span class="nj-mon-dd__pick-name">' + esc(sm.title) + '</span>' +
              (sm.isSameBrand ? '<span class="nj-pill nj-pill--rec">Same brand</span>' : '') +
            '</span>' +
            '<span class="nj-mon-dd__pick-price">+' + esc(formatINR(sm.price)) + '</span>';
        } else {
          monPick.hidden = true;
          monPick.innerHTML = '';
        }
      }
      if (monFallbackNote) {
        var anyAvail = monitorChoices.some(function (c) { return c.item.available; });
        monFallbackNote.hidden = anyAvail;
        if (!anyAvail) monFallbackNote.textContent = 'Monitors are out of stock right now. Please check back soon.';
      }
      if (monBadge) {
        monBadge.hidden = !state.selectedMonitor;
        if (state.selectedMonitor) monBadge.textContent = '1 Added';
      }
    }

    if (monSelect) {
      monSelect.addEventListener('change', function (e) {
        e.stopPropagation();
        var vid = monSelect.value;
        state.selectedMonitor = vid
          ? (monitorPool().find(function (it) { return String(it.variantId) === vid; }) || null)
          : null;
        renderMonitorDropdown();
        renderSummary();
      });
    }

    /* ---- Chromebook microSD Storage Add-On ----
       Storage values written as "<base> + <microSD>" are hidden from the variant picker
       and offered here. Choosing one clicks the matching (hidden) picker value, so the
       theme's own variant/price/stock flow runs unchanged. */
    var sdSection = root.querySelector('[data-nj-sd-section]');
    var sdList = root.querySelector('[data-nj-sd-list]');
    var sdBadge = root.querySelector('[data-nj-sd-badge]');
    var sdSub = root.querySelector('[data-nj-sd-sub]');
    var sdOptIdx = -1;

    function splitSd(val) {
      var s = String(val || '');
      var i = s.indexOf('+');
      if (i < 0) return { base: s.trim(), add: '' };
      return { base: s.slice(0, i).trim(), add: s.slice(i + 1).trim() };
    }

    function sdLabel(add) {
      return /micro\s*sd/i.test(add) ? add : add + ' microSD Card';
    }

    function sdOptionInputs() {
      var sel = '[data-index="option' + (sdOptIdx + 1) + '"] input';
      return scope.querySelectorAll(sel);
    }

    function hideSdValuesInPicker() {
      Array.prototype.forEach.call(sdOptionInputs(), function (inp) {
        if (String(inp.value).indexOf('+') > -1) {
          var li = inp.closest('li');
          if (li) li.classList.add('nj-sd-addon-value');
        }
      });
      /* NJ 29 Dec 2026: a microSD card is chosen in the add-on box, so keep its base storage marked as selected in the picker */
      var curSd = state.mainVariant && Array.isArray(state.mainVariant.options) ? splitSd(state.mainVariant.options[sdOptIdx]) : null;
      Array.prototype.forEach.call(sdOptionInputs(), function (inp) {
        var li = inp.closest('li');
        if (li) li.classList.toggle('nj-sd-base-on', !!(curSd && curSd.add && inp.value === curSd.base));
      });
    }

    function setupSd() {
      if (!sdSection || root.getAttribute('data-chromebook') !== 'true') return;
      for (var i = 0; i < optionNames.length; i++) {
        if (i === warrantyOptIdx) continue;
        var idx = i;
        var hasPlus = variants.some(function (v) {
          return v && Array.isArray(v.options) && String(v.options[idx] || '').indexOf('+') > -1;
        });
        if (hasPlus) {
          sdOptIdx = i;
          break;
        }
      }
      if (sdOptIdx > -1) hideSdValuesInPicker();
    }

    function findVariantWith(optIdx, value, ref) {
      var matches = variants.filter(function (v) {
        if (!v || !Array.isArray(v.options) || v.options[optIdx] !== value) return false;
        for (var i = 0; i < v.options.length; i++) {
          if (i === optIdx || i === warrantyOptIdx) continue;
          if (v.options[i] !== ref.options[i]) return false;
        }
        return true;
      });
      return matches.length ? resolveBaseVariantFor(matches[0]) : null;
    }

    function renderSd() {
      if (!sdSection || !sdList || sdOptIdx < 0 || !state.mainVariant) return;
      hideSdValuesInPicker();
      var curVal = state.mainVariant.options[sdOptIdx];
      var cur = splitSd(curVal);
      var values = [];
      variants.forEach(function (v) {
        var val = v && Array.isArray(v.options) ? v.options[sdOptIdx] : null;
        if (val && values.indexOf(val) < 0 && splitSd(val).base === cur.base) values.push(val);
      });
      /* NJ 22 Dec 2026: only the 128GB and 256GB cards are offered */
      var addVals = values.filter(function (v) { var a = splitSd(v).add; return !!a && (/^\s*(128|256)\s*gb/i.test(a) || v === curVal); });
      if (!addVals.length) {
        sdSection.hidden = true;
        return;
      }
      var baseVal = values.filter(function (v) { return !splitSd(v).add; })[0] || null;
      var baseVar = baseVal ? findVariantWith(sdOptIdx, baseVal, state.mainVariant) : null;
      var basePrice = baseVar ? (Number(baseVar.price) || 0) : null;

      var rows = [];
      if (baseVal) {
        rows.push({ value: baseVal, label: 'No microSD card', desc: cur.base + ' only', delta: 0, variant: baseVar });
      }
      addVals.forEach(function (val) {
        var tv = findVariantWith(sdOptIdx, val, state.mainVariant);
        if (!tv) return;
        var add = sdLabel(splitSd(val).add);
        rows.push({
          value: val,
          label: '+ ' + add,
          desc: cur.base + ' + ' + add,
          delta: basePrice == null ? null : (Number(tv.price) || 0) - basePrice,
          variant: tv
        });
      });

      sdSection.hidden = false;
      if (sdSub) sdSub.textContent = cur.base + ' included \u00b7 add a microSD card for more space';
      sdList.innerHTML = rows.map(function (r) {
        var sel = r.value === curVal;
        var avail = !!(r.variant && r.variant.available);
        var priceTxt;
        if (!avail) priceTxt = (r.delta > 0 ? '+' + formatINR(r.delta) + ' \u00b7 ' : '') + 'Out of stock';
        else if (r.delta == null) priceTxt = '';
        else if (r.delta > 0) priceTxt = '+' + formatINR(r.delta);
        else if (r.delta < 0) priceTxt = '\u2212' + formatINR(-r.delta);
        else priceTxt = 'Included';
        return (
          '<button type="button" role="radio" class="nj-sd__opt' + (sel ? ' is-selected' : '') + '"' +
            ' aria-checked="' + (sel ? 'true' : 'false') + '"' + (avail || sel ? '' : ' disabled') +
            ' data-nj-sd-value="' + esc(r.value) + '">' +
            '<span class="nj-wty__radio" aria-hidden="true"></span>' +
            '<span class="nj-sd__copy">' +
              '<span class="nj-sd__name">' + esc(r.label) + '</span>' +
              '<span class="nj-sd__desc">' + esc(r.desc) + '</span>' +
            '</span>' +
            '<span class="nj-sd__price' + (avail ? '' : ' is-oos') + '">' + esc(priceTxt) + '</span>' +
          '</button>'
        );
      }).join('');
      if (sdBadge) {
        sdBadge.hidden = !cur.add;
        if (cur.add) sdBadge.textContent = 'Added';
      }
    }

    function selectNativeValue(optIdx, value) {
      var target = null;
      var mainInputs = scope.querySelectorAll('[data-index="option' + (optIdx + 1) + '"][data-product-loop-variants] input');
      Array.prototype.forEach.call(mainInputs, function (inp) {
        if (!target && inp.value === value) target = inp;
      });
      if (!target) {
        Array.prototype.forEach.call(sdOptionInputs(), function (inp) {
          if (!target && inp.value === value) target = inp;
        });
      }
      if (target) {
        target.click();
        setTimeout(syncFromMainProduct, 60);
        setTimeout(syncFromMainProduct, 300);
      }
    }

    if (sdList) {
      sdList.addEventListener('click', function (e) {
        var b = e.target.closest('[data-nj-sd-value]');
        if (!b || b.disabled) return;
        selectNativeValue(sdOptIdx, b.getAttribute('data-nj-sd-value'));
      });
    }

    /* ---- "Make it a Complete Desktop Setup" (22 Dec 2026) ----
       Tiles for Monitor / Keyboard & Mouse / Speakers; each opens a chooser (<dialog>).
       Monitor: one option per size (19" / 22"): in stock first, then same brand, then cheapest.
       Keyboard & Mouse / Speakers: same-brand products in stock; other brands only when the brand
       has none in stock. Out-of-stock options are listed but cannot be chosen. */
    var setupRoot = root.querySelector('[data-nj-setup]');
    var setupTiles = root.querySelector('[data-nj-setup-tiles]');
    var setupLines = root.querySelector('[data-nj-setup-lines]');
    var setupTotal = root.querySelector('[data-nj-setup-total]');
    var setupNote = root.querySelector('[data-nj-setup-note]');
    var sheet = root.querySelector('[data-nj-sheet]');
    var sheetTitle = root.querySelector('[data-nj-sheet-title]');
    var sheetSub = root.querySelector('[data-nj-sheet-sub]');
    var sheetList = root.querySelector('[data-nj-sheet-list]');
    var sheetKey = null;
    var brandLabel = mainProduct.brand ? String(mainProduct.brand) : '';

    var SETUP_ICONS = {
      monitor: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
      kb_mouse: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="7" width="15" height="10" rx="2"/><path d="M4.5 10h.01M7.5 10h.01M10.5 10h.01M13.5 10h.01M5 14h8"/><rect x="18" y="8" width="4.5" height="8" rx="2.25"/><path d="M20.25 8v2.5"/></svg>',
      speaker: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><path d="M12 6h.01"/></svg>'
    };

    var SETUP_CATS = [
      { key: 'monitor', label: 'Monitor', tile: 'Add a Monitor', cta: 'Choose Monitor',
        title: 'Choose a Monitor', sub: 'Pick a screen size' + (brandLabel ? ' for your ' + brandLabel + ' desktop.' : '.') },
      { key: 'kb_mouse', label: 'Keyboard & Mouse', tile: 'Keyboard & Mouse', cta: 'Add Accessory',
        title: 'Keyboard & Mouse', sub: 'Choose a keyboard & mouse for your desktop.' },
      { key: 'speaker', label: 'Speakers', tile: 'Speakers', cta: 'Add Speakers',
        title: 'Speakers', sub: 'Choose speakers for your desktop.' }
    ];

    function brandFirst(pool) {
      var seen = {};
      var all = (pool || []).filter(function (it) {
        if (!it || !it.variantId) return false;
        var k = String(it.variantId);
        if (seen[k]) return false;
        seen[k] = true;
        return true;
      }).map(function (it) { return Object.assign({}, it, { isSameBrand: isSameBrandItem(it) }); });
      var inStock = all.filter(function (it) { return it.available; });
      var same = inStock.filter(function (it) { return it.isSameBrand; });
      var list = same.length ? same : inStock;
      if (!list.length) list = all;
      list.sort(function (a, b) { return (Number(a.price) || 0) - (Number(b.price) || 0); });
      return list.slice(0, 3);
    }

    var setupSpeakerPool = rawAcc.filter(function (it) { return it.category === 'speaker'; });

    function setupOptions(key) {
      if (key === 'monitor') {
        return monitorChoices.map(function (c) {
          return Object.assign({}, c.item, { optLabel: c.size + '" Monitor' });
        });
      }
      if (key === 'kb_mouse') return brandFirst(rawKbMouse);
      return brandFirst(setupSpeakerPool);
    }

    function setupSelected(key) {
      if (key === 'monitor') return state.selectedMonitor;
      if (key === 'kb_mouse') return state.selectedKbMouse;
      var ids = Object.keys(state.selectedAccessories);
      return ids.length ? state.selectedAccessories[ids[0]] : null;
    }

    function setupSelect(key, item) {
      if (key === 'monitor') state.selectedMonitor = item;
      else if (key === 'kb_mouse') state.selectedKbMouse = item;
      else {
        state.selectedAccessories = {};
        if (item) state.selectedAccessories[String(item.variantId)] = Object.assign({}, item, { category: 'speaker' });
      }
      renderSummary();
    }

    function renderSetup() {
      if (!setupRoot || !setupTiles) return;
      if (root.getAttribute('data-show-monitors') !== 'true') {
        setupRoot.hidden = true;
        return;
      }
      setupRoot.hidden = false;
      setupTiles.innerHTML = SETUP_CATS.map(function (cat) {
        var opts = setupOptions(cat.key);
        var sel = setupSelected(cat.key);
        var avail = opts.filter(function (o) { return o.available; });
        var min = avail.length ? Math.min.apply(null, avail.map(function (o) { return Number(o.price) || 0; })) : 0;
        var img = (sel && sel.image) || (setupRoot.getAttribute('data-img-' + cat.key) || '') || (avail[0] && avail[0].image) || (opts[0] && opts[0].image) || '';
        var status;
        if (sel) status = '<span class="nj-tile__name nj-tile__pick">' + esc(sel.optLabel || sel.title) + '</span><span class="nj-tile__price">+' + esc(formatINR(sel.price)) + '</span>';
        else if (avail.length) status = '<span class="nj-tile__from">From <b>' + esc(formatINR(min)) + '</b></span>';
        else status = '<span class="nj-tile__oos">Currently out of stock</span>';
        return (
          '<div class="nj-tile' + (sel ? ' is-selected' : '') + (avail.length || sel ? '' : ' is-oos') + (opts.length ? ' is-clickable' : '') + '" data-nj-tile="' + cat.key + '">' +
            '<span class="nj-tile__badge" aria-hidden="true">' + SETUP_ICONS[cat.key].replace(/width="30" height="30"/, 'width="16" height="16"') + '</span>' +
            (sel ? '<span class="nj-tile__check" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></span>' : '') +
            '<span class="nj-tile__media">' +
              (img ? '<img src="' + esc(img) + '" alt="" loading="lazy" width="96" height="72">' : SETUP_ICONS[cat.key]) +
            '</span>' +
            '<span class="nj-tile__body">' +
              (sel ? '' : '<span class="nj-tile__name">' + esc(cat.tile) + '</span>') +
              status +
            '</span>' +
            '<span class="nj-tile__actions">' +
              '<button type="button" class="nj-tile__btn" data-nj-setup-open="' + cat.key + '"' + (opts.length ? '' : ' disabled') + '>' +
                (sel ? 'Change' : (avail.length ? esc(cat.cta) : (opts.length ? 'View Options' : 'Unavailable'))) +
              '</button>' +
              (sel ? '<button type="button" class="nj-tile__rm" data-nj-setup-remove="' + cat.key + '" aria-label="Remove ' + esc(cat.label) + '">Remove</button>' : '') +
            '</span>' +
          '</div>'
        );
      }).join('');

      if (setupLines) {
        var totals = root.__njLastTotals || calculateTotals();
        var vt = displayVariantTitle(state.mainVariant);
        var kindLabel = String(mainProduct.kind || '').toLowerCase() === 'desktop' ? 'Desktop' : 'Device';
        var rows = [];
        rows.push([kindLabel + (vt ? ' (' + vt + ')' : '') + (totals.qty > 1 ? ' \u00d7 ' + totals.qty : ''), formatINR(totals.mainTotal), false]);
        rows.push(['Warranty', totals.wty ? totals.wty.label + ' \u00b7 +' + formatINR(totals.wtyTotal) : 'Free 6 Months \u00b7 Included', !totals.wty]);
        SETUP_CATS.forEach(function (cat) {
          var s = setupSelected(cat.key);
          rows.push([cat.label, s ? '+' + formatINR(s.price) : 'Not selected', !s]);
        });
        setupLines.innerHTML = rows.map(function (r) {
          return '<div class="nj-setup__line"><dt>' + esc(r[0]) + '</dt><dd' + (r[2] ? ' class="is-muted"' : '') + '>' + esc(r[1]) + '</dd></div>';
        }).join('');
        Array.prototype.forEach.call(root.querySelectorAll('[data-nj-setup-total]'), function (el) { el.textContent = formatINR(totals.finalTotal); });
        var cntEl = root.querySelector('[data-nj-setup-count]');
        if (cntEl) cntEl.textContent = totals.selectedList.length ? '(' + (1 + totals.selectedList.length) + ' items)' : '';
        if (setupNote) setupNote.hidden = !totals.selectedList.length;
      }
    }

    function openSheet(key) {
      var cat = SETUP_CATS.filter(function (c) { return c.key === key; })[0];
      if (!cat || !sheet) return;
      sheetKey = key;
      sheetTitle.textContent = cat.title;
      sheetSub.textContent = cat.sub;
      var sel = setupSelected(key);
      var opts = setupOptions(key);
      var html = '<button type="button" role="radio" class="nj-opt nj-opt--none' + (sel ? '' : ' is-selected') + '" aria-checked="' + (sel ? 'false' : 'true') + '" data-nj-opt="">' +
        '<span class="nj-opt__body"><span class="nj-opt__name">No ' + esc(cat.label.toLowerCase()) + '</span></span>' +
        '<span class="nj-opt__radio" aria-hidden="true"></span></button>';
      html += opts.map(function (o) {
        var on = !!(sel && String(sel.variantId) === String(o.variantId));
        return '<button type="button" role="radio" class="nj-opt' + (on ? ' is-selected' : '') + (o.available ? '' : ' is-oos') + '" aria-checked="' + (on ? 'true' : 'false') + '"' + (o.available ? '' : ' disabled') + ' data-nj-opt="' + esc(o.variantId) + '">' +
          '<span class="nj-opt__media">' + (o.image ? '<img src="' + esc(o.image) + '" alt="" loading="lazy" width="72" height="56">' : SETUP_ICONS[key]) + '</span>' +
          '<span class="nj-opt__body">' +
            (o.isSameBrand && o.available ? '<span class="nj-opt__rec">Recommended</span>' : '') +
            (o.optLabel ? '<span class="nj-opt__size">' + esc(o.optLabel) + '</span>' : '') +
            '<span class="nj-opt__name">' + esc(o.title) + '</span>' +
            '<span class="nj-opt__price">' + (o.available ? esc(formatINR(o.price)) : 'Out of stock') + '</span>' +
          '</span>' +
          '<span class="nj-opt__radio" aria-hidden="true"></span></button>';
      }).join('');
      sheetList.innerHTML = html;
      if (typeof sheet.showModal === 'function') sheet.showModal();
      else sheet.setAttribute('open', '');
      var cur = sheetList.querySelector('.is-selected') || sheetList.querySelector('.nj-opt:not([disabled])');
      if (cur) cur.focus();
    }

    function closeSheet() {
      if (!sheet) return;
      if (typeof sheet.close === 'function' && sheet.open) sheet.close();
      else sheet.removeAttribute('open');
    }

    if (setupRoot) {
      setupRoot.addEventListener('click', function (e) {
        var openBtn = e.target.closest('[data-nj-setup-open]');
        if (openBtn && !openBtn.disabled) { openSheet(openBtn.getAttribute('data-nj-setup-open')); return; }
        var rmBtn = e.target.closest('[data-nj-setup-remove]');
        if (rmBtn) { setupSelect(rmBtn.getAttribute('data-nj-setup-remove'), null); return; }
        var tile = e.target.closest('[data-nj-tile]');
        if (tile && tile.classList.contains('is-clickable')) { openSheet(tile.getAttribute('data-nj-tile')); return; }
        if (e.target.closest('[data-nj-sheet-close]')) { closeSheet(); return; }
        var opt = e.target.closest('[data-nj-opt]');
        if (opt && !opt.disabled && sheetKey) {
          var vid = opt.getAttribute('data-nj-opt');
          var item = vid ? setupOptions(sheetKey).filter(function (o) { return String(o.variantId) === vid && o.available; })[0] || null : null;
          var key = sheetKey;
          setupSelect(key, item);
          closeSheet();
          var back = setupRoot.querySelector('[data-nj-setup-open="' + key + '"]');
          if (back) back.focus();
          return;
        }
        if (sheet && e.target === sheet) closeSheet(); // click on the backdrop
      });
    }

    /* ---- Warranty: 1 / 2 years selects the product's own warranty variant ----
       So the price reaches Add to cart, Buy it now and checkout through the normal variant.
       window.__njWtyChoice tells nj-pdp-variant-picker.js not to reset it to Free 6 Months. */
    function applyWarrantyChoice(key) {
      var opt = null;
      for (var i = 0; i < activeWarrantyOptions.length; i++) {
        if (activeWarrantyOptions[i].key === key) opt = activeWarrantyOptions[i];
      }
      if (opt && opt.variantId) { window.__njWtyChoice = null; return; } // separate warranty product: added as its own cart line
      if (warrantyOptIdx < 0 || !state.mainVariant) return;
      if (!opt) {
        window.__njWtyChoice = null;
        var base = resolveBaseVariantFor(state.mainVariant);
        if (base) selectNativeValue(warrantyOptIdx, base.options[warrantyOptIdx]);
        return;
      }
      var src = null;
      for (var j = 0; j < variants.length; j++) {
        if (String(variants[j].id) === String(opt.legacySourceVariantId)) src = variants[j];
      }
      if (src) {
        window.__njWtyChoice = src.options[warrantyOptIdx];
        selectNativeValue(warrantyOptIdx, window.__njWtyChoice);
      }
    }

    /* Separate warranty products are in use: the product's old paid warranty values are hidden and the
       device stays on its Free 6 Months variant, so a customer can never be charged for two warranties. */
    var retireTries = 0, retireTimer = null;
    function retireOldWarrantyValues(actual) {
      if (warrantyOptIdx < 0 || !actual || !Array.isArray(actual.options)) return;
      if (!activeWarrantyOptions.some(function (o) { return o.variantId; })) return;
      var base = resolveBaseVariantFor(actual);
      if (!base || !isBaseWarrantyValue(base.options[warrantyOptIdx])) return; // only a paid variant is in stock
      Array.prototype.forEach.call(document.querySelectorAll('[data-index="option' + (warrantyOptIdx + 1) + '"][data-product-loop-variants] .variant-option'), function (li) {
        var inp = li.querySelector('input');
        if (inp && !isBaseWarrantyValue(inp.value) && !li.classList.contains('hidden')) li.classList.add('hidden');
      });
      if (isBaseWarrantyValue(actual.options[warrantyOptIdx])) { retireTries = 0; return; }
      if (retireTimer || retireTries >= 5) return; // theme.js may still be loading: try again, a few times only
      retireTries++;
      window.__njWtyChoice = null;
      var baseValue = base.options[warrantyOptIdx];
      var radio = Array.prototype.filter.call(scope.querySelectorAll('[data-index="option' + (warrantyOptIdx + 1) + '"][data-product-loop-variants] input'), function (inp) { return inp.value === baseValue; })[0];
      retireTimer = setTimeout(function () { retireTimer = null; syncFromMainProduct(); }, 2500);
      if (radio && radio.checked) radio.dispatchEvent(new Event('change', { bubbles: true }));
      else selectNativeValue(warrantyOptIdx, baseValue);
    }

    /* The selected Shopify variant is the source of truth for a variant-priced warranty. */
    function syncWarrantyKeyFromVariant(actual) {
      if (warrantyOptIdx < 0 || !actual || !Array.isArray(actual.options)) return false;
      if (activeWarrantyOptions.some(function (o) { return o.variantId; })) return false;
      var val = actual.options[warrantyOptIdx];
      var k = isBaseWarrantyValue(val) ? 'none' : (classifyWarrantyDurationKey(val) || 'none');
      if (!activeWarrantyOptions.some(function (o) { return o.key === k; })) k = 'none';
      if (k === state.warrantyKey) return false;
      state.warrantyKey = k;
      return true;
    }

    /* Configurations of this product that offer a paid warranty (shown when the current one has none). */
    function configsWithUpgrades() {
      var seen = {};
      var out = [];
      if (warrantyOptIdx < 0) return out;
      variants.forEach(function (v) {
        if (!v || !v.available || !Array.isArray(v.options)) return;
        if (classifyWarrantyDurationKey(v.options[warrantyOptIdx]) !== 'add_1y') return;
        var t = displayVariantTitle(v);
        if (t && !seen[t]) { seen[t] = true; out.push(t); }
      });
      return out;
    }

    /* ---- Cart: the device and its chosen add-ons go in ONE request ----
       The theme's Add to cart (assets/cart.js) posts the product form as FormData. When add-ons are
       chosen, that request is rewritten into Shopify's items[] format, so the cart drawer it renders
       already holds everything. Nothing changes when no add-ons are chosen. */
    function addonCartItems() {
      var out = [];
      var wty = selectedWarrantyObj();
      if (wty && wty.variantId) out.push({ id: wty.variantId, type: 'warranty' });
      if (state.selectedMonitor) out.push({ id: state.selectedMonitor.variantId, type: 'monitor' });
      if (state.selectedKbMouse) out.push({ id: state.selectedKbMouse.variantId, type: 'keyboard_mouse' });
      Object.keys(state.selectedAccessories).forEach(function (k) {
        out.push({ id: state.selectedAccessories[k].variantId, type: 'speaker' });
      });
      return out;
    }

    function ensureFormVariantId() {
      var form =
        (formId && document.getElementById(formId)) ||
        scope.querySelector('form[action*="/cart/add"]');
      if (!form) return { form: null, id: state.mainVariant ? String(state.mainVariant.id) : '' };
      var idInp = form.querySelector('[name="id"]');
      var val = idInp && idInp.value ? String(idInp.value) : (state.mainVariant ? String(state.mainVariant.id) : '');
      if (idInp) {
        if (idInp.disabled) idInp.disabled = false;
        if (!idInp.value && val) idInp.value = val;
      }
      return { form: form, id: val };
    }

    if (!window.__njAddonFetchWrapped && window.fetch) {
      window.__njAddonFetchWrapped = true;
      var nativeFetch = window.fetch;
      window.fetch = function (input, init) {
        try {
          var url = typeof input === 'string' ? input : (input && input.url) || '';
          var body = init && init.body;
          if (/\/cart\/add(\.js)?(\?|$)/.test(url) && typeof FormData !== 'undefined' && body instanceof FormData && !body.has('items[0][id]')) {
            var extra = addonCartItems();
            var id = body.get('id') || getSelectedVariantId() || (state.mainVariant ? String(state.mainVariant.id) : '');
            if (id && !body.get('id')) body.set('id', id);
            if (extra.length && id && String(id) === String(getSelectedVariantId() || id)) {
              var qty = parseInt(body.get('quantity'), 10) || 1;
              var nf = new FormData();
              body.forEach(function (v, k) {
                if (k === 'id' || k === 'quantity') return;
                var m = /^properties\[(.*)\]$/.exec(k);
                if (m) nf.append('items[0][properties][' + m[1] + ']', v);
                else nf.append(k, v);
              });
              nf.append('items[0][id]', id);
              nf.append('items[0][quantity]', qty);
              var forTitle = String(mainProduct.title || '').split('|')[0].trim();
              extra.forEach(function (it, i) {
                var n = i + 1;
                nf.append('items[' + n + '][id]', it.id);
                nf.append('items[' + n + '][quantity]', it.type === 'warranty' ? qty : 1);
                nf.append('items[' + n + '][properties][Add-on for]', forTitle);
                nf.append('items[' + n + '][properties][_nj_addon_type]', it.type);
              });
              init = Object.assign({}, init, { body: nf });
            }
          }
        } catch (err) {
          if (window.console && console.warn) console.warn('[NJ Addons] fetch rewrite skipped:', err);
        }
        return nativeFetch.call(this, input, init);
      };
    }

    /* Buy it now skips the cart, so with a paid warranty or add-on chosen, add everything to the cart instead */
    document.addEventListener('click', function (e) {
      var buyBtn = e.target.closest && e.target.closest('#breeze-area-cover, #breeze-area-cover-desktop, .nj-mbar__buy');
      /* The cart drawer's Checkout button has the same id (breeze-area-cover): leave it alone, or it adds everything again */
      if (!buyBtn || buyBtn.closest('.cart-drawer, [data-cart-wrapper], .quickview-drawer') || !addonCartItems().length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      handleLocalAddToCart(buyBtn);
    }, true);

    function renderRecommendations() {
      renderMonitorDropdown();

      if (kbmSection && kbmList) {
        if (sortedKbMouse.items.length) {
          kbmSection.hidden = false;
          if (kbmFallbackNote) {
            if (sortedKbMouse.usedFallback && mainProduct.brand) {
              kbmFallbackNote.hidden = false;
              kbmFallbackNote.textContent = mainProduct.brand + ' keyboard & mouse combos are currently unavailable — showing compatible options.';
            } else {
              kbmFallbackNote.hidden = true;
            }
          }
          kbmList.innerHTML = sortedKbMouse.items.slice(0, 1).map(function (it) {
            var isSel = !!(state.selectedKbMouse && String(state.selectedKbMouse.variantId) === String(it.variantId));
            return buildAddonCardHtml(it, 'kb_mouse', isSel);
          }).join('');
          if (kbmBadge) {
            kbmBadge.hidden = !state.selectedKbMouse;
            if (state.selectedKbMouse) kbmBadge.textContent = '1 Added';
          }
        } else {
          kbmSection.hidden = true;
        }
      }

      var hasSpeakers = sortedSpeakers.items.length > 0;
      var hasOthers = false; // desktops show only monitor, keyboard & mouse and speakers
      if (setupSection) {
        setupSection.hidden = !(hasSpeakers || hasOthers);
        if (speakersGroup && speakersList) {
          speakersGroup.hidden = !hasSpeakers;
          if (hasSpeakers) {
            speakersList.innerHTML = sortedSpeakers.items.slice(0, 1).map(function (it) {
              var isSel = !!state.selectedAccessories[String(it.variantId)];
              return buildAddonCardHtml(it, 'speaker', isSel);
            }).join('');
          }
        }
        if (otherAccGroup && otherAccList) {
          otherAccGroup.hidden = !hasOthers;
          if (hasOthers) {
            otherAccList.innerHTML = sortedOthers.items.slice(0, 6).map(function (it) {
              var isSel = !!state.selectedAccessories[String(it.variantId)];
              return buildAddonCardHtml(it, 'accessory', isSel);
            }).join('');
          }
        }
        if (setupBadge) {
          var selCount = Object.keys(state.selectedAccessories).length;
          setupBadge.hidden = selCount === 0;
          if (selCount > 0) setupBadge.textContent = selCount + ' Added';
        }
      }
    }

    function selectedWarrantyObj() {
      if (state.warrantyKey === 'none') return null;
      for (var i = 0; i < activeWarrantyOptions.length; i++) {
        if (activeWarrantyOptions[i].key === state.warrantyKey) return activeWarrantyOptions[i];
      }
      return null;
    }

    function displayVariantTitle(v) {
      if (!v || !Array.isArray(v.options)) return '';
      var parts = [];
      for (var i = 0; i < v.options.length; i++) {
        if (i === warrantyOptIdx) continue;
        if (v.options[i] && v.options[i] !== 'Default Title') parts.push(v.options[i]);
      }
      return parts.join(' / ');
    }

    function calculateTotals() {
      var qty = state.quantity || 1;
      var mainUnit = state.mainVariant ? (Number(state.mainVariant.price) || 0) : 0;
      var mainCompare = state.mainVariant ? (Number(state.mainVariant.compare_at_price) || 0) : 0;
      var mainTotal = mainUnit * qty;

      var wty = selectedWarrantyObj();
      var wtyTotal = wty ? (Number(wty.price) || 0) * qty : 0;

      var addonsTotal = 0;
      var addonsCompare = 0;
      var selectedList = [];

      if (state.selectedMonitor) {
        var mp = Number(state.selectedMonitor.price) || 0;
        var mc = Number(state.selectedMonitor.compareAtPrice) || 0;
        addonsTotal += mp;
        addonsCompare += mc > mp ? mc : mp;
        selectedList.push({ role: 'monitor', item: state.selectedMonitor });
      }
      if (state.selectedKbMouse) {
        var kp = Number(state.selectedKbMouse.price) || 0;
        var kc = Number(state.selectedKbMouse.compareAtPrice) || 0;
        addonsTotal += kp;
        addonsCompare += kc > kp ? kc : kp;
        selectedList.push({ role: 'kb_mouse', item: state.selectedKbMouse });
      }
      Object.keys(state.selectedAccessories).forEach(function (vid) {
        var it = state.selectedAccessories[vid];
        if (!it) return;
        var ap = Number(it.price) || 0;
        var ac = Number(it.compareAtPrice) || 0;
        addonsTotal += ap;
        addonsCompare += ac > ap ? ac : ap;
        selectedList.push({ role: it.category === 'speaker' ? 'speaker' : 'accessory', item: it });
      });

      var finalTotal = mainTotal + wtyTotal + addonsTotal;
      var compareTotal = (mainCompare > mainUnit ? mainCompare * qty : mainTotal) + wtyTotal + addonsCompare;
      var savings = compareTotal > finalTotal ? compareTotal - finalTotal : 0;
      var itemCount = qty + (wty ? qty : 0) + selectedList.length;

      return {
        qty: qty,
        mainUnit: mainUnit,
        mainTotal: mainTotal,
        wty: wty,
        wtyTotal: wtyTotal,
        selectedList: selectedList,
        finalTotal: finalTotal,
        compareTotal: compareTotal,
        savings: savings,
        itemCount: itemCount
      };
    }

    function syncMobileStickyBar(totals) {
      var mbar = document.querySelector('.nj-mbar');
      if (!mbar) return;
      mbar.classList.add('nj-mbar--addons');

      var pBox = mbar.querySelector('.nj-mbar__p');
      if (pBox && !pBox.querySelector('[data-nj-mbar-meta]')) {
        pBox.innerHTML =
          '<div class="nj-mbar__price-line">' +
            '<b data-nj-mbar-price></b>' +
            '<s data-nj-mbar-compare hidden></s>' +
          '</div>' +
          '<span data-nj-mbar-meta></span>';
      }

      var pNow = mbar.querySelector('[data-nj-mbar-price]');
      var pCmp = mbar.querySelector('[data-nj-mbar-compare]');
      var pMeta = mbar.querySelector('[data-nj-mbar-meta]');
      var atc = mbar.querySelector('.nj-mbar__atc');
      var buy = mbar.querySelector('.nj-mbar__buy');

      if (pNow) pNow.textContent = formatINR(totals.finalTotal);
      if (pCmp) {
        var displayCmp = (state.mainVariant && Number(state.mainVariant.compare_at_price) > Number(state.mainVariant.price))
          ? (Number(state.mainVariant.compare_at_price) * totals.qty)
          : 0;
        pCmp.hidden = !(totals.savings > 0 && displayCmp > 0);
        if (totals.savings > 0 && displayCmp > 0) pCmp.textContent = formatINR(displayCmp);
      }
      if (pMeta) {
        if (totals.savings > 0) {
          pMeta.textContent = 'Save ' + formatINR(totals.savings) + ' · ' + totals.itemCount + (totals.itemCount === 1 ? ' item' : ' items');
        } else {
          pMeta.textContent = totals.itemCount + (totals.itemCount === 1 ? ' item selected' : ' items selected');
        }
      }

      var avail = !!(state.mainVariant && state.mainVariant.available);
      if (atc) {
        if (!isAdding) {
          atc.disabled = !avail;
          atc.textContent = avail ? 'Add to Cart' : 'Sold Out';
        }
        if (!atc.dataset.njAddonBound) {
          atc.dataset.njAddonBound = '1';
          atc.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopImmediatePropagation();
            handleLocalAddToCart(atc);
          }, true);
        }
      }
      // Hide duplicate single-item Buy Now on mobile when add-ons are attached
      if (buy) {
        var hasAddons = !!totals.selectedList.length; // warranty rides on the variant, so Buy Now stays valid
        buy.hidden = hasAddons;
      }
    }

    function renderSummary() {
      var totals = calculateTotals();
      if (sumMainTitle) sumMainTitle.textContent = String(mainProduct.title || '').split('|')[0].trim();
      if (sumMainVariant) {
        var vt = displayVariantTitle(state.mainVariant);
        sumMainVariant.textContent = vt ? vt + (totals.qty > 1 ? ' × ' + totals.qty : '') : (totals.qty > 1 ? 'Qty ' + totals.qty : '');
      }
      if (sumMainPrice) sumMainPrice.textContent = formatINR(totals.mainTotal);

      if (sumWtyLabel && sumWtyPrice) {
        if (totals.wty) {
          sumWtyLabel.textContent = 'Free 6 Months + ' + totals.wty.label + (totals.qty > 1 ? ' (×' + totals.qty + ')' : '');
          sumWtyPrice.textContent = '+' + formatINR(totals.wtyTotal);
          sumWtyPrice.classList.remove('is-free');
        } else {
          sumWtyLabel.textContent = (data.warranty && data.warranty.includedTitle) || 'Free 6 Months Warranty';
          sumWtyPrice.textContent = 'Included';
          sumWtyPrice.classList.add('is-free');
        }
      }

      if (wtySection) wtySection.classList.toggle('has-upgrade', !!totals.wty);
      var wtyHead = totals.wty ? warrantyHeading(totals.wty.label) : null;
      if (wtyTitle) wtyTitle.textContent = wtyHead ? wtyHead.title : wtyTitleBase;
      if (wtyStatusPill) wtyStatusPill.textContent = wtyHead ? wtyHead.total + ' total' : (data.warranty && data.warranty.includedBadge) || 'Included';
      if (wtyBadge) {
        if (totals.wty) {
          wtyBadge.hidden = false;
          wtyBadge.textContent = '+' + formatINR(totals.wtyTotal);
        } else {
          wtyBadge.hidden = true;
          wtyBadge.textContent = '';
        }
      }
      if (wtySub) {
        if (totals.wty) {
          wtySub.textContent = wtyHead ? '6 months free + ' + wtyHead.extra + ' extra' : 'Extended: ' + totals.wty.label + ' selected';
        } else if (activeWarrantyOptions.length) {
          var labels = activeWarrantyOptions.map(function (o) { return o.label.replace(/^Additional\s+/i, ''); });
          wtySub.textContent = 'Optional upgrade available (' + labels.join(' / ') + ')';
        } else {
          wtySub.textContent = 'Automatically included with your purchase';
        }
      }

      if (sumAddons) {
        sumAddons.innerHTML = totals.selectedList.map(function (entry) {
          var it = entry.item;
          return (
            '<li class="nj-sum__line">' +
              '<div class="nj-sum__line-info">' +
                '<span class="nj-sum__line-name">' + esc(it.title) + '</span>' +
                (it.brand ? '<span class="nj-sum__line-meta">' + esc(it.brand) + '</span>' : '') +
              '</div>' +
              '<div class="nj-sum__line-right">' +
                '<span class="nj-sum__line-price">+' + esc(formatINR(it.price)) + '</span>' +
                '<button type="button" class="nj-sum__rm" data-nj-sum-remove data-role="' + esc(entry.role) + '" data-variant-id="' + esc(it.variantId) + '" aria-label="Remove ' + esc(it.title) + '">Remove</button>' +
              '</div>' +
            '</li>'
          );
        }).join('');
      }

      if (sumCount) sumCount.textContent = totals.itemCount + (totals.itemCount === 1 ? ' item' : ' items');
      if (sumTotal) sumTotal.textContent = formatINR(totals.finalTotal);
      if (sumCompare) {
        sumCompare.hidden = !(totals.savings > 0);
        if (totals.savings > 0) sumCompare.textContent = formatINR(totals.compareTotal);
      }
      if (sumSavings) {
        sumSavings.hidden = !(totals.savings > 0);
        if (totals.savings > 0) sumSavings.textContent = 'You save ' + formatINR(totals.savings);
      }

      var avail = !!(state.mainVariant && state.mainVariant.available);
      if (sumAtcBtn) sumAtcBtn.disabled = !avail;
      if (sumAtcText) sumAtcText.textContent = avail ? 'Add to Cart' : 'Sold Out';

      /* Only add warranty price on top of base variant when warranty is a separate service product.
         Legacy variant-delta warranties already carry the increased price inside v.p. */
      var unitWtyPaise = (totals.wty && totals.wty.variantId) ? (Number(totals.wty.price) || 0) : 0;
      var unitCombinedPaise = totals.mainUnit + (totals.wty ? (Number(totals.wty.price) || 0) : 0);
      window.__njWarrantyAddonPaise = unitWtyPaise;
      window.__njWarrantyAddonLabel = (totals.wty && totals.wty.variantId) ? totals.wty.label : '';
      if (typeof window.__njPdpPriceRefresh === 'function') {
        window.__njPdpPriceRefresh();
      }
      if (typeof window.__njEmiSetPrice === 'function') {
        window.__njEmiSetPrice(unitCombinedPaise);
      }
      var emiEl = document.getElementById('emi-value');
      if (emiEl && unitCombinedPaise > 0) {
        emiEl.textContent = formatINR(Math.round(unitCombinedPaise * 1.05 / 12));
      }
      document.dispatchEvent(new CustomEvent('nj:warranty-changed', {
        detail: {
          key: state.warrantyKey,
          label: totals.wty ? totals.wty.label : ((data.warranty && data.warranty.includedTitle) || 'Free 6 Months Warranty'),
          pricePaise: unitWtyPaise,
          unitTotalPaise: unitCombinedPaise,
          totalPaise: totals.finalTotal
        }
      }));

      syncMobileStickyBar(totals);
      root.__njLastTotals = totals;
      renderSetup();
    }

    /* ---- Local Cart Payload Preparation (No Remote Requests) ---- */
    function buildCartPayload() {
      if (!state.mainVariant) return null;
      var totals = calculateTotals();
      var lineId = 'nj-' + mainProduct.id + '-' + state.mainVariant.id + '-' + Date.now().toString(36);
      var items = [
        {
          id: Number(state.mainVariant.id),
          quantity: totals.qty,
          properties: {
            _line_id: lineId,
            _included_warranty: 'Free 6 Months Warranty'
          }
        }
      ];

      if (totals.wty) {
        items.push({
          id: totals.wty.variantId ? Number(totals.wty.variantId) : null,
          quantity: totals.qty, // stays synced 1:1 with main device quantity
          warrantyKey: totals.wty.key,
          label: totals.wty.label,
          unitPrice: totals.wty.price,
          requiresShopifyServiceProduct: !totals.wty.variantId,
          properties: {
            _addon_for: lineId,
            _addon_type: 'warranty',
            _warranty_plan: totals.wty.key
          }
        });
      }

      totals.selectedList.forEach(function (entry) {
        items.push({
          id: Number(entry.item.variantId),
          quantity: 1,
          label: entry.item.title,
          unitPrice: entry.item.price,
          properties: {
            _addon_for: lineId,
            _addon_type: entry.role
          }
        });
      });

      return {
        lineId: lineId,
        totalPaise: totals.finalTotal,
        items: items
      };
    }

    var isAdding = false;

    function showCartToast(message) {
      var existing = document.getElementById('nj-addon-toast');
      if (!existing) {
        existing = document.createElement('div');
        existing.id = 'nj-addon-toast';
        existing.setAttribute('role', 'alert');
        existing.style.cssText = 'position:fixed;left:12px;right:12px;bottom:84px;z-index:2147483300;background:#1F2A3D;color:#fff;padding:12px 14px;border-radius:10px;font-size:13.5px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.22);text-align:center;';
        document.body.appendChild(existing);
      }
      existing.textContent = message;
      existing.hidden = false;
      clearTimeout(existing.__njT);
      existing.__njT = setTimeout(function () { existing.hidden = true; }, 4500);
    }

    function openCartDrawerFromResponse(cart) {
      var sectionId = 'ajax-cart-drawer';
      var cartDrawer = document.querySelector('#ajax-cart-drawer[data-side-drawer]') || document.querySelector('.cart-drawer');
      var cartBody = document.querySelector('[data-cart-drwaer-body]');
      if (!cart || !cart.sections || !cart.sections[sectionId] || !cartDrawer || !cartBody) {
        var rootUrl = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
        window.location.href = rootUrl + 'cart';
        return;
      }
      var parsed = new DOMParser().parseFromString(cart.sections[sectionId], 'text/html');
      var updatedSection = parsed.querySelector('.shopify-section');
      if (!updatedSection) {
        var fallbackRoot = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
        window.location.href = fallbackRoot + 'cart';
        return;
      }
      cartBody.innerHTML = updatedSection.innerHTML;
      var wrapper = updatedSection.querySelector('[data-cart-wrapper]');
      var count = wrapper ? parseInt(wrapper.getAttribute('data-item-count'), 10) || 0 : 0;
      if (count > 0 && typeof window.getQuantityElement === 'function') window.getQuantityElement(cartBody);
      if (typeof window.cartCountUpdate === 'function') window.cartCountUpdate(count);
      if (typeof window.cartNoteUpdate === 'function') window.cartNoteUpdate();
      if (typeof window.getCartItemRemoveElements === 'function') window.getCartItemRemoveElements(cartDrawer);
      if (typeof window.cartGiftWrapElement === 'function') window.cartGiftWrapElement(cartDrawer);
      if (typeof window.cartTermhandlerClick === 'function') window.cartTermhandlerClick();
      if (typeof window.cartTermsHandler === 'function') window.cartTermsHandler();
      cartDrawer.style.display = 'flex';
      cartDrawer.classList.add('sidebar-visible');
      document.body.classList.add('no-scroll');
      document.dispatchEvent(new CustomEvent('cart:updated', { detail: cart }));
    }

    function directCartAdd(form, variantId, triggerBtn) {
      if (isAdding) return;
      isAdding = true;
      var prevText = triggerBtn ? triggerBtn.textContent : '';
      if (triggerBtn && triggerBtn.classList && (triggerBtn.classList.contains('nj-mbar__atc') || triggerBtn.classList.contains('nj-mbar__buy'))) {
        triggerBtn.disabled = true;
        triggerBtn.textContent = 'Adding…';
      }
      var finish = function () {
        isAdding = false;
        if (triggerBtn && triggerBtn.classList && (triggerBtn.classList.contains('nj-mbar__atc') || triggerBtn.classList.contains('nj-mbar__buy'))) {
          triggerBtn.disabled = false;
          triggerBtn.textContent = prevText || (triggerBtn.classList.contains('nj-mbar__buy') ? 'Buy Now' : 'Add to Cart');
        }
      };

      var execute = function () {
        var qty = getSelectedQuantity();
        var extra = addonCartItems();
        var fd = new FormData();
        fd.append('items[0][id]', variantId);
        fd.append('items[0][quantity]', qty);
        var forTitle = String(mainProduct.title || '').split('|')[0].trim();
        extra.forEach(function (it, i) {
          var n = i + 1;
          fd.append('items[' + n + '][id]', it.id);
          fd.append('items[' + n + '][quantity]', it.type === 'warranty' ? qty : 1);
          fd.append('items[' + n + '][properties][Add-on for]', forTitle);
          fd.append('items[' + n + '][properties][_nj_addon_type]', it.type);
        });
        fd.append('sections', 'ajax-cart-drawer');
        var addUrl = (typeof window.cartAddUrl !== 'undefined' && window.cartAddUrl)
          ? window.cartAddUrl
          : (((window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/') + 'cart/add.js');

        return window.fetch(addUrl, {
          method: 'POST',
          headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/javascript' },
          body: fd
        })
          .then(function (r) {
            return r.text().then(function (txt) {
              var json = null;
              try { json = JSON.parse(txt); } catch (e) {}
              return { ok: r.ok, status: r.status, data: json };
            });
          })
          .then(function (res) {
            if (!res.ok || (res.data && res.data.status && res.data.status >= 400)) {
              var msg = (res.data && (res.data.description || res.data.message)) || 'Could not add item to cart. Please try again.';
              showCartToast(msg);
              finish();
              return;
            }
            finish();
            if (typeof window.carType !== 'undefined' && window.carType === 'page') {
              var rootUrl = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
              window.location.href = rootUrl + 'cart';
              return;
            }
            openCartDrawerFromResponse(res.data);
          })
          .catch(function () {
            showCartToast('Network error while adding to cart. Please try again.');
            finish();
          });
      };

      if (window.NJQtyLimit && typeof window.NJQtyLimit.guardAdd === 'function' && form) {
        window.NJQtyLimit.guardAdd(form, triggerBtn, scope, execute).then(function (res) {
          if (res === false) finish();
        });
      } else {
        execute();
      }
    }

    function handleLocalAddToCart(triggerBtn) {
      if (!state.mainVariant || !state.mainVariant.available) return;
      var formInfo = ensureFormVariantId();
      var fromMobileBar = !!(triggerBtn && triggerBtn.classList && (triggerBtn.classList.contains('nj-mbar__atc') || triggerBtn.classList.contains('nj-mbar__buy')));
      var hasAddons = addonCartItems().length > 0;

      /* Mobile bar or explicit warranty/add-on checkout: post directly to /cart/add.js
         so hidden mobile ATC buttons, unattached window.load handlers, or disabled id inputs
         can never swallow the tap silently. */
      if ((fromMobileBar || hasAddons) && formInfo.id) {
        directCartAdd(formInfo.form, formInfo.id, triggerBtn);
        return;
      }

      var candidates = Array.prototype.slice.call(
        scope.querySelectorAll((formId ? '#' + CSS.escape(formId) + ' [data-add-to-cart], ' : '') + 'form[action*="/cart/add"] [data-add-to-cart]')
      );
      var realAtc =
        candidates.find(function (b) { return !b.disabled && b.offsetParent !== null; }) ||
        candidates.find(function (b) { return !b.disabled; });
      if (realAtc) { realAtc.click(); return; }
      if (formInfo.id) {
        directCartAdd(formInfo.form, formInfo.id, triggerBtn);
        return;
      }
      var payload = buildCartPayload();
      root.__njPreparedPayload = payload;
      document.dispatchEvent(new CustomEvent('nj:addons-cart-prepared', { detail: payload }));
      if (sumStatus && payload) {
        sumStatus.hidden = false;
        sumStatus.textContent =
          'Setup prepared locally (' + payload.items.length + (payload.items.length === 1 ? ' line item' : ' line items') +
          ' · Total ' + formatINR(payload.totalPaise) + '). Ready for Shopify /cart/add.js integration.';
      }
    }

    /* ---- Event Bindings ---- */
    function syncWarrantySelectionUI() {
      if (!wtyOptionsWrap) return;
      Array.prototype.forEach.call(wtyOptionsWrap.querySelectorAll('.nj-wty__opt'), function (opt) {
        var r = opt.querySelector('input[type="radio"]');
        var selected = !!(r && r.value === state.warrantyKey);
        if (r) r.checked = selected;
        opt.classList.toggle('is-selected', selected);
        var addBtn = opt.querySelector('[data-nj-wty-add]');
        if (addBtn) addBtn.textContent = selected ? 'Added' : 'Add';
      });
      syncWarrantyMenu();
    }

    function selectWarrantyKey(nextKey) {
      var normalized = nextKey || 'none';
      if (normalized !== 'none' && !activeWarrantyOptions.some(function (o) { return o.key === normalized; })) {
        normalized = 'none';
      }
      state.warrantyKey = normalized;
      applyWarrantyChoice(normalized);
      syncWarrantySelectionUI();
      renderSummary();
    }

    if (wtyOptionsWrap) {
      wtyOptionsWrap.addEventListener('click', function (e) {
        if (e.target.closest('[data-nj-wty-toggle]')) {
          setWarrantyMenu(!wtyMenuOpen);
          return;
        }
        var lab = e.target.closest('.nj-wty__opt');
        if (!lab) return;
        var r = lab.querySelector('input[type="radio"]');
        if (!r) return;
        e.preventDefault();
        /* tapping an added warranty again removes it */
        if (state.warrantyKey === r.value) {
          if (r.value !== 'none') selectWarrantyKey('none');
          return;
        }
        selectWarrantyKey(r.value);
      });
      wtyOptionsWrap.addEventListener('change', function (e) {
        var r = e.target;
        if (!r || r.type !== 'radio') return;
        if (state.warrantyKey === r.value) return;
        selectWarrantyKey(r.value);
      });
    }

    function toggleAddonItem(role, variantId) {
      var vid = String(variantId);
      if (role === 'monitor') {
        if (state.selectedMonitor && String(state.selectedMonitor.variantId) === vid) {
          state.selectedMonitor = null;
        } else {
          state.selectedMonitor = monitorPool().find(function (it) { return String(it.variantId) === vid; }) || null;
        }
      } else if (role === 'kb_mouse') {
        if (state.selectedKbMouse && String(state.selectedKbMouse.variantId) === vid) {
          state.selectedKbMouse = null;
        } else {
          state.selectedKbMouse = sortedKbMouse.items.find(function (it) { return String(it.variantId) === vid; }) || null;
        }
      } else {
        if (state.selectedAccessories[vid]) {
          delete state.selectedAccessories[vid];
        } else {
          var pool = sortedSpeakers.items.concat(sortedOthers.items);
          var found = pool.find(function (it) { return String(it.variantId) === vid; });
          if (found) state.selectedAccessories[vid] = found;
        }
      }
      renderRecommendations();
      renderSummary();
    }

    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-nj-addon-toggle]');
      if (btn) {
        var card = btn.closest('[data-nj-addon-card]');
        if (card) toggleAddonItem(card.getAttribute('data-role'), card.getAttribute('data-variant-id'));
        return;
      }
      var rm = e.target.closest('[data-nj-sum-remove]');
      if (rm) {
        toggleAddonItem(rm.getAttribute('data-role'), rm.getAttribute('data-variant-id'));
        return;
      }
      if (e.target.closest('[data-nj-addons-atc]')) {
        handleLocalAddToCart();
      }
    });

    function syncFromMainProduct() {
      var vid = getSelectedVariantId();
      var actual = resolveVariantById(vid);
      var resolved = resolveBaseVariantFor(actual);
      var qty = getSelectedQuantity();
      var changed = !state.mainVariant || (resolved && String(resolved.id) !== String(state.mainVariant.id)) || qty !== state.quantity;
      if (resolved) state.mainVariant = resolved;
      state.quantity = qty;
      if (changed) {
        renderWarrantyOptions();
        renderSd();
        renderSummary();
      }
      if (syncWarrantyKeyFromVariant(actual)) {
        syncWarrantySelectionUI();
        renderSummary();
      }
      retireOldWarrantyValues(actual);
    }

    document.addEventListener('change', function () { setTimeout(syncFromMainProduct, 40); });
    document.addEventListener('input', function (e) {
      if (e.target && e.target.matches('[data-quantity-input], input[name="quantity"]')) {
        setTimeout(syncFromMainProduct, 20);
      }
    });
    ['variant:changed', 'variantChange', 'variant-change'].forEach(function (ev) {
      document.addEventListener(ev, function () { setTimeout(syncFromMainProduct, 40); });
    });

    // Initial render
    state.mainVariant = resolveBaseVariantFor(resolveVariantById(getSelectedVariantId()));
    state.quantity = getSelectedQuantity();
    setupSd();
    renderWarrantyOptions();
    renderSd();
    renderRecommendations();
    if (syncWarrantyKeyFromVariant(resolveVariantById(getSelectedVariantId()))) syncWarrantySelectionUI();
    renderSummary();
    if (wtySection) wtySection.hidden = false; // the snippet starts hidden so the half-built card never flashes on page load

    retireOldWarrantyValues(resolveVariantById(getSelectedVariantId()));
    setTimeout(syncFromMainProduct, 600); // theme.js refreshes the option lists after load
    setTimeout(syncFromMainProduct, 1800);

    // Ensure mobile sticky bar stays synced after nj-mobile-pdp.js mounts it or on viewport resize
    setTimeout(function () { renderSummary(); }, 350);
    setTimeout(function () { renderSummary(); }, 1000);
    window.addEventListener('resize', function () {
      clearTimeout(root.__njResizeT);
      root.__njResizeT = setTimeout(renderSummary, 200);
    });

    window.NJProductAddons = {
      getState: function () { return state; },
      calculateTotals: calculateTotals,
      buildCartPayload: buildCartPayload,
      sync: syncFromMainProduct,
      selectWarrantyKey: selectWarrantyKey,
      getWarrantyMenu: warrantyMenuInfo,
      setWarrantyMenu: setWarrantyMenu,
      getWarrantyAddonPaise: function () {
        var w = selectedWarrantyObj();
        return w ? (Number(w.price) || 0) : 0;
      },
      getWarrantySummaryLabel: function () {
        var w = selectedWarrantyObj();
        if (!w) return 'Free 6 Months';
        var h = warrantyHeading(w.label);
        return h ? h.total + ' total' : w.label.replace(/^Additional\s+/i, '+');
      },
      getWarrantyOptions: function () {
        var includedTitle = (data.warranty && data.warranty.includedTitle) || 'Free 6 Months Warranty';
        var out = [{
          key: 'none',
          label: includedTitle.replace(/\s*Warranty$/i, ''),
          desc: 'Comes with every device',
          pill: 'Included',
          price: 0,
          priceText: '₹0',
          selected: state.warrantyKey === 'none',
          included: true
        }];
        activeWarrantyOptions.forEach(function (opt) {
          var meta = warrantyHeading(opt.label);
          out.push({
            key: opt.key,
            label: warrantyName(opt.label),
            desc: meta ? ('6 months free + ' + meta.extra + ' extra') : 'Extended hardware protection',
            pill: meta ? meta.total + ' total' : '',
            price: Number(opt.price) || 0,
            priceText: '+' + formatINR(opt.price),
            selected: state.warrantyKey === opt.key,
            included: false
          });
        });
        return out;
      }
    };
  }

  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-nj-addons-root]'), initAddons);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
