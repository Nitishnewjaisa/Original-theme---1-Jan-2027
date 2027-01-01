/* NewJaisa Diwali offer widget extras (3 Nov 2026).
   Loaded by snippets/ott-warrenty.liquid next to ott-warranty.js, so it reaches every place the offer card shows:
   the product page AND the quick-view drawer on collection, search and home pages.
   1. Countdown: ticks every offer-card timer on the page, including cards added later by quick view. (The theme's
      own countdown in theme.liquid only starts the first timer that exists when the page loads.)
   2. Celebration on "Apply Diwali Benefits": fireworks across the screen, gold sparks from the button and a
      "Congratulations!" card, which clear by themselves. It only listens for the click; ott-warranty.js still
      applies the coupon exactly as before. */
(function () {
  'use strict';

  if (window.__njOfferDiwali) return;
  window.__njOfferDiwali = true;

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DIYA = '<svg viewBox="0 0 64 52" aria-hidden="true" focusable="false"><g class="nj-offer-flame"><path d="M32 2c6 9 8 14 8 18a8 8 0 01-16 0c0-4 2-9 8-18z" fill="#ffae2b"/><path d="M32 11c3 5 4 7.5 4 9.5a4 4 0 01-8 0c0-2 1-4.5 4-9.5z" fill="#fff1b8"/></g><path d="M4 30h56c-2.5 11-13 18-28 18S6.5 41 4 30z" fill="#b8452b"/><path d="M4 30h56c-.6 2.6-1.6 4.8-3 6.8H7c-1.4-2-2.4-4.2-3-6.8z" fill="#e9a33f"/><path d="M14 40h36" stroke="#f6d37a" stroke-width="1.6" stroke-linecap="round" opacity=".7"/></svg>';

  /* ---------- 1. Countdown for every offer card ---------- */
  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function tick() {
    Array.prototype.forEach.call(document.querySelectorAll('.njcp-timer[data-launch-date]'), function (timer) {
      var end = new Date(timer.getAttribute('data-launch-date')).getTime();
      if (isNaN(end)) return;
      var left = Math.max(0, end - Date.now());
      var parts = {
        days: Math.floor(left / 86400000),
        hours: Math.floor(left / 3600000) % 24,
        minutes: Math.floor(left / 60000) % 60,
        seconds: Math.floor(left / 1000) % 60
      };
      Object.keys(parts).forEach(function (k) {
        var el = timer.querySelector('.' + k);
        if (el && el.textContent !== pad(parts[k])) el.textContent = pad(parts[k]);
      });
    });
  }

  /* ---------- 2. Celebration when the offer is applied ---------- */
  var BURST_COLOURS = ['#ffffff', '#34a9db', '#0d77b6', '#a5c8db', '#7fd0f0', '#045488', '#e6f3fb'];

  function fireworks(layer, from) {
    var canvas = document.createElement('canvas');
    layer.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = window.innerWidth, H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    var sparks = [], rockets = [], start = performance.now();
    var pick = function (list) { return list[Math.floor(Math.random() * list.length)]; };

    function burst(x, y) {
      var hue = pick(BURST_COLOURS), n = W < 600 ? 46 : 70;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, s = 1.4 + Math.random() * (W < 600 ? 3.4 : 4.6);
        sparks.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, decay: 0.012 + Math.random() * 0.012,
          size: 1.4 + Math.random() * 1.8, colour: Math.random() < 0.7 ? hue : pick(BURST_COLOURS), twinkle: Math.random() < 0.3 });
      }
    }

    // Gold fountain from the Apply button
    if (from) {
      var b = from.getBoundingClientRect(), fx = b.left + b.width / 2, fy = b.top;
      for (var i = 0; i < 44; i++) {
        var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.3, s = 4 + Math.random() * 6;
        sparks.push({ x: fx, y: fy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, decay: 0.014 + Math.random() * 0.01,
          size: 1.6 + Math.random() * 1.6, colour: pick(['#ffffff', '#34a9db', '#a5c8db', '#7fd0f0']), twinkle: true });
      }
    }

    // Rockets launch from the bottom one after another and burst near the top half
    [0, 260, 520, 820, 1120, 1450, 1800].forEach(function (delay) {
      setTimeout(function () {
        var tx = W * (0.12 + Math.random() * 0.76);
        rockets.push({ x: tx + (Math.random() - 0.5) * 60, y: H + 10, tx: tx, ty: H * (0.14 + Math.random() * 0.36), colour: pick(BURST_COLOURS) });
      }, delay);
    });

    function frame(now) {
      if (!canvas.isConnected) return;
      // Fade the previous frame for soft trails
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      for (var r = rockets.length - 1; r >= 0; r--) {
        var rk = rockets[r];
        rk.y -= Math.max(6, (rk.y - rk.ty) * 0.08);
        rk.x += (rk.tx - rk.x) * 0.08;
        ctx.fillStyle = rk.colour;
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
        if (rk.y <= rk.ty + 4) { burst(rk.x, rk.y); rockets.splice(r, 1); }
      }

      for (var p = sparks.length - 1; p >= 0; p--) {
        var s = sparks[p];
        s.vx *= 0.985;
        s.vy = s.vy * 0.985 + 0.07;
        s.x += s.vx;
        s.y += s.vy;
        s.life -= s.decay;
        if (s.life <= 0) { sparks.splice(p, 1); continue; }
        ctx.globalAlpha = s.twinkle ? s.life * (0.55 + Math.random() * 0.45) : s.life;
        ctx.fillStyle = s.colour;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (now - start < 2200 || sparks.length || rockets.length) requestAnimationFrame(frame);
      else layer.remove();
    }
    requestAnimationFrame(frame);
  }

  // New Year (18 Dec 2026): when the code is applied, Santa's sleigh flies across the screen
  // from left to right (4s), and a small card confirms the code.
  var SLEIGH = '<svg viewBox="0 0 420 150" aria-hidden="true">' +
    '<rect x="44" y="46" width="30" height="26" rx="3" fill="#3cc8f5"/><rect x="57" y="46" width="4" height="26" fill="#fff"/>' +
    '<rect x="72" y="36" width="26" height="36" rx="3" fill="#f5c542"/><rect x="83" y="36" width="4" height="36" fill="#d42029"/>' +
    '<rect x="94" y="52" width="26" height="22" rx="3" fill="#22a05a"/><rect x="105" y="52" width="4" height="22" fill="#fff"/>' +
    '<ellipse cx="150" cy="80" rx="26" ry="24" fill="#d42029"/>' +
    '<path d="M164 78 Q180 80 190 76" stroke="#c81d26" stroke-width="10" stroke-linecap="round" fill="none"/><circle cx="192" cy="76" r="5.5" fill="#fff"/>' +
    '<circle cx="158" cy="48" r="14" fill="#f6c9a8"/>' +
    '<path d="M144 50c0 18 8 26 14 26s16-8 16-24c-5 4-10 5-15 5s-10-2-15-7z" fill="#fff"/>' +
    '<circle cx="164" cy="45" r="1.8" fill="#2a1a12"/><circle cx="171" cy="50" r="2.6" fill="#e9967a"/>' +
    '<path d="M144 42C146 24 170 22 174 38Z" fill="#d42029"/>' +
    '<path class="njs-hat" d="M150 30C138 22 124 24 116 32" stroke="#d42029" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="114" cy="33" r="5.5" fill="#fff"/>' +
    '<rect x="141" y="37" width="36" height="8" rx="4" fill="#fff"/>' +
    '<path d="M30 66C30 102 50 118 90 118H190c16 0 24-12 24-26 0-10-8-14-14-8-4 6-4 14-14 14H80c-20 0-26-12-26-34z" fill="#d42029"/>' +
    '<path d="M30 66C30 102 50 118 90 118H190" stroke="#f5c542" stroke-width="4" fill="none"/>' +
    '<circle cx="208" cy="86" r="7" fill="none" stroke="#f5c542" stroke-width="4"/>' +
    '<g fill="#fff"><circle cx="70" cy="104" r="3.5"/><circle cx="110" cy="110" r="3"/><circle cx="150" cy="108" r="3.5"/><circle cx="185" cy="110" r="2.5"/></g>' +
    '<path d="M40 134H200c14 0 20-8 16-16M70 118v16M160 118v16" stroke="#f5c542" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<path d="M192 76C240 72 300 74 356 80" stroke="#3a2412" stroke-width="2" fill="none"/>' +
    '<path d="M212 104L290 98" stroke="#d42029" stroke-width="5" stroke-linecap="round"/>' +
    '<g class="njs-leg njs-leg--b1"><path d="M292 104L276 120 262 126" stroke="#9c6230" stroke-width="6" fill="none" stroke-linecap="round"/></g>' +
    '<g class="njs-leg njs-leg--f2"><path d="M340 106L350 128 344 140" stroke="#9c6230" stroke-width="6" fill="none" stroke-linecap="round"/></g>' +
    '<path d="M282 84l-12-6 4 11z" fill="#e8c08f"/>' +
    '<ellipse cx="320" cy="92" rx="42" ry="20" fill="#b9773f"/><ellipse cx="318" cy="101" rx="30" ry="9" fill="#e8c08f"/>' +
    '<g class="njs-leg njs-leg--b2"><path d="M300 106L292 128 296 140" stroke="#b9773f" stroke-width="6" fill="none" stroke-linecap="round"/></g>' +
    '<g class="njs-leg njs-leg--f1"><path d="M350 104L368 122 372 136" stroke="#b9773f" stroke-width="6" fill="none" stroke-linecap="round"/></g>' +
    '<path d="M346 86L370 52 386 58 364 94z" fill="#b9773f"/>' +
    '<path d="M350 80L364 98" stroke="#d42029" stroke-width="6"/><g fill="#f5c542"><circle cx="353" cy="84" r="2"/><circle cx="359" cy="92" r="2"/></g>' +
    '<path d="M384 42C380 26 372 20 366 14M378 30l-10-4M392 42C394 26 402 18 410 12M398 28l10-6" stroke="#7a4a22" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
    '<path d="M378 46l-12-8 5 13z" fill="#9c6230"/>' +
    '<ellipse cx="388" cy="54" rx="16" ry="11" fill="#b9773f"/><ellipse cx="402" cy="58" rx="8" ry="6" fill="#c98a4b"/>' +
    '<circle cx="409" cy="57" r="4.5" fill="#e5323b"/><circle cx="388" cy="50" r="2.2" fill="#2a1a12"/>' +
    '</svg>';

  function celebrate(btn) {
    if (document.querySelector('.nj-pdp-congrats')) return;
    try { sessionStorage.setItem('nj_santa_played', '1'); } catch (e) {}
    var wrap = (btn && btn.closest) ? btn.closest('.njcp-wrap') : document.querySelector('.njcp-wrap');
    var chip = wrap && wrap.querySelector('.njcp-chip');
    var code = chip ? chip.textContent.trim() : '';

    if (!reduceMotion) {
      var layer = document.createElement('div');
      layer.className = 'nj-sleigh-layer';
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = '<div class="nj-sleigh"><span class="nj-sleigh__trail"></span>' + SLEIGH + '</div>';
      document.body.appendChild(layer);
      setTimeout(function () { layer.remove(); }, 4300);
    }

    var card = document.createElement('div');
    card.className = 'nj-pdp-congrats nj-santa-pop' + (reduceMotion ? ' nj-pdp-congrats--still' : '');
    card.setAttribute('role', 'status');
    card.innerHTML =
      '<strong class="nj-pdp-congrats__title">' + (code ? code + ' applied!' : 'Offer applied!') + '</strong>' +
      '<span class="nj-pdp-congrats__text">Santa is delivering your free gifts \uD83C\uDF81</span>';
    setTimeout(function () {
      document.body.appendChild(card);
      setTimeout(function () { card.classList.add('is-in'); }, 20);
    }, reduceMotion ? 0 : 500);

    var done = wrap && wrap.querySelector('.njcp-done');
    if (done) {
      done.classList.remove('nj-pdp-just-applied');
      setTimeout(function () { done.classList.add('nj-pdp-just-applied'); }, 30);
      setTimeout(function () { done.classList.remove('nj-pdp-just-applied'); }, 2600);
    }

    var gone = false;
    function dismiss() {
      if (gone) return;
      gone = true;
      card.classList.remove('is-in');
      card.classList.add('is-out');
      setTimeout(function () { card.remove(); }, 450);
    }
    card.addEventListener('click', dismiss);
    setTimeout(dismiss, 5500);
  }

  // The sale code is applied automatically, so the customer may never press Apply.
  // Play the sleigh once per visit when the applied offer box first comes into view.
  (function () {
    var box = document.querySelector('.njcp-wrap');
    if (!box || !document.querySelector('script[src*="nj-auto-coupon"]') || !('IntersectionObserver' in window)) return;
    try { if (sessionStorage.getItem('nj_santa_played') || sessionStorage.getItem('nj_auto_coupon_off')) return; } catch (e) { return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var done = box.querySelector('.njcp-done');
        if (en.isIntersecting && en.intersectionRatio > 0.6 && done && !done.hidden) { io.disconnect(); celebrate(box); }
      });
    }, { threshold: [0, 0.6, 1] });
    setTimeout(function () { io.observe(box); }, 1200);
  })();

  tick();
  setInterval(tick, 1000);

  // Shared guard with older copies of this celebration, so it never fires twice
  if (!window.__njDiwaliCelebrate) {
    window.__njDiwaliCelebrate = true;
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.njcp-apply-btn');
      if (btn) celebrate(btn);
    });
  }
})();
