/* ═══════════════════════════════════════════════════════════════════
   CHRONOS — Laboratorium für Zeitdilatation
   Interaction, motion & WebGL layer
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── Capability detection ──────────────────────────────────────── */
  var HAS = {
    gsap:  typeof window.gsap !== 'undefined',
    trig:  typeof window.ScrollTrigger !== 'undefined',
    lenis: typeof window.Lenis !== 'undefined',
    split: typeof window.SplitType !== 'undefined',
    three: typeof window.THREE !== 'undefined'
  };
  var REDUCED  = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE     = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  var MOBILE   = window.innerWidth < 820;

  if (HAS.gsap && HAS.trig) gsap.registerPlugin(ScrollTrigger);

  /* ── Helpers ───────────────────────────────────────────────────── */
  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var rnd  = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var pad3 = function (n) { return String(Math.max(0, Math.round(n))).padStart(3, '0'); };
  var fmt  = function (n, d) {
    d = d || 0;
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  };

  /* Shared scroll state, read by WebGL + UI */
  var scrollState = { y: 0, v: 0, p: 0 };

  /* ═══════════════════════════════════════════════════════════════
     01 · ICONS
     ═══════════════════════════════════════════════════════════════ */
  function icons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      try { window.lucide.createIcons(); } catch (e) { /* noop */ }
    }
  }
  icons();

  /* ═══════════════════════════════════════════════════════════════
     02 · SMOOTH SCROLL (Lenis ⇄ ScrollTrigger)
     ═══════════════════════════════════════════════════════════════ */
  var lenis = null;

  function initSmooth() {
    if (!HAS.lenis || REDUCED) {
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      return;
    }

    lenis = new Lenis({
      duration: 1.12,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.55,
      easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }
    });

    lenis.on('scroll', function (e) {
      scrollState.y = e.scroll;
      scrollState.v = e.velocity || 0;
      scrollState.p = e.progress || 0;
      if (HAS.trig) ScrollTrigger.update();
      chromeScroll(e.scroll);
    });

    if (HAS.gsap) {
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      var raf = function (t) { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  function onNativeScroll() {
    var y = window.scrollY || window.pageYOffset || 0;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollState.y = y;
    scrollState.p = y / max;
    scrollState.v = clamp((y - (onNativeScroll._last || y)) * 1.6, -220, 220);
    onNativeScroll._last = y;
    chromeScroll(y);
  }

  /* Nav + progress, called from both scroll sources */
  var nav, bar, pnum, lastY = 0;
  function chromeScroll(y) {
    if (nav) nav.classList.toggle('is-stuck', y > 40);
    if (nav && y > 420) nav.classList.toggle('is-hidden', y > lastY + 4);
    else if (nav) nav.classList.remove('is-hidden');
    lastY = y;

    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var p = clamp(y / max, 0, 1);
    if (bar) bar.style.transform = 'scaleX(' + p + ')';
    if (pnum) pnum.textContent = pad3(p * 100);
  }

  /* Anchor navigation through Lenis */
  function initAnchors() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var id = a.getAttribute('href');
      if (!id || id === '#') return;
      var el = id.length > 1 ? document.querySelector(id) : null;
      e.preventDefault();
      closeMenu();
      if (lenis) lenis.scrollTo(el || 0, { offset: -68, duration: 1.35 });
      else if (el) el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     03 · CUSTOM CURSOR
     ═══════════════════════════════════════════════════════════════ */
  var cursor = {
    root: null, glow: null, ring: null, dot: null, label: null,
    mx: 0, my: 0, gx: 0, gy: 0, rx: 0, ry: 0, dx: 0, dy: 0, on: false
  };

  function initCursor() {
    if (!FINE || REDUCED) return;
    cursor.root  = $('#cursor');
    cursor.glow  = $('#cursor-glow');
    cursor.ring  = $('#cursor-ring');
    cursor.dot   = $('#cursor-dot');
    cursor.label = $('#cursor-label');
    if (!cursor.root) return;

    cursor.mx = cursor.gx = cursor.rx = cursor.dx = window.innerWidth / 2;
    cursor.my = cursor.gy = cursor.ry = cursor.dy = window.innerHeight / 2;

    window.addEventListener('pointermove', function (e) {
      cursor.mx = e.clientX; cursor.my = e.clientY;
      if (!cursor.on) { cursor.root.style.opacity = '1'; cursor.on = true; }
    }, { passive: true });

    window.addEventListener('pointerdown', function () { cursor.root.classList.add('is-down'); });
    window.addEventListener('pointerup',   function () { cursor.root.classList.remove('is-down'); });
    document.addEventListener('mouseleave', function () { cursor.root.style.opacity = '0'; });

    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest ? e.target.closest('a,button,input,textarea,select,summary,label.check,.row,[data-cursor]') : null;
      if (!t) return;
      cursor.root.classList.add('is-hover');
      if (cursor.label) cursor.label.textContent = t.getAttribute('data-cursor') || '';
    });
    document.addEventListener('pointerout', function (e) {
      var t = e.target.closest ? e.target.closest('a,button,input,textarea,select,summary,label.check,.row,[data-cursor]') : null;
      if (!t) return;
      if (e.relatedTarget && t.contains(e.relatedTarget)) return;
      cursor.root.classList.remove('is-hover');
    });
  }

  function cursorFrame(dt) {
    if (!cursor.root) return;
    var k = 1 - Math.pow(0.0001, dt);
    cursor.gx += (cursor.mx - cursor.gx) * (k * 0.55);
    cursor.gy += (cursor.my - cursor.gy) * (k * 0.55);
    cursor.rx += (cursor.mx - cursor.rx) * (k * 0.72);
    cursor.ry += (cursor.my - cursor.ry) * (k * 0.72);
    cursor.dx += (cursor.mx - cursor.dx) * (k * 0.94);
    cursor.dy += (cursor.my - cursor.dy) * (k * 0.94);
    cursor.glow.style.transform = 'translate3d(' + cursor.gx + 'px,' + cursor.gy + 'px,0)';
    cursor.ring.style.transform = 'translate3d(' + cursor.rx + 'px,' + cursor.ry + 'px,0)' +
                                  (cursor.root.classList.contains('is-hover') ? ' scale(1)' : '');
    cursor.dot.style.transform  = 'translate3d(' + cursor.dx + 'px,' + cursor.dy + 'px,0)';
  }

  /* Ring needs left/top reset so translate centres correctly */
  function cursorAnchor() {
    if (!cursor.ring) return;
    cursor.ring.style.left = '0'; cursor.ring.style.top = '0';
  }

  /* ═══════════════════════════════════════════════════════════════
     04 · PRELOADER
     ═══════════════════════════════════════════════════════════════ */
  function initPreloader(done) {
    var pre = $('#preloader'), num = $('#prepCount');
    if (!pre) { done(); return; }

    if (!HAS.gsap || REDUCED) {
      pre.style.display = 'none';
      if (lenis) lenis.start();
      done();
      return;
    }

    if (lenis) lenis.stop();
    document.documentElement.style.overflow = 'hidden';

    var o = { v: 0 };
    var tl = gsap.timeline({ onComplete: function () {
      pre.style.display = 'none';
      document.documentElement.style.overflow = '';
      if (lenis) lenis.start();
      done();
    }});

    tl.to(o, {
      v: 100, duration: 1.45, ease: 'power2.inOut',
      onUpdate: function () { num.textContent = pad3(o.v); }
    })
    .to('.prep__inner', { y: -26, opacity: 0, duration: 0.5, ease: 'power2.in' }, '+=0.08')
    .to(pre, { yPercent: -101, duration: 1.0, ease: 'power4.inOut' }, '-=0.16');
  }

  /* ═══════════════════════════════════════════════════════════════
     05 · KINETIC HEADLINES + REVEALS
     ═══════════════════════════════════════════════════════════════ */
  function initHeroKinetic() {
    if (!HAS.split || !HAS.gsap) return;

    $$('[data-kinetic]').forEach(function (el, i) {
      el.classList.add('masked');
      var s = new SplitType(el, { types: 'lines,words,chars' });
      if (!s.chars || !s.chars.length) return;
      gsap.from(s.chars, {
        yPercent: 118, opacity: 0, rotateX: -72, transformOrigin: '50% 100%',
        duration: 1.15, ease: 'power4.out', stagger: { each: 0.017, from: 'start' }, delay: 0.1 + i * 0.09
      });
    });

    var close = $('[data-kinetic-closing]');
    if (close) {
      close.classList.add('masked');
      var c = new SplitType(close, { types: 'lines,words' });
      if (c.words && c.words.length) {
        gsap.set(c.words, { yPercent: 112 });
        gsap.to(c.words, {
          yPercent: 0, duration: 1, ease: 'power3.out', stagger: 0.05,
          scrollTrigger: { trigger: close, start: 'top 82%', once: true }
        });
      }
    }
  }

  function initReveals() {
    if (!HAS.gsap) return;

    $$('[data-reveal]').forEach(function (el) {
      gsap.fromTo(el, { y: 34, opacity: 0 }, {
        y: 0, opacity: 1, duration: 1.05, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true }
      });
    });

    $$('[data-reveal-lines]').forEach(function (el) {
      if (!HAS.split) return;
      el.classList.add('masked');
      var s = new SplitType(el, { types: 'lines,words' });
      if (!s.words || !s.words.length) return;
      gsap.set(s.words, { yPercent: 110 });
      gsap.to(s.words, {
        yPercent: 0, duration: 0.95, ease: 'power3.out', stagger: 0.03,
        scrollTrigger: { trigger: el, start: 'top 87%', once: true }
      });
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     06 · NUMBER COUNTERS
     ═══════════════════════════════════════════════════════════════ */
  function initCounters() {
    $$('[data-count]').forEach(function (el) {
      var to  = parseFloat(el.getAttribute('data-count')) || 0;
      var dec = parseInt(el.getAttribute('data-dec') || '0', 10);

      if (!HAS.gsap || !HAS.trig || REDUCED) { el.textContent = fmt(to, dec); return; }

      ScrollTrigger.create({
        trigger: el, start: 'top 94%', once: true,
        onEnter: function () {
          var o = { v: 0 };
          gsap.to(o, {
            v: to, duration: 2.1, ease: 'power2.out',
            onUpdate: function () { el.textContent = fmt(o.v, dec); }
          });
        }
      });
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     07 · SCRAMBLE-DECODE LABELS
     ═══════════════════════════════════════════════════════════════ */
  var GLYPHS = 'Δ01tΩ§#%◇∆≡×ZKVR';

  function scramble(el) {
    var final = el.getAttribute('data-scramble') || el.textContent;
    if (REDUCED || !HAS.gsap) { el.textContent = final; return; }
    var chars = final.split('');
    var o = { p: 0 };
    gsap.to(o, {
      p: 1, duration: 1.15, ease: 'power2.inOut',
      onUpdate: function () {
        var reveal = Math.floor(o.p * chars.length);
        var out = '';
        for (var i = 0; i < chars.length; i++) {
          if (chars[i] === ' ') { out += ' '; continue; }
          out += i < reveal ? chars[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        el.textContent = out;
      },
      onComplete: function () { el.textContent = final; }
    });
  }

  function initScramble() {
    $$('[data-scramble]').forEach(function (el) {
      if (!HAS.trig) { scramble(el); return; }
      ScrollTrigger.create({ trigger: el, start: 'top 95%', once: true, onEnter: function () { scramble(el); } });
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     08 · HERO LIVE LEDGER
     ═══════════════════════════════════════════════════════════════ */
  var FEED_CODES = ['ZRH-04', 'GVA-02', 'BSL-01', 'LAU-07', 'ZER-00', 'MYR-11', 'LUG-05', 'WDG-03'];
  var FEED_STATE = ['delivered', 'sealed', 'in transit', 'calibrated', 'refined', 'brokered', 'decanted'];
  var feedTimer = null;

  function feedRow() {
    var li = document.createElement('li');
    li.className = 'feed__row';
    var h = (rnd(1.5, 12)).toFixed(1);
    li.innerHTML =
      '<span class="code">' + pick(FEED_CODES) + '·' + pad3(Math.floor(rnd(100, 999))) + '</span>' +
      '<span class="hrs">+' + h + ' h</span>' +
      '<span class="st">' + pick(FEED_STATE) + '</span>';
    return li;
  }

  function initFeed() {
    var list = $('#feedList'), tick = $('#feedTick'), drift = $('#driftVal');
    if (!list) return;

    for (var i = 0; i < 6; i++) list.appendChild(feedRow());
    if (HAS.gsap && !REDUCED) {
      gsap.from('#feed .feed__row', {
        opacity: 0, x: -14, duration: .5, stagger: .06, delay: 1.6, ease: 'power2.out'
      });
    }

    feedTimer = setInterval(function () {
      if (document.hidden) return;
      var node = feedRow();
      list.insertBefore(node, list.firstChild);
      while (list.children.length > 6) list.removeChild(list.lastChild);
      if (HAS.gsap && !REDUCED) gsap.from(node, { opacity: 0, y: -12, duration: .55, ease: 'power2.out' });
      if (tick) tick.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false });
      if (drift) drift.textContent = (0.0031 + (Math.random() - 0.5) * 0.0008).toFixed(4) + ' ppm';
    }, 2700);
  }

  /* ═══════════════════════════════════════════════════════════════
     09 · TELEMETRY BARS
     ═══════════════════════════════════════════════════════════════ */
  function initBars() {
    var host = $('#bars');
    if (!host) return;
    for (var i = 0; i < 28; i++) {
      var b = document.createElement('i');
      b.dataset.h = (18 + Math.abs(Math.sin(i * 0.62)) * 78 + rnd(0, 10)).toFixed(0);
      host.appendChild(b);
    }
    var kids = $$('i', host);
    if (!HAS.gsap || !HAS.trig || REDUCED) {
      kids.forEach(function (b) { b.style.height = b.dataset.h + '%'; });
      return;
    }
    ScrollTrigger.create({
      trigger: host, start: 'top 88%', once: true,
      onEnter: function () {
        kids.forEach(function (b, i) {
          gsap.to(b, { height: b.dataset.h + '%', duration: 1.1, ease: 'elastic.out(1,0.75)', delay: i * 0.028 });
        });
      }
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     10 · PINNED STACKED STORY
     ═══════════════════════════════════════════════════════════════ */
  function initStack() {
    var items = $$('.stack__item');
    if (!items.length || !HAS.gsap || !HAS.trig) return;

    items.forEach(function (it, i) {
      var card = $('.cardx', it);
      if (!card) return;

      /* content fade-in on first arrival */
      var inner = $$('.cardx__lede, .cardx__text, .cardx__specs, .cardx__stamp', it);
      if (inner.length && !REDUCED) {
        gsap.from(inner, {
          y: 26, opacity: 0, duration: .85, ease: 'power3.out', stagger: .07,
          scrollTrigger: { trigger: it, start: 'top 78%', once: true }
        });
      }

      /* scale-down + dim as the next card rides over it */
      if (i < items.length - 1) {
        gsap.to(card, {
          scale: 0.925, opacity: 0.34, filter: 'blur(3px)', ease: 'none',
          scrollTrigger: { trigger: items[i + 1], start: 'top bottom', end: 'top top', scrub: true }
        });
      }
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     11 · CHAMBER ROWS — cursor-following preview
     ═══════════════════════════════════════════════════════════════ */
  var pv = { root: null, img: null, cap: null, x: 0, y: 0, tx: 0, ty: 0, live: false };

  function initRows() {
    pv.root = $('#rowPreview'); pv.img = $('#rowPreviewImg'); pv.cap = $('#rowPreviewMeta');
    var rows = $$('#rows .row');
    if (!pv.root || !rows.length) return;

    pv.x = pv.tx = window.innerWidth / 2;
    pv.y = pv.ty = window.innerHeight / 2;

    rows.forEach(function (row) {
      row.addEventListener('pointerenter', function () {
        if (!FINE) return;
        var seed = row.getAttribute('data-img') || 'chronos-chamber';
        pv.img.src = 'https://picsum.photos/seed/' + seed + '/560/700';
        pv.cap.textContent = (row.getAttribute('data-meta') || '') + ' · ' + (row.getAttribute('data-cap') || '');
        pv.root.classList.add('is-on');
        pv.live = true;
      });
      row.addEventListener('pointerleave', function () {
        pv.root.classList.remove('is-on'); pv.live = false;
      });
      row.addEventListener('pointermove', function (e) {
        pv.tx = clamp(e.clientX + 150, 130, window.innerWidth - 130);
        pv.ty = clamp(e.clientY, 160, window.innerHeight - 170);
      }, { passive: true });
    });

    /* row entrance */
    if (HAS.gsap && HAS.trig && !REDUCED) {
      gsap.from(rows, {
        y: 22, opacity: 0, duration: .8, ease: 'power3.out', stagger: .05,
        scrollTrigger: { trigger: '#rows', start: 'top 82%', once: true }
      });
    }
  }

  function previewFrame(dt) {
    if (!pv.root) return;
    var k = 1 - Math.pow(0.0006, dt);
    pv.x += (pv.tx - pv.x) * k;
    pv.y += (pv.ty - pv.y) * k;
    var s = pv.live ? 'translate(-50%,-50%) scale(1)' : 'translate(-50%,-50%) scale(.9)';
    pv.root.style.transform = 'translate3d(' + pv.x + 'px,' + pv.y + 'px,0) ' + s;
  }

  /* ═══════════════════════════════════════════════════════════════
     12 · PRESCRIPTION ENGINE (calculator)
     ═══════════════════════════════════════════════════════════════ */
  var R = { min: 4, max: 80 };
  var dial = {};
  var calcState = { h: 22 };

  function metrics(h) {
    var price  = Math.round((1200 + h * 290 + h * h * 6.4) / 50) * 50;
    var cog    = 8 + h * 0.72 - h * h * 0.0021;
    var feat   = Math.round(h * 1.85 * (1 + h * 0.012));
    var yr     = Math.round(h * 52);
    var weeks  = Math.round(yr / 50);
    var sleep  = h * 0.34;
    var meet   = Math.round(h * 0.9);
    var shots  = Math.round(h * 4.2);
    var vials  = Math.max(1, Math.round(h / 12));
    var drift  = 42 - h * 0.28;
    var noise  = Math.round(h * 6.4);
    var tier, risk;
    if      (h <= 12) { tier = 'MICRODOSE';         risk = 'MINIMAL'; }
    else if (h <= 28) { tier = 'STANDARD DILATION'; risk = 'LOW'; }
    else if (h <= 48) { tier = 'DEEP FIELD';        risk = 'MODERATE'; }
    else              { tier = 'SINGULARITAS';      risk = 'ELEVATED'; }
    return {
      price: price, cog: cog, feat: feat, yr: yr, weeks: weeks,
      sleep: sleep, meet: meet, shots: shots, vials: vials, drift: drift,
      noise: noise, tier: tier, risk: risk
    };
  }

  function tweenNum(el, to, dec, prefix, suffix) {
    if (!el) return;
    var from = parseFloat(el.getAttribute('data-v'));
    if (isNaN(from)) from = 0;
    el.setAttribute('data-v', to);
    if (!HAS.gsap || REDUCED) {
      el.textContent = (prefix || '') + fmt(to, dec) + (suffix || '');
      return;
    }
    var o = { v: from };
    gsap.to(o, {
      v: to, duration: 0.7, ease: 'power3.out', overwrite: true,
      onUpdate: function () { el.textContent = (prefix || '') + fmt(o.v, dec) + (suffix || ''); }
    });
  }

  var COLLATERAL = [
    { k: 'Meetings auto-dissolved',        unit: ' / wk',        max: 72 },
    { k: 'Espresso shots avoided',         unit: ' / wk',        max: 336 },
    { k: 'Titanium vials consumed',        unit: ' / month',     max: 7 },
    { k: 'Notifications intercepted',      unit: ' / wk',        max: 512 },
    { k: 'Residual drift after refining',  unit: ' ppm',         max: 42 }
  ];

  function buildCollateral() {
    var host = $('#collateral');
    if (!host) return;
    COLLATERAL.forEach(function (c, i) {
      var li = document.createElement('li');
      li.innerHTML =
        '<div class="coll">' +
          '<span class="coll__k">' + c.k + '</span>' +
          '<span class="coll__v" data-c="' + i + '">0' + c.unit + '</span>' +
          '<span class="coll__bar"><i data-b="' + i + '"></i></span>' +
        '</div>';
      host.appendChild(li);
    });
  }

  function arcSetup() {
    dial.fill = $('#dialFill');
    dial.knob = $('#dialKnob');
    dial.ticks = $('#dialTicks');
    dial.track = $('.dial-track');
    if (!dial.fill) return;

    var r = 132, C = 2 * Math.PI * r, SPAN = 0.75;
    dial.C = C; dial.SPAN = SPAN; dial.r = r;

    dial.fill.style.strokeDasharray = C + ' ' + C;
    dial.fill.style.strokeDashoffset = C;

    if (dial.ticks) {
      var n = 54;
      for (var i = 0; i <= n; i++) {
        var a = (135 + (i / n) * 270) * Math.PI / 180;
        var long = i % 6 === 0;
        var r0 = long ? 116 : 123, r1 = 128;
        var ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        ln.setAttribute('x1', 160 + Math.cos(a) * r0);
        ln.setAttribute('y1', 160 + Math.sin(a) * r0);
        ln.setAttribute('x2', 160 + Math.cos(a) * r1);
        ln.setAttribute('y2', 160 + Math.sin(a) * r1);
        dial.ticks.appendChild(ln);
      }
      dial.tickEls = $$('line', dial.ticks);
    }
  }

  function setDial(p) {
    if (dial.fill) {
      var off = dial.C * (1 - dial.SPAN * p);
      if (HAS.gsap && !REDUCED) {
        gsap.to(dial.fill, { strokeDashoffset: off, duration: 0.5, ease: 'power2.out', overwrite: true });
      } else {
        dial.fill.style.strokeDashoffset = off;
      }
    }
    if (dial.knob) {
      var a = (135 + p * 270) * Math.PI / 180;
      var x = 160 + Math.cos(a) * dial.r, y = 160 + Math.sin(a) * dial.r;
      if (HAS.gsap && !REDUCED) {
        gsap.to(dial.knob, { attr: { cx: x, cy: y }, duration: 0.5, ease: 'power2.out', overwrite: true });
      } else {
        dial.knob.setAttribute('cx', x); dial.knob.setAttribute('cy', y);
      }
    }
    if (dial.tickEls) {
      dial.tickEls.forEach(function (t, i) { t.classList.toggle('on', (i / dial.tickEls.length) <= p); });
    }
  }

  function renderCalc(h) {
    var m = metrics(h);
    var p = (h - R.min) / (R.max - R.min);

    var hv = $('#hoursVal');
    if (hv) hv.textContent = h;
    tweenNum($('#cogVal'),  m.cog,   1);
    tweenNum($('#featVal'), m.feat,  0);
    tweenNum($('#yearVal'), m.yr,    0);
    tweenNum($('#sleepVal'),m.sleep, 1);
    tweenNum($('#priceVal'),m.price, 0, 'CHF ');

    var tiers = $('#tierVal');
    if (tiers && tiers.textContent !== m.tier) {
      tiers.textContent = m.tier;
      if (HAS.gsap && !REDUCED) gsap.fromTo(tiers, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .45, ease: 'power2.out' });
    }
    var risk = $('#riskLabel');
    if (risk) risk.textContent = 'RISK PROFILE: ' + m.risk;

    var fill = $('#sliderFill');
    if (fill) fill.style.width = (p * 100) + '%';

    setDial(p);

    var vals  = $$('[data-c]', $('#collateral'));
    var bars  = $$('[data-b]', $('#collateral'));
    var arr   = [m.meet, m.shots, m.vials, m.noise, +m.drift.toFixed(1)];
    vals.forEach(function (el, i) {
      var to = arr[i];
      var unit = COLLATERAL[i].unit;
      var from = parseFloat(el.getAttribute('data-v')); if (isNaN(from)) from = 0;
      el.setAttribute('data-v', to);
      if (!HAS.gsap || REDUCED) { el.textContent = fmt(to, i === 4 ? 1 : 0) + unit; return; }
      var o = { v: from };
      gsap.to(o, { v: to, duration: .65, ease: 'power2.out', overwrite: true,
        onUpdate: function () { el.textContent = fmt(o.v, i === 4 ? 1 : 0) + unit; } });
    });
    bars.forEach(function (b, i) {
      var pct = clamp((arr[i] / COLLATERAL[i].max) * 100, 2, 100);
      if (HAS.gsap && !REDUCED) gsap.to(b, { width: pct + '%', duration: .6, ease: 'power2.out', overwrite: true });
      else b.style.width = pct + '%';
    });

    var fh = $('#formHours');
    if (fh) fh.textContent = h + ' h';

    $$('.chip').forEach(function (c) {
      c.classList.toggle('is-on', parseInt(c.getAttribute('data-set'), 10) === h);
    });
  }

  function initCalculator() {
    buildCollateral();
    arcSetup();
    var slider = $('#hours');
    if (!slider) return;

    var onInput = function () {
      calcState.h = clamp(parseInt(slider.value, 10) || R.min, R.min, R.max);
      renderCalc(calcState.h);
    };
    slider.addEventListener('input', onInput);
    slider.addEventListener('change', onInput);

    $$('.chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var target = clamp(parseInt(chip.getAttribute('data-set'), 10) || R.min, R.min, R.max);
        if (HAS.gsap && !REDUCED) {
          var o = { v: calcState.h };
          gsap.to(o, {
            v: target, duration: 0.85, ease: 'elastic.out(1, 0.8)', overwrite: true,
            onUpdate: function () {
              calcState.h = Math.round(o.v);
              slider.value = calcState.h;
              renderCalc(calcState.h);
            }
          });
        } else {
          calcState.h = target; slider.value = target; renderCalc(target);
        }
        toast('Preset loaded — ' + metrics(target).tier);
      });
    });

    renderCalc(calcState.h);

    /* Dial draw-in on arrival */
    if (HAS.gsap && HAS.trig && !REDUCED && dial.fill) {
      ScrollTrigger.create({
        trigger: '#calculator', start: 'top 70%', once: true,
        onEnter: function () { renderCalc(calcState.h); }
      });
    }

    var go = $('#toReserve');
    if (go) {
      go.addEventListener('click', function () {
        var m = metrics(calcState.h);
        var fh = $('#formHours'); if (fh) fh.textContent = calcState.h + ' h';
        var sel = $('#reserveForm [name="chamber"]');
        if (sel && sel.options.length > 1) sel.selectedIndex = 0;
        if (lenis) lenis.scrollTo('#reserve', { offset: -68, duration: 1.3 });
        else { var t = $('#reserve'); if (t) t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }); }
        toast('Setting ' + m.tier + ' · CHF ' + fmt(m.price) + ' carried to form ΔT-114');
      });
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     13 · FAQ ACCORDION
     ═══════════════════════════════════════════════════════════════ */
  function initFAQ() {
    var items = $$('#faqList .faq__item');
    items.forEach(function (item) {
      var btn = $('.faq__q', item), panel = $('.faq__a', item);
      if (!btn || !panel) return;

      btn.addEventListener('click', function () {
        var open = item.classList.contains('is-open');

        items.forEach(function (other) {
          if (other === item) return;
          var op = $('.faq__a', other);
          if (other.classList.contains('is-open')) {
            other.classList.remove('is-open');
            $('.faq__q', other).setAttribute('aria-expanded', 'false');
            if (HAS.gsap && !REDUCED) gsap.to(op, { height: 0, duration: .5, ease: 'power3.inOut' });
            else op.style.height = '0px';
          }
        });

        item.classList.toggle('is-open', !open);
        btn.setAttribute('aria-expanded', String(!open));

        if (HAS.gsap && !REDUCED) {
          gsap.to(panel, { height: open ? 0 : 'auto', duration: .6, ease: 'power3.inOut' });
        } else {
          panel.style.height = open ? '0px' : 'auto';
        }
      });
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     14 · RESERVATION FORM
     ═══════════════════════════════════════════════════════════════ */
  function initForm() {
    var form = $('#reserveForm');
    if (!form) return;
    var err = $('#formErr'), success = $('#formSuccess'), out = $('#reserveId');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var el = form.elements;
      var name  = (el['name']  && el['name'].value  || '').trim();
      var email = (el['email'] && el['email'].value || '').trim();
      var term  = el['terms'] ? el['terms'].checked : false;

      var msg = '';
      if (name.length < 2) msg = '⚠ A legal name is required for the Federal ΔT registry.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) msg = '⚠ That address will not reach you inside a dilated week.';
      else if (!term) msg = '⚠ The Mutual Abandonment Clause must be accepted.';

      if (msg) {
        if (err) {
          err.textContent = msg;
          if (HAS.gsap && !REDUCED) gsap.fromTo(err, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: .4, ease: 'power2.out' });
          else err.style.opacity = '1';
        }
        if (HAS.gsap && !REDUCED) gsap.fromTo(form, { x: 0 }, { x: 8, duration: .08, repeat: 5, yoyo: true, ease: 'linear', onComplete: function () { gsap.set(form, { x: 0 }); } });
        return;
      }

      if (err) err.style.opacity = '0';

      var codes = ['ZRH', 'GVA', 'BSL', 'LAU', 'ZER', 'LUG'];
      var sel = el['chamber'];
      var chosen = sel ? sel.value : '';
      var code = codes[0];
      if (/Genève/.test(chosen)) code = 'GVA';
      else if (/Basel/.test(chosen)) code = 'BSL';
      else if (/Lausanne/.test(chosen)) code = 'LAU';
      else if (/Zermatt/.test(chosen)) code = 'ZER';
      else if (/Lugano/.test(chosen)) code = 'LUG';

      if (out) {
        out.textContent = 'CHRONOS-ΔT-' + pad3(rnd(100, 999)) + (Math.random() > .5 ? '9' : '4') + '-' + code;
      }

      if (success) {
        success.classList.add('is-on');
        if (HAS.gsap && !REDUCED) {
          gsap.from('#formSuccess > *', { y: 22, opacity: 0, duration: .75, stagger: .1, ease: 'power3.out' });
          gsap.from('.success__ring', { scale: .6, rotate: -35, duration: 1, ease: 'elastic.out(1,.6)' });
        }
      }
      toast('File submitted to the duty desk');
      icons();
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     15 · MOBILE MENU
     ═══════════════════════════════════════════════════════════════ */
  var menuEl, burgerEl;
  function openMenu() {
    if (!menuEl) return;
    menuEl.classList.add('is-open');
    menuEl.setAttribute('aria-hidden', 'false');
    if (burgerEl) burgerEl.setAttribute('aria-expanded', 'true');
    if (lenis) lenis.stop();
    document.body.classList.add('is-locked');
    if (HAS.gsap && !REDUCED) gsap.from('#menu .menu__nav a', { y: 34, opacity: 0, duration: .7, stagger: .05, ease: 'power3.out', delay: .12 });
  }
  function closeMenu() {
    if (!menuEl || !menuEl.classList.contains('is-open')) return;
    menuEl.classList.remove('is-open');
    menuEl.setAttribute('aria-hidden', 'true');
    if (burgerEl) burgerEl.setAttribute('aria-expanded', 'false');
    if (lenis) lenis.start();
    document.body.classList.remove('is-locked');
  }
  function initMenu() {
    menuEl = $('#menu'); burgerEl = $('#burger');
    var closeBtn = $('#menuClose');
    if (burgerEl) burgerEl.addEventListener('click', function () {
      menuEl.classList.contains('is-open') ? closeMenu() : openMenu();
    });
    if (closeBtn) closeBtn.addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  }

  /* ═══════════════════════════════════════════════════════════════
     16 · TOAST
     ═══════════════════════════════════════════════════════════════ */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 3200);
  }

  /* ═══════════════════════════════════════════════════════════════
     17 · CLOCKS
     ═══════════════════════════════════════════════════════════════ */
  function initClocks() {
    var zrh = $('#clockZrh');
    var cells = $$('[data-clock]');
    if (!zrh && !cells.length) return;

    function tickClocks() {
      var now = new Date();
      if (zrh) zrh.textContent = now.toLocaleTimeString('en-GB', { hour12: false, timeZone: 'Europe/Zurich' });
      cells.forEach(function (c) {
        var tz = c.getAttribute('data-clock') || 'UTC';
        try {
          c.textContent = now.toLocaleTimeString('en-GB', { hour12: false, timeZone: tz });
        } catch (e) {
          c.textContent = now.toLocaleTimeString('en-GB', { hour12: false });
        }
      });
    }
    tickClocks();
    setInterval(tickClocks, 1000);
  }

  /* ═══════════════════════════════════════════════════════════════
     18 · THREE.JS WIREFRAME CHRONOMETER + PARTICLE FIELD
     ═══════════════════════════════════════════════════════════════ */
  function initWebGL() {
    var canvas = $('#webgl');
    if (!canvas || !HAS.three) return;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 7.6);

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !MOBILE, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);

    var group = new THREE.Group();
    scene.add(group);

    var limeMat  = new THREE.MeshBasicMaterial({ color: 0xd9ff00, transparent: true, opacity: 0.34, wireframe: true });
    var softMat  = new THREE.MeshBasicMaterial({ color: 0xf5f5f7, transparent: true, opacity: 0.14, wireframe: true });
    var solidLim = new THREE.MeshBasicMaterial({ color: 0xd9ff00, transparent: true, opacity: 0.55 });
    var solidPlt = new THREE.MeshBasicMaterial({ color: 0xf5f5f7, transparent: true, opacity: 0.30 });

    // Outer & inner chronometer rings
    var ringOuter = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.025, 10, 96), limeMat);
    var ringMid   = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.018, 8, 84), softMat);
    var ringInner = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.015, 8, 72), limeMat);
    ringMid.rotation.x = Math.PI * 0.28;
    ringInner.rotation.y = Math.PI * 0.22;
    group.add(ringOuter, ringMid, ringInner);

    // 12 dial indices
    var tickGeo = new THREE.BoxGeometry(0.03, 0.18, 0.03);
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2;
      var tick = new THREE.Mesh(tickGeo, i % 3 === 0 ? solidLim : solidPlt);
      tick.position.set(Math.cos(a) * 2.55, Math.sin(a) * 2.55, 0);
      tick.rotation.z = a - Math.PI / 2;
      group.add(tick);
    }

    // Sweeping hands
    var handHour = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.35, 0.025), solidPlt);
    handHour.position.set(0, 0.55, 0.06);
    var handSec  = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1.95, 0.014), solidLim);
    handSec.position.set(0, 0.78, 0.1);
    var handPivot = new THREE.Group();
    handPivot.add(handHour, handSec);
    group.add(handPivot);

    // Core jewel
    var core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 1), limeMat);
    group.add(core);

    // Particle field
    var count = MOBILE ? 450 : 1200;
    var pos = new Float32Array(count * 3);
    for (var p = 0; p < count; p++) {
      var r = 2.2 + Math.random() * 7.5;
      var th = Math.random() * Math.PI * 2;
      var ph = Math.acos(2 * Math.random() - 1);
      pos[p * 3]     = r * Math.sin(ph) * Math.cos(th);
      pos[p * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      pos[p * 3 + 2] = r * Math.cos(ph);
    }
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pMat = new THREE.PointsMaterial({
      color: 0xd9ff00, size: 0.022, transparent: true, opacity: 0.28,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var points = new THREE.Points(pGeo, pMat);
    scene.add(points);

    var mx = 0, my = 0;
    if (FINE) {
      window.addEventListener('mousemove', function (e) {
        mx = (e.clientX / window.innerWidth) * 2 - 1;
        my = -(e.clientY / window.innerHeight) * 2 + 1;
      }, { passive: true });
    }

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    var t0 = performance.now();
    function renderFrame() {
      requestAnimationFrame(renderFrame);
      if (REDUCED) {
        renderer.render(scene, camera);
        return;
      }
      var t = (performance.now() - t0) * 0.001;
      var vel = clamp(Math.abs(scrollState.v) * 0.015, 0, 1.5);

      ringOuter.rotation.z = t * 0.06;
      ringMid.rotation.y   = t * 0.14;
      ringInner.rotation.x = t * 0.18;
      handPivot.rotation.z = -t * 0.22 - vel * 0.4;
      core.rotation.y      = t * 0.4;
      core.rotation.x      = t * 0.25;

      group.rotation.y += (mx * 0.35 - group.rotation.y) * 0.04;
      group.rotation.x += (my * 0.22 - group.rotation.x) * 0.04;
      var targetScale = 1 + vel * 0.12 - clamp(scrollState.p * 0.35, 0, 0.35);
      group.scale.setScalar(group.scale.x + (targetScale - group.scale.x) * 0.08);

      points.rotation.y = t * 0.025 + mx * 0.08;
      points.rotation.x = my * 0.05 + scrollState.p * 0.4;

      renderer.render(scene, camera);
    }
    renderFrame();
  }

  /* ═══════════════════════════════════════════════════════════════
     19 · BOOT
     ═══════════════════════════════════════════════════════════════ */
  function boot() {
    initSmooth();
    initAnchors();
    initCursor();
    initWebGL();
    initPreloader(initHeroKinetic);
    initReveals();
    initCounters();
    initScramble();
    initFeed();
    initBars();
    initStack();
    initRows();
    initCalculator();
    initFAQ();
    initForm();
    initMenu();
    initClocks();

    if (HAS.trig) {
      window.addEventListener('load', function () {
        ScrollTrigger.refresh();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
