/* NewJaisa Diwali landing page (templates/page.diwali.json).
   Decorative only: the page is fully usable if this file fails to load.
   Every nj-diwali-* section includes this script, so it guards against running twice. */
(function () {
  'use strict';

  if (window.NjDiwaliPage) return;

  var reduceMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function prefersReducedMotion() {
    return !!(reduceMotionQuery && reduceMotionQuery.matches);
  }

  /* ---------------- Reveal on scroll ---------------- */
  var revealObserver = null;

  function initReveal(section) {
    if (section.classList.contains('nj-diwali-reveal-ready')) return;
    var items = section.querySelectorAll('[data-nj-reveal]');
    if (!items.length || prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    if (window.Shopify && window.Shopify.designMode) return;

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    }

    // Items already in the viewport are shown at once so nothing above the fold flashes.
    var viewportBottom = window.innerHeight || document.documentElement.clientHeight;
    section.classList.add('nj-diwali-reveal-ready');
    Array.prototype.forEach.call(items, function (item) {
      if (item.getBoundingClientRect().top < viewportBottom) {
        item.classList.add('is-visible');
      } else {
        revealObserver.observe(item);
      }
    });
  }

  /* ---------------- FAQ accordion (WAI-ARIA accordion pattern) ---------------- */
  function setFaqItem(button, open) {
    var panel = document.getElementById(button.getAttribute('aria-controls'));
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (panel) panel.hidden = !open;
  }

  function initFaq(faq) {
    if (faq.dataset.njDiwaliReady) return;
    faq.dataset.njDiwaliReady = 'true';

    var buttons = Array.prototype.slice.call(faq.querySelectorAll('[data-nj-faq-button]'));
    if (!buttons.length) return;
    var single = faq.dataset.single === 'true';
    var openFirst = faq.dataset.openFirst === 'true';

    // Answers are open in the HTML (readable without JS); collapse them now that JS is running.
    buttons.forEach(function (button, index) {
      setFaqItem(button, openFirst && index === 0);
    });

    faq.addEventListener('click', function (event) {
      var button = event.target.closest('[data-nj-faq-button]');
      if (!button || !faq.contains(button)) return;
      var willOpen = button.getAttribute('aria-expanded') !== 'true';
      if (single && willOpen) {
        buttons.forEach(function (other) {
          if (other !== button) setFaqItem(other, false);
        });
      }
      setFaqItem(button, willOpen);
    });

    faq.addEventListener('keydown', function (event) {
      var index = buttons.indexOf(document.activeElement);
      if (index === -1) return;
      var target = null;
      if (event.key === 'ArrowDown') target = buttons[(index + 1) % buttons.length];
      else if (event.key === 'ArrowUp') target = buttons[(index - 1 + buttons.length) % buttons.length];
      else if (event.key === 'Home') target = buttons[0];
      else if (event.key === 'End') target = buttons[buttons.length - 1];
      if (target) {
        event.preventDefault();
        target.focus();
      }
    });
  }

  /* ---------------- Pause decorative motion while off screen ---------------- */
  var motionObserver = null;

  function initMotion(section) {
    if (!('IntersectionObserver' in window) || section.dataset.njDiwaliMotionReady) return;
    section.dataset.njDiwaliMotionReady = 'true';
    if (!motionObserver) {
      motionObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          entry.target.classList.toggle('nj-diwali-is-offscreen', !entry.isIntersecting);
        });
      }, { threshold: 0 });
    }
    motionObserver.observe(section);
  }

  /* ---------------- Crackers: canvas fireworks behind festive panels ----------------
     A canvas[data-nj-crackers] fills its positioned parent. Bursts are aimed only at points
     clear of every [data-nj-crackers-avoid] element, so text always stays readable.
     Runs only while on screen; reduced motion gets one still frame instead. */
  var CRACKER_COLORS = ['#ffe3a1', '#ffd36b', '#e9b44c', '#ffffff', '#8fd3ff', '#5fb6ef', '#ffb35c', '#ff9eb1', '#a8f0b8'];
  // Deeper sparks for light bands (CSS sets --nj-diwali-crackers-mode: light), where glowing pastels would vanish.
  var CRACKER_COLORS_LIGHT = ['#e9781a', '#f6a531', '#d9480f', '#c98b2b', '#1e63c1', '#2f80ed', '#c2255c', '#e8590c'];
  var crackerObserver = null;

  function rand(min, max) { return min + Math.random() * (max - min); }
  function clearOf(r, x, y, reach) {
    var nx = Math.max(r.l, Math.min(x, r.r));
    var ny = Math.max(r.t, Math.min(y, r.b));
    return (x - nx) * (x - nx) + (y - ny) * (y - ny) > reach * reach;
  }
  function pick(list) { return list[(Math.random() * list.length) | 0]; }

  function Cracker(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.host = canvas.parentElement;
    this.rockets = [];
    this.sparks = [];
    this.avoid = [];
    this.visible = false;
    this.frame = 0;
    this.last = 0;
    this.nextLaunch = 0;
    this.rate = parseFloat(canvas.getAttribute('data-rate')) || 1;
    this.scale = parseFloat(canvas.getAttribute('data-size')) || 1;
    this.anar = canvas.getAttribute('data-anar') === 'true';
    this.tick = this.tick.bind(this);
  }

  Cracker.prototype.measure = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = this.host.clientWidth;
    var h = this.host.clientHeight;
    this.w = w;
    this.h = h;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // data-size trims bursts on busy wide layouts; phones keep near full-size bursts.
    var scale = w >= 750 ? this.scale : Math.max(this.scale, 0.9);
    this.light = getComputedStyle(this.canvas).getPropertyValue('--nj-diwali-crackers-mode').trim() === 'light';
    this.palette = this.light ? CRACKER_COLORS_LIGHT : CRACKER_COLORS;
    this.radius = Math.max(40, Math.min(140, Math.min(w, h) * 0.24, w * 0.16)) * scale;

    // Each protected block is measured line by line (its children), so a centred heading
    // leaves the sky beside it free.
    var hostRect = this.host.getBoundingClientRect();
    var boxes = [];
    Array.prototype.forEach.call(this.host.querySelectorAll('[data-nj-crackers-avoid]'), function (el) {
      var parts = el.children.length ? el.children : [el];
      Array.prototype.forEach.call(parts, function (part) {
        var r = part.getBoundingClientRect();
        if (r.width && r.height) {
          boxes.push({ l: r.left - hostRect.left - 10, t: r.top - hostRect.top - 10, r: r.right - hostRect.left + 10, b: r.bottom - hostRect.top + 10 });
        }
      });
    });
    this.avoid = boxes;
  };

  // A burst point whose whole bloom stays clear of the protected text boxes, or null.
  Cracker.prototype.pickPoint = function () {
    var reach = this.radius * 0.95;
    for (var i = 0; i < 18; i++) {
      var x = rand(reach * 0.6, this.w - reach * 0.6);
      var y = rand(reach * 0.75, Math.max(reach * 0.8, this.h * 0.62));
      // Sparks fall as they fade, so the area just below the bloom must be clear too.
      var clear = this.avoid.every(function (r) {
        return clearOf(r, x, y, reach) && clearOf(r, x, y + reach * 0.45, reach * 0.85);
      });
      if (clear) return { x: x, y: y };
    }
    return null;
  };

  Cracker.prototype.launch = function () {
    var point = this.pickPoint();
    if (!point) return;
    // Rockets rise from the bottom unless text sits below the burst point (narrow layouts);
    // then they arc in from the nearer side edge, above the text.
    var x = point.x;
    var blocked = this.avoid.some(function (r) { return x + 6 > r.l && x - 6 < r.r && r.b > point.y; });
    var sx = blocked ? (x < this.w / 2 ? -6 : this.w + 6) : x + rand(-30, 30);
    var sy = blocked ? Math.max(point.y - this.radius * 0.4, 6) : this.h + 6;
    this.rockets.push({
      sx: sx, sy: sy,
      tx: point.x, ty: point.y,
      t: 0, dur: rand(0.75, 1.05),
      x: sx, y: sy,
      color: pick(this.palette)
    });
  };

  Cracker.prototype.burst = function (x, y, color) {
    var type = pick(['peony', 'peony', 'ring', 'willow', 'glitter']);
    var second = pick(this.palette);
    var count = type === 'ring' ? 46 : type === 'willow' ? 70 : 84;
    var speed = this.radius * (type === 'willow' ? 2.4 : 4);
    for (var i = 0; i < count; i++) {
      var angle = type === 'ring' ? (i / count) * Math.PI * 2 : Math.random() * Math.PI * 2;
      var v = type === 'ring' ? speed : speed * Math.sqrt(Math.random()) * rand(0.85, 1.05);
      var life = type === 'willow' ? rand(1.6, 2.3) : rand(0.95, 1.45);
      this.sparks.push({
        x: x, y: y, px: x, py: y,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: life, max: life,
        color: type === 'willow' ? (this.light ? '#d98a1c' : '#ffd36b') : (i % 3 === 0 ? second : color),
        size: type === 'willow' ? 1.3 : rand(1.4, 2.2),
        drag: type === 'willow' ? 0.955 : 0.93,
        glitter: type === 'glitter' || Math.random() < 0.12
      });
    }
    // Bright flash core.
    this.sparks.push({ x: x, y: y, px: x, py: y, vx: 0, vy: 0, life: 0.18, max: 0.18, color: '#ffffff', size: this.radius * 0.22, drag: 1, flash: true });
  };

  Cracker.prototype.fountain = function (x, dt) {
    var n = Math.round(rand(60, 90) * dt);
    for (var i = 0; i < n; i++) {
      var angle = -Math.PI / 2 + rand(-0.32, 0.32);
      var v = rand(0.55, 1) * Math.min(this.h * 1.15, 300);
      var life = rand(0.5, 0.95);
      this.sparks.push({
        x: x, y: this.h, px: x, py: this.h,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: life, max: life, color: this.light ? (Math.random() < 0.6 ? '#e9781a' : '#f6a531') : (Math.random() < 0.7 ? '#ffd36b' : '#ffffff'),
        size: rand(1, 1.8), drag: 0.97, glitter: Math.random() < 0.3
      });
    }
  };

  Cracker.prototype.step = function (dt, now) {
    var gravity = 120;
    if (now >= this.nextLaunch) {
      this.launch();
      this.nextLaunch = now + rand(700, 1500) / this.rate;
    }
    // Ground fountains need side room clear of the text, so they only run on wide layouts.
    if (this.anar && this.w >= 700) {
      this.fountain(Math.max(26, this.w * 0.05), dt);
      this.fountain(Math.min(this.w - 26, this.w * 0.95), dt);
    }

    for (var i = this.rockets.length - 1; i >= 0; i--) {
      var r = this.rockets[i];
      r.t += dt / r.dur;
      var k = 1 - Math.pow(1 - Math.min(r.t, 1), 3);
      r.x = r.sx + (r.tx - r.sx) * k;
      r.y = r.sy + (r.ty - r.sy) * k;
      this.sparks.push({ x: r.x, y: r.y, px: r.x, py: r.y + 3, vx: rand(-12, 12), vy: rand(10, 40), life: 0.35, max: 0.35, color: this.light ? '#e9781a' : '#ffd36b', size: 1.2, drag: 0.9 });
      if (r.t >= 1) {
        this.burst(r.tx, r.ty, r.color);
        this.rockets.splice(i, 1);
      }
    }

    var friction;
    for (var j = this.sparks.length - 1; j >= 0; j--) {
      var s = this.sparks[j];
      s.life -= dt;
      if (s.life <= 0) { this.sparks.splice(j, 1); continue; }
      friction = Math.pow(s.drag, dt * 60);
      s.px = s.x;
      s.py = s.y;
      s.vx *= friction;
      s.vy = s.vy * friction + gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    if (this.sparks.length > 1400) this.sparks.splice(0, this.sparks.length - 1400);
  };

  Cracker.prototype.draw = function () {
    var ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = this.light ? 'source-over' : 'lighter';
    ctx.lineCap = 'round';
    for (var i = 0; i < this.sparks.length; i++) {
      var s = this.sparks[i];
      var alpha = Math.min(1, s.life / s.max * 1.4);
      if (s.glitter && Math.random() < 0.35) alpha *= 0.2;
      if (s.flash) {
        var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size);
        g.addColorStop(0, this.light ? 'rgba(255,170,60,' + (0.7 * alpha) + ')' : 'rgba(255,255,255,' + (0.85 * alpha) + ')');
        g.addColorStop(1, this.light ? 'rgba(255,170,60,0)' : 'rgba(255,220,150,0)');
        ctx.fillStyle = g;
        ctx.fillRect(s.x - s.size, s.y - s.size, s.size * 2, s.size * 2);
        continue;
      }
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  Cracker.prototype.tick = function (now) {
    this.frame = 0;
    if (!this.visible || document.hidden) { this.last = 0; return; }
    var dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 0.016;
    this.last = now;
    this.step(dt, now);
    this.draw();
    this.frame = window.requestAnimationFrame(this.tick);
  };

  Cracker.prototype.play = function () {
    if (this.frame || prefersReducedMotion()) return;
    this.frame = window.requestAnimationFrame(this.tick);
  };

  // Reduced motion: a single still frame of a few open bursts.
  Cracker.prototype.still = function () {
    this.sparks = [];
    for (var i = 0; i < 3; i++) {
      var p = this.pickPoint();
      if (p) this.burst(p.x, p.y, pick(this.palette));
    }
    for (var n = 0; n < 24; n++) this.step(0.02, -1);
    this.rockets = [];
    this.draw();
  };

  // A tap on empty sky sets off a cracker right there.
  Cracker.prototype.onTap = function (event) {
    if (prefersReducedMotion() || event.target.closest('a, button, input, [data-nj-crackers-avoid]')) return;
    var rect = this.host.getBoundingClientRect();
    this.burst(event.clientX - rect.left, event.clientY - rect.top, pick(this.palette));
    this.play();
  };

  function initCrackers(canvas) {
    if (canvas.njCracker || !canvas.getContext) return;
    var cracker = new Cracker(canvas);
    canvas.njCracker = cracker;
    cracker.measure();

    if (prefersReducedMotion()) {
      cracker.still();
    } else {
      cracker.host.addEventListener('pointerdown', cracker.onTap.bind(cracker));
    }

    var remeasure = function () {
      cracker.measure();
      if (prefersReducedMotion()) cracker.still();
    };
    if ('ResizeObserver' in window) {
      new ResizeObserver(remeasure).observe(cracker.host);
    } else {
      window.addEventListener('resize', remeasure);
    }

    if (!('IntersectionObserver' in window)) {
      cracker.visible = true;
      cracker.play();
      return;
    }
    if (!crackerObserver) {
      crackerObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var c = entry.target.njCracker;
          if (!c) return;
          c.visible = entry.isIntersecting;
          if (c.visible) c.play();
        });
      }, { threshold: 0.05 });
    }
    crackerObserver.observe(canvas);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-nj-crackers]'), function (canvas) {
      if (canvas.njCracker && canvas.njCracker.visible) canvas.njCracker.play();
    });
  });

  /* ---------------- Countdown with flip on change ---------------- */
  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function initCountdown(wrap) {
    if (wrap.dataset.njDiwaliReady) return;
    wrap.dataset.njDiwaliReady = 'true';
    var end = new Date(wrap.getAttribute('data-nj-countdown')).getTime();
    var section = wrap.closest('.nj-diwali-section');
    var note = section && section.querySelector('[data-nj-countdown-note]');
    if (isNaN(end)) return;

    var cells = {};
    Array.prototype.forEach.call(wrap.querySelectorAll('[data-nj-cd]'), function (el) {
      cells[el.getAttribute('data-nj-cd')] = el;
    });

    function set(name, value) {
      var el = cells[name];
      if (!el || el.textContent === value) return;
      el.textContent = value;
      if (prefersReducedMotion()) return;
      var unit = el.parentElement;
      unit.classList.remove('is-flip');
      void unit.offsetWidth;
      unit.classList.add('is-flip');
    }

    var timer = null;
    function update() {
      var left = end - Date.now();
      if (left <= 0) {
        wrap.hidden = true;
        if (note) note.hidden = false;
        if (section) section.classList.add('nj-diwali-cd--ended');
        if (timer) window.clearInterval(timer);
        return false;
      }
      wrap.hidden = false;
      var s = Math.floor(left / 1000);
      set('days', pad(Math.floor(s / 86400)));
      set('hours', pad(Math.floor((s % 86400) / 3600)));
      set('minutes', pad(Math.floor((s % 3600) / 60)));
      set('seconds', pad(s % 60));
      return true;
    }
    if (update()) timer = window.setInterval(update, 1000);
  }

  /* ---------------- Tap to copy coupon ---------------- */
  function initCopy(button) {
    if (button.dataset.njDiwaliReady) return;
    button.dataset.njDiwaliReady = 'true';
    var label = button.querySelector('[data-nj-copy-label]');
    var status = button.parentElement.querySelector('[data-nj-copy-status]');
    var original = label ? label.textContent : '';

    button.addEventListener('click', function () {
      var code = button.getAttribute('data-nj-copy');
      var done = function () {
        button.classList.add('is-copied');
        if (label) label.textContent = 'Copied!';
        if (status) status.textContent = 'Coupon code ' + code + ' copied';
        window.setTimeout(function () {
          button.classList.remove('is-copied');
          if (label) label.textContent = original;
        }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done, function () {});
      } else {
        var field = document.createElement('textarea');
        field.value = code;
        field.setAttribute('readonly', '');
        field.style.position = 'absolute';
        field.style.left = '-9999px';
        document.body.appendChild(field);
        field.select();
        try { if (document.execCommand('copy')) done(); } catch (e) { /* copying is a convenience only */ }
        document.body.removeChild(field);
      }
    });
  }

  /* ---------------- Hero product showcase ---------------- */
  function initShowcase(showcase) {
    if (showcase.dataset.njDiwaliReady) return;
    showcase.dataset.njDiwaliReady = 'true';
    var slides = showcase.querySelectorAll('.nj-diwali-fhero__slide');
    var dots = showcase.querySelectorAll('.nj-diwali-fhero__dots i');
    if (slides.length < 2 || prefersReducedMotion()) return;
    var interval = parseInt(showcase.getAttribute('data-interval'), 10) || 4000;
    var index = 0;
    var paused = false;

    function show(next) {
      slides[index].classList.remove('is-active');
      slides[index].setAttribute('aria-hidden', 'true');
      slides[index].setAttribute('tabindex', '-1');
      if (dots[index]) dots[index].classList.remove('is-active');
      index = next;
      slides[index].classList.add('is-active');
      slides[index].removeAttribute('aria-hidden');
      slides[index].removeAttribute('tabindex');
      if (dots[index]) dots[index].classList.add('is-active');
    }

    // Pause while hovered or focused, and while the hero is off screen.
    showcase.addEventListener('mouseenter', function () { paused = true; });
    showcase.addEventListener('mouseleave', function () { paused = false; });
    showcase.addEventListener('focusin', function () { paused = true; });
    showcase.addEventListener('focusout', function () { paused = false; });
    var section = showcase.closest('.nj-diwali-section');

    window.setInterval(function () {
      if (paused || document.hidden || (section && section.classList.contains('nj-diwali-is-offscreen'))) return;
      show((index + 1) % slides.length);
    }, interval);
  }

  function initSection(section) {
    initReveal(section);
    Array.prototype.forEach.call(section.querySelectorAll('[data-nj-faq]'), initFaq);
    Array.prototype.forEach.call(section.querySelectorAll('[data-nj-crackers]'), initCrackers);
    Array.prototype.forEach.call(section.querySelectorAll('[data-nj-countdown]'), initCountdown);
    Array.prototype.forEach.call(section.querySelectorAll('[data-nj-copy]'), initCopy);
    Array.prototype.forEach.call(section.querySelectorAll('[data-nj-showcase]'), initShowcase);
    if (section.hasAttribute('data-nj-diwali-motion')) initMotion(section);
  }

  function initAll(root) {
    var scope = root || document;
    Array.prototype.forEach.call(scope.querySelectorAll('.nj-diwali-section'), initSection);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(document); });
  } else {
    initAll(document);
  }

  document.addEventListener('shopify:section:load', function (event) {
    initAll(event.target);
  });

  window.NjDiwaliPage = { init: initAll };
})();
