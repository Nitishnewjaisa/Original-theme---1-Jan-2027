/* NJ EMI Offers - EMI Plans popup (added 23 Oct 2026, rebuilt 27 Nov 2026)
 *
 * Cardless EMI (Bajaj EMI Card, Snapmint): NewJaisa convenience fee.
 *   Change it in Online Store > Themes > Customize > Theme settings > EMI Offers
 *   "Tenures and charges" e.g. "3:5, 6:7, 9:10, 12:12" (months:fee%). Monthly = price x (1 + fee/100) / months.
 *
 * Credit Card EMI: bank-wise plans, same as the Breeze checkout (PayU EMI rates for NewJaisa,
 *   taken from PayU calculateEmi on 27 Nov 2026 and checked against the checkout). If a bank changes
 *   its rate, edit CC_BANKS below.
 *   r   = { months: annual interest % }  (reducing-balance EMI, exactly how the bank/PayU calculates it)
 *   fee = bank processing fee, charged once by the bank: f = fixed Rs, p = % of price, min/max in Rs,
 *         gst = true when the bank adds 18% GST, slab = [[up to Rs, fee], ...]
 *
 * Continue: guest -> Breeze login popup (openBreezeLoginModal); logged in -> Breeze Buy Now checkout.
 */
(() => {
  // product-blocks renders twice (main + sticky form), so this file can be included twice
  if (window.njEmiOffers) return;
  window.njEmiOffers = true;
  const d = document;
  const cfgEl = d.getElementById('emi-offers-config');
  const first = d.querySelector('[data-emi-open]');
  if (!cfgEl || !first) return;
  let cfg;
  try { cfg = JSON.parse(cfgEl.textContent); } catch (e) { return; }

  const CC_BANKS = {
    AUSF: { a: 'AU', n: 'AU Small Finance Bank', c: '#EC6608', r: { 3: 14, 6: 14, 9: 14, 12: 14, 18: 14, 24: 14 }, fee: { f: 199, gst: true } },
    AXIS: { a: 'AX', n: 'Axis Bank', c: '#97144D', r: { 3: 17, 6: 17, 9: 17, 12: 17, 18: 17, 24: 17 }, fee: { slab: [[50000, 299], [Infinity, 599]], gst: false } },
    BOB: { a: 'BOB', n: 'BOBCARD', c: '#F15A22', r: { 3: 16.99, 6: 16.99, 9: 15.99, 12: 15.99, 18: 15.99, 24: 15.99, 36: 15.99 }, fee: { f: 249, gst: true } },
    CANARA: { a: 'CB', n: 'Canara Bank', c: '#0091D5', r: { 3: 14, 6: 14, 9: 14, 12: 15, 18: 15, 24: 16 }, fee: { p: 2, min: 100, max: 499, gst: true } },
    DBS: { a: 'DBS', n: 'DBS Bank', c: '#E31B23', r: { 3: 15, 6: 15, 9: 15, 12: 16, 18: 16, 24: 16 }, fee: { f: 299, gst: true } },
    FDRL: { a: 'FB', n: 'Federal Bank', c: '#1F4E9C', r: { 3: 15.99, 6: 15.99, 9: 15.99, 12: 15.99, 18: 15.99 }, fee: { p: 1, min: 99, gst: true } },
    HSBC: { a: 'HSBC', n: 'HSBC Bank', c: '#DB0011', r: { 3: 15, 6: 15, 9: 15, 12: 15, 18: 15, 24: 15 }, fee: { f: 99, gst: true } },
    ICICI: { a: 'IC', n: 'ICICI Bank', c: '#B02A30', r: { 3: 15.99, 6: 15.99, 9: 15.99, 12: 15.99, 18: 15.99, 24: 15.99 }, fee: { p: 2.99, max: 299, gst: true } },
    IDBI: { a: 'IDBI', n: 'IDBI Bank', c: '#00836C', r: { 3: 13, 6: 13, 9: 13, 12: 13 }, fee: null },
    IDFC: { a: 'IDFC', n: 'IDFC FIRST Bank', c: '#9C1D27', r: { 3: 16, 6: 16, 9: 16, 12: 16, 15: 16, 18: 16, 24: 16, 36: 16 }, fee: { f: 249, gst: true } },
    INDUS: { a: 'IIB', n: 'IndusInd Bank', c: '#8B1D41', r: { 3: 17, 6: 16, 9: 16, 12: 16, 18: 16, 24: 16, 36: 16 }, fee: { f: 249, gst: true } },
    KOTAK: { a: 'KMB', n: 'Kotak Mahindra Bank', c: '#003874', r: { 3: 16, 6: 16, 9: 16, 12: 16, 18: 16, 24: 16 }, fee: { f: 249, gst: true } },
    ONEC: { a: 'ONE', n: 'One Card', c: '#111111', r: { 3: 16, 6: 16, 9: 16, 12: 16, 18: 16, 24: 16 }, fee: { p: 1, min: 99, gst: true } },
    RBL: { a: 'RBL', n: 'RBL Bank', c: '#21409A', r: { 3: 13, 6: 14, 9: 15, 12: 15, 18: 15, 24: 15 }, fee: { p: 1.5, min: 150, gst: true } },
    SCB: { a: 'SC', n: 'Standard Chartered Bank', c: '#0473EA', r: { 3: 11.88, 6: 14, 9: 15, 12: 15, 18: 15, 24: 15 }, fee: { p: 1, gst: true } },
    YES: { a: 'YES', n: 'Yes Bank', c: '#00518F', r: { 3: 16, 6: 16, 9: 16, 12: 16, 18: 16, 24: 16 }, fee: { f: 299, gst: true } }
  };

  const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmt = (n) => '₹' + nf.format(Math.round(n));
  const fmt2 = (n) => '₹' + nf2.format(n);
  const r2 = (n) => Math.round(n * 100) / 100;
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DEF = Math.max(0, parseFloat(cfg.def) || 0);

  // Order = order of the cards in the popup. group 0 = Cardless EMI, 1 = EMI on Card
  const OPTS = {
    bj: { name: 'Bajaj EMI Card', group: 0 },
    sm: { name: 'Snapmint', group: 0 },
    cc: { name: 'Credit Card EMI', group: 1 }
  };
  const GROUPS = ['Cardless EMI', 'EMI on Card'];
  const keys = Object.keys(OPTS).filter((k) => cfg[k] && cfg[k].on);
  const groups = GROUPS.map((g, i) => i).filter((i) => keys.some((k) => OPTS[k].group === i));
  if (!keys.length) return;

  let price = +first.dataset.price / 100;
  let dlg, trigger, group = groups[0], view = null, bank = null, pick = 0;

  // Reducing-balance EMI (same as PayU / the bank), rounded to paise
  const bankEmi = (P, rate, m) => { const i = rate / 1200, x = Math.pow(1 + i, m); return r2(P * i * x / (x - 1)); };
  const feeOf = (b) => {
    const f = CC_BANKS[b].fee; if (!f) return 0;
    let v = f.f != null ? f.f : f.slab ? f.slab.find((s) => price <= s[0])[1] : price * f.p / 100;
    if (f.min != null) v = Math.max(v, f.min);
    if (f.max != null) v = Math.min(v, f.max);
    return r2(f.gst ? v * 1.18 : v);
  };
  const bankPlans = (b) => Object.keys(CC_BANKS[b].r).map(Number).sort((a, c) => a - c).map((m) => {
    const rate = CC_BANKS[b].r[m], e = bankEmi(price, rate, m), total = r2(e * m);
    return { m, rate, e, total, interest: r2(total - price) };
  });
  // NewJaisa convenience-fee plans (Bajaj, Snapmint): "3:5, 6, 9:10" -> months:fee%
  const feePlans = (k) => String(cfg[k].t || '').split(',').map((x) => x.split(':'))
    .filter((a) => parseInt(a[0], 10) > 0)
    .map((a) => {
      const m = parseInt(a[0], 10);
      const raw = a[1] == null ? '' : String(a[1]).trim();
      const r = raw === '' || isNaN(parseFloat(raw)) ? DEF : Math.max(0, parseFloat(raw));
      const total = price * (1 + r / 100);
      return { m, r, total, e: total / m };
    })
    .sort((a, b) => a.m - b.m);
  const offReason = (k) => { const c = cfg[k];
    return c.min && price < c.min ? 'Available on orders of ' + fmt(c.min) + ' and above'
      : c.max && price > c.max ? 'Available on orders up to ' + fmt(c.max) : ''; };
  const minE = (k) => {
    const es = k === 'cc' ? [].concat.apply([], Object.keys(CC_BANKS).map((b) => bankPlans(b).map((p) => p.e))) : feePlans(k).map((p) => p.e);
    return es.length ? Math.min.apply(null, es) : null;
  };
  const noCost = (k) => k !== 'cc' && feePlans(k).some((p) => p.r === 0);
  const lowest = () => { let b = null;
    keys.forEach((k) => { if (offReason(k)) return; const e = minE(k); if (e != null && (b == null || e < b)) b = e; });
    return b; };

  const CARD_SVG = '<svg viewBox="0 0 32 24" width="34" height="26" aria-hidden="true"><rect x="1" y="1" width="30" height="22" rx="3" fill="#fff" stroke="currentColor" stroke-width="1.6"/><rect x="1" y="6" width="30" height="4" fill="currentColor"/><rect x="5" y="15" width="9" height="3" rx="1" fill="currentColor" opacity=".55"/></svg>';
  const logo = (k) => (k === 'bj' || k === 'sm')
    ? '<span class="emi-lg emi-lg--' + k + '" role="img" aria-label="' + OPTS[k].name + '"></span>'
    : '<span class="emi-ic">' + CARD_SVG + '</span>';
  const CHEV = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  const NEXT = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  // a = short label shown in the round bank badge
  const badge = (b) => '<span class="emi-bk" style="background:' + CC_BANKS[b].c + '" aria-hidden="true">' + CC_BANKS[b].a + '</span>';

  function cardsView() {
    const tabs = groups.length > 1 ? '<div class="emi-tabs" role="tablist">' + groups.map((g) =>
      '<button type="button" role="tab" class="emi-tab" data-emi-group="' + g + '" aria-selected="' + (g === group) + '">' + GROUPS[g] + '</button>').join('') + '</div>' : '';
    const cards = keys.filter((k) => OPTS[k].group === group).map((k) => {
      const off = offReason(k), e = minE(k);
      return '<button type="button" class="emi-card" data-emi-card="' + k + '"' + (off ? ' aria-disabled="true"' : '') + '>' +
        (!off && noCost(k) ? '<span class="emi-badge">No Cost EMI</span>' : '') +
        '<span class="emi-card__logo">' + logo(k) + '</span>' +
        '<span class="emi-card__name">' + OPTS[k].name + '</span>' +
        '<span class="emi-card__from">' + (off ? esc(off) : e != null ? 'starting ' + fmt(e) + '/ month' : 'Plans shown at checkout') + '</span></button>';
    }).join('');
    return tabs + '<div class="emi-cards">' + cards + '</div>';
  }

  function banksView() {
    const off = offReason('cc');
    if (off) return '<p class="emi-off">' + esc(off) + '</p>';
    return '<p class="emi-sub">Select your bank</p><div class="emi-banks">' + Object.keys(CC_BANKS).map((b) => {
      const ps = bankPlans(b), lo = Math.min.apply(null, ps.map((p) => p.e));
      return '<button type="button" class="emi-bank" data-emi-bank="' + b + '">' + badge(b) +
        '<span class="emi-bank__n">' + CC_BANKS[b].n + '<small>from ' + fmt(lo) + '/month</small></span>' + NEXT + '</button>';
    }).join('') + '</div>';
  }

  const planHead = (i, open, m, e) => '<button type="button" class="emi-plan__head" data-emi-plan="' + i + '" aria-expanded="' + open + '">' +
    '<span class="emi-plan__m">' + m + ' Months</span><span class="emi-plan__e"><b>' + e + '</b>/month ' + CHEV + '</span></button>';

  function bankPlanView(b) {
    const fee = feeOf(b), f = CC_BANKS[b].fee;
    let h = '<div class="emi-bankhead">' + badge(b) + '<span>' + CC_BANKS[b].n + ' Credit Card</span></div><p class="emi-sub">Select EMI Plan</p>';
    h += bankPlans(b).map((p, i) => {
      const open = i === pick;
      return '<div class="emi-plan' + (open ? ' is-open' : '') + '">' + planHead(i, open, p.m, fmt2(p.e)) +
        '<span class="emi-plan__rate">' + p.rate.toFixed(2) + '% interest p.a.</span>' +
        (open ? '<div class="emi-plan__body"><dl>' +
          '<div><dt>Price</dt><dd>' + fmt2(price) + '</dd></div>' +
          '<div><dt>Interest Charged (by bank)</dt><dd>' + fmt2(p.interest) + '</dd></div>' +
          '<div><dt>Processing Fee (by bank)</dt><dd' + (fee ? '>' + fmt2(fee) + (f && f.gst === false ? ' + GST' : '') : ' class="emi-free">Nil') + '</dd></div>' +
          '<div><dt>Total amount payable</dt><dd>' + fmt2(p.total) + '</dd></div>' +
          '<div class="emi-tot"><dt>EMI per month for ' + p.m + ' months</dt><dd>' + fmt2(p.e) + '</dd></div>' +
          '</dl></div>' : '') + '</div>';
    }).join('');
    h += '<p class="emi-note">Interest and processing fee are charged by your bank. Processing fee is charged once.</p>';
    if (cfg.cc.note) h += '<p class="emi-note">' + esc(cfg.cc.note) + '</p>';
    return h;
  }

  function feePlanView(k) {
    const off = offReason(k);
    if (off) return '<p class="emi-off">' + esc(off) + '</p>';
    const ps = feePlans(k);
    let h = '<p class="emi-sub">Select EMI Plan</p>';
    h += ps.length ? ps.map((p, i) => {
      const open = i === pick;
      return '<div class="emi-plan' + (open ? ' is-open' : '') + '">' + planHead(i, open, p.m, fmt(p.e)) +
        (open ? '<div class="emi-plan__body"><dl>' +
          '<div><dt>Product Price</dt><dd>' + fmt(price) + '</dd></div>' +
          '<div><dt>Convenience Fees By NewJaisa</dt><dd' + (p.r ? '>' + fmt(p.total - price) : ' class="emi-free">Free') + '</dd></div>' +
          '<div><dt>Shipping Charges</dt><dd class="emi-free">Free</dd></div>' +
          '<div class="emi-tot"><dt>Effective Price</dt><dd>' + fmt(p.total) + '</dd></div>' +
          '</dl></div>' : '') + '</div>';
    }).join('') : '<p class="emi-note">Tenures and charges are shown at checkout.</p>';
    if (cfg[k].note) h += '<p class="emi-note">' + esc(cfg[k].note) + '</p>';
    return h;
  }

  // What the current screen is: cards -> (cc) banks -> bank plans | (bj/sm) plans
  const screen = () => !view ? 'cards' : view === 'cc' ? (bank ? 'bank' : 'banks') : 'plans';

  function render() {
    if (!dlg) return;
    const s = screen();
    dlg.querySelector('[data-emi-back]').hidden = s === 'cards';
    dlg.querySelector('#emi-dlg-title').textContent = s === 'cards' ? 'EMI Plans' : OPTS[view].name;
    dlg.querySelector('.emi-body').innerHTML = s === 'cards' ? cardsView() : s === 'banks' ? banksView() : s === 'bank' ? bankPlanView(bank) : feePlanView(view);
    const canGo = s === 'bank' ? !!bankPlans(bank)[pick] : s === 'plans' ? !offReason(view) && !!feePlans(view)[pick] : false;
    const showGo = s === 'bank' || s === 'plans';
    dlg.querySelector('.emi-foot').innerHTML = (showGo ? '<button type="button" class="emi-go" data-emi-go' + (canGo ? '' : ' disabled') + '>Continue</button>' +
      (canGo && !cfg.in ? '<p class="emi-login">You will be asked to log in to continue</p>' : '') : '') +
      (cfg.disc ? '<p class="emi-disc">' + esc(cfg.disc) + '</p>' : '');
    dlg.querySelector('.emi-body').scrollTop = 0;
  }

  function build() {
    dlg = d.createElement('dialog');
    dlg.className = 'emi-dlg';
    dlg.setAttribute('aria-labelledby', 'emi-dlg-title');
    dlg.style.setProperty('--emi-logo', 'url("' + String(cfg.logo || '').replace(/"/g, '') + '")');
    dlg.innerHTML = '<div class="emi-dlg__in"><div class="emi-dlg__head">' +
      '<button type="button" class="emi-back" data-emi-back aria-label="Back" hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M20 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>' +
      '<h2 id="emi-dlg-title">EMI Plans</h2>' +
      '<button type="button" class="emi-x" data-emi-close aria-label="Close"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2"/></svg></button></div>' +
      '<div class="emi-body"></div><div class="emi-foot"></div></div>';
    dlg.addEventListener('close', () => {
      dlg.classList.remove('is-in');
      d.documentElement.classList.remove('emi-lock');
      if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    });
    d.body.appendChild(dlg);
  }

  function open(btn) {
    trigger = btn;
    if (!dlg) build();
    view = null; bank = null; pick = 0; group = groups[0];
    render();
    d.documentElement.classList.add('emi-lock');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    requestAnimationFrame(() => dlg.classList.add('is-in'));
  }
  const close = () => (dlg.close ? dlg.close() : (dlg.removeAttribute('open'), dlg.dispatchEvent(new Event('close'))));

  // Continue: guests -> Breeze login popup; logged-in customers -> Breeze Buy Now (checkout shows the EMI options)
  function proceed() {
    const p = bank ? bankPlans(bank)[pick] : feePlans(view)[pick];
    if (!p) return;
    try { sessionStorage.setItem('nj_emi_choice', JSON.stringify({ option: OPTS[view].name, bank: bank ? CC_BANKS[bank].n : null, months: p.m, emi: r2(p.e) })); } catch (e) {}
    trigger = null;
    close();
    if (!cfg.in && typeof window.openBreezeLoginModal === 'function') { window.openBreezeLoginModal(); return; }
    if (typeof window.clickBreezeButton_productPage === 'function') { window.clickBreezeButton_productPage('product_page'); return; }
    const b = d.querySelector('.breeze_button breeze-button');
    const inner = b && b.shadowRoot && b.shadowRoot.querySelector('button');
    if (inner) inner.click();
  }

  function update() {
    const low = lowest();
    d.querySelectorAll('[data-emi-open]').forEach((s) => {
      s.dataset.price = Math.round(price * 100);
      const f = s.querySelector('[data-emi-from]');
      if (f && low != null) f.textContent = fmt(low);
    });
    if (dlg && dlg.open) render();
  }
  const withWarranty = (paise) => {
    const w = Number(window.__njWarrantyAddonPaise);
    return (+paise || 0) + (!isNaN(w) && w > 0 ? Math.round(w) : 0);
  };
  const setPrice = (paise) => { paise = +paise; if (paise > 0 && paise / 100 !== price) { price = paise / 100; update(); } };
  window.__njEmiSetPrice = setPrice;

  let variants = [];
  try { variants = JSON.parse(d.getElementById('emi-product-data').textContent).variants || []; } catch (e) {}
  const byId = (id) => { const v = variants.find((x) => x.id === +id); if (v) setPrice(withWarranty(v.price)); };

  const focusSel = (sel) => { const el = dlg.querySelector(sel); if (el) el.focus(); };
  d.addEventListener('click', (e) => {
    const t = e.target;
    const btn = t.closest('[data-emi-open]');
    if (btn) { e.preventDefault(); return open(btn); }
    if (!dlg || !dlg.open) return;
    if (t === dlg || t.closest('[data-emi-close]')) return close();
    if (t.closest('[data-emi-back]')) { if (bank) { bank = null; pick = 0; } else view = null; render(); return; }
    const g = t.closest('[data-emi-group]');
    if (g) { group = +g.dataset.emiGroup; render(); focusSel('.emi-tab[aria-selected=true]'); return; }
    const c = t.closest('[data-emi-card]');
    if (c) { if (c.getAttribute('aria-disabled') === 'true') return; view = c.dataset.emiCard; bank = null; pick = 0; render(); focusSel('.emi-bank, .emi-plan__head'); return; }
    const bk = t.closest('[data-emi-bank]');
    if (bk) { bank = bk.dataset.emiBank; pick = 0; render(); focusSel('.emi-plan__head'); return; }
    const pl = t.closest('[data-emi-plan]');
    // Clicking an open plan closes it again; clicking another plan opens that one
    if (pl) { const i = +pl.dataset.emiPlan; pick = pick === i ? -1 : i; render(); focusSel('[data-emi-plan="' + i + '"]'); return; }
    if (t.closest('[data-emi-go]')) proceed();
  });

  // Variant changes: theme custom events, form change, then MutationObservers as fallback
  ['variant:changed', 'variantChange', 'variant-change'].forEach((n) => d.addEventListener(n, (e) => {
    const v = e.detail && (e.detail.variant || e.detail);
    if (v && v.price) setPrice(withWarranty(v.price));
  }));
  d.addEventListener('change', (e) => {
    const f = e.target.closest('form[action*="/cart/add"]');
    if (f) setTimeout(() => { const i = f.querySelector('[name="id"]'); if (i) byId(i.value); });
  });
  const idInput = d.querySelector('form[action*="/cart/add"] [name="id"]');
  if (idInput) new MutationObserver(() => byId(idInput.value)).observe(idInput, { attributes: true, attributeFilter: ['value'] });
  const priceEl = d.querySelector('.product-price[data-price]');
  if (priceEl) new MutationObserver(() => setPrice(priceEl.getAttribute('data-price'))).observe(priceEl, { attributes: true, attributeFilter: ['data-price'] });

  update();
})();
