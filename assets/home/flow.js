(function () {
  document.documentElement.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function hash(i) { var x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ---------- Spoke dial ----------
     36 spokes. Blue reaching out, rose reaching in. Used for the seven-patterns scene,
     where it changes shape for each pattern, and as the Rai mark. */
  var N = 36, R_IN = 64, R_OUT = 98, SW = 7.5;
  var COL = { w: [243, 238, 229], b: [156, 195, 230], r: [217, 163, 174], y: [227, 223, 107] };
  function bump(a, c, w) { var d = Math.abs(((a - c + 540) % 360) - 180); return Math.exp(-(d * d) / (2 * w * w)); }
  var SHAPES = {
    neutral: function (a) { return { o: 26 * bump(a, 80, 26), n: 18 * bump(a, 222, 20) }; },
    p1: function (a) { return { o: 8 * bump(a, 30, 12), n: 24 * bump(a, 230, 38) }; },              // Security Seeker
    p2: function (a) { return { o: 30 * bump(a, 70, 40), n: 0 }; },                                  // Confident Builder
    p3: function (a, i) { return { o: 0, n: i % 3 === 0 ? 12 : 0 }; },                               // Quiet Worrier
    p4: function (a, i) { var on = (a < 200 || hash(i) > .7); return { o: on ? 6 + 30 * hash(i + 3) : 0, n: 0 }; }, // Avid Optimist
    p5: function (a, i) { return { o: i % 2 === 0 ? 11 : 0, n: 0 }; },                               // Informed Analyst
    p6: function (a) { return { o: 32 * bump(a, 18, 20), n: 0 }; },                                  // Present Explorer
    p7: function (a) { return { o: 10 * bump(a, 45, 18), n: 10 * bump(a, 225, 18) }; }               // Pragmatic Realist
  };
  function target(name) {
    var f = SHAPES[name] || SHAPES.neutral, out = [];
    for (var i = 0; i < N; i++) {
      var s = f(i * 360 / N, i);
      var c = s.o > 2.5 ? COL.b : s.n > 2.5 ? COL.r : COL.w;
      out.push({ o: s.o, n: s.n, c: c.slice() });
    }
    return out;
  }
  function Dial(svg) {
    this.lines = [];
    this.state = target(svg.getAttribute('data-dial'));
    this.progress = parseInt(svg.getAttribute('data-progress') || '-1', 10);
    for (var i = 0; i < N; i++) {
      var l = document.createElementNS(NS, 'line');
      l.setAttribute('stroke-width', SW);
      svg.appendChild(l);
      this.lines.push(l);
    }
    this.draw();
  }
  Dial.prototype.draw = function () {
    for (var i = 0; i < N; i++) {
      var s = this.state[i], a = (i / N) * Math.PI * 2;
      var sin = Math.sin(a), cos = -Math.cos(a);
      var r1 = R_IN - s.n, r2 = R_OUT + s.o;
      var l = this.lines[i];
      l.setAttribute('x1', (sin * r1).toFixed(2)); l.setAttribute('y1', (cos * r1).toFixed(2));
      l.setAttribute('x2', (sin * r2).toFixed(2)); l.setAttribute('y2', (cos * r2).toFixed(2));
      var c = (this.progress >= 0 && i < this.progress) ? COL.y : s.c;
      l.setAttribute('stroke', 'rgb(' + c.map(Math.round).join(',') + ')');
    }
  };
  Dial.prototype.morph = function (name, ms) {
    var self = this, from = this.state.map(function (s) { return { o: s.o, n: s.n, c: s.c.slice() }; });
    var to = target(name), t0 = performance.now();
    ms = reduce ? 0 : (ms || 900);
    cancelAnimationFrame(this.raf);
    function step(now) {
      var t = ms ? Math.min(1, (now - t0) / ms) : 1;
      for (var i = 0; i < N; i++) {
        // ripple round the dial: each spoke starts a little later
        var k = ease(clamp(t * 1.6 - (i / N) * .6));
        var a = from[i], b = to[i], s = self.state[i];
        s.o = a.o + (b.o - a.o) * k; s.n = a.n + (b.n - a.n) * k;
        for (var j = 0; j < 3; j++) s.c[j] = a.c[j] + (b.c[j] - a.c[j]) * k;
      }
      self.draw();
      if (t < 1) self.raf = requestAnimationFrame(step);
    }
    this.raf = requestAnimationFrame(step);
  };
  var dials = new Map();
  document.querySelectorAll('svg[data-dial]').forEach(function (svg) { dials.set(svg, new Dial(svg)); });

  /* ---------- Pattern ring ----------
     25 traits in five areas. Every trait has a block on the middle band.
     A superpower adds a blue block reaching out; a roadblock adds a rose block reaching in;
     a steady trait adds a short cream block. The values below are samples for illustration. */
  var RR = 120, GAP = 7;
  var AREAS = [['Saving', 4], ['Spending', 3], ['Markets', 7], ['Investment', 5], ['Retirement', 6]];
  var SLOTS = 25, SLOT_W = (360 - AREAS.length * GAP) / SLOTS, PAD = Math.min(1.1, SLOT_W * .12);
  var BAND0 = .66 * RR, BAND1 = .74 * RR, IN0 = (.66 - .028) * RR, OUT0 = .768 * RR, HUB = .44 * RR;
  var C_UP = [150, 188, 220], C_MID = [238, 232, 222];
  // [mean score per area, spread, seed]
  var MIX = {
    p1: [[.82, .66, .36, .42, .72], .2, 13],   // Security Seeker
    p2: [[.86, .36, .56, .66, .66], .2, 30],   // Confident Builder
    p3: [[.68, .58, .30, .36, .52], .18, 19],  // Quiet Worrier
    p4: [[.46, .42, .84, .82, .60], .22, 1],   // Avid Optimist
    p5: [[.62, .66, .74, .80, .50], .2, 12],    // Informed Analyst
    p6: [[.38, .74, .60, .52, .30], .24, 31],   // Present Explorer
    p7: [[.56, .55, .54, .57, .55], .16, 13]   // Pragmatic Realist
  };
  function values(name) {
    var m = MIX[name] || MIX.p2, out = [], i = 0;
    AREAS.forEach(function (a, ai) {
      var vs = [];
      for (var j = 0; j < a[1]; j++, i++) vs.push(Math.max(.12, Math.min(.96, m[0][ai] + (hash(i * 7 + m[2] * 31) - .5) * 2 * m[1])));
      vs.sort(function (x, y) { return x - y; });
      out = out.concat(vs);
    });
    return out;
  }
  function ringTarget(name) {
    var v = values(name), g = 0, r = 0, i = 0, top = 0, best = -1;
    var slots = v.map(function (x) {
      if (x < .42) { r++; return { n: RR * (.07 + .1 * clamp((.42 - x) / .27)), o: 0, c: C_MID.slice() }; }
      if (x >= .68) { g++; return { n: 0, o: RR * (.07 + .1 * clamp((x - .68) / .27)), c: C_UP.slice() }; }
      return { n: 0, o: RR * .07, c: C_MID.slice() };
    });
    AREAS.forEach(function (a, ai) {
      var s = 0;
      for (var j = 0; j < a[1]; j++) s += v[i++];
      if (s / a[1] > best) { best = s / a[1]; top = ai; }
    });
    return { slots: slots, g: g, r: r, top: top };
  }
  function pt(deg, r) { var a = deg * Math.PI / 180; return (Math.sin(a) * r).toFixed(2) + ' ' + (-Math.cos(a) * r).toFixed(2); }
  // A block: part of a ring between two angles and two radii. The stroke rounds its corners.
  function block(a0, a1, r0, r1) {
    if (r1 - r0 < 2.4) return '';
    r0 += .8; r1 -= .8;
    return 'M' + pt(a0, r1) + 'A' + r1 + ' ' + r1 + ' 0 0 1 ' + pt(a1, r1) + 'L' + pt(a1, r0) + 'A' + r0 + ' ' + r0 + ' 0 0 0 ' + pt(a0, r0) + 'Z';
  }
  function arc(a0, a1, r) {
    var sweep = a1 > a0 ? 1 : 0;
    return 'M' + pt(a0, r) + 'A' + r + ' ' + r + ' 0 0 ' + sweep + ' ' + pt(a1, r);
  }
  function el(svg, tag, cls) {
    var e = document.createElementNS(NS, tag);
    if (cls) e.setAttribute('class', cls);
    svg.appendChild(e);
    return e;
  }
  var ringId = 0;
  function Ring(svg) {
    var self = this, id = 'ring' + (++ringId), labels = svg.hasAttribute('data-labels'), a = GAP / 2;
    this.slots = []; this.arcs = [];
    // the superpower and roadblock counts shown under the ring, when it sits in a pattern box
    var box = svg.closest('.pbox');
    this.countG = box && box.querySelector('.pbox-count .g');
    this.countR = box && box.querySelector('.pbox-count .r');
    AREAS.forEach(function (area, ai) {
      var a0 = a, a1 = a + area[1] * SLOT_W, mid = (a0 + a1) / 2;
      var hub = el(svg, 'path', 'ring-arc');
      hub.setAttribute('d', arc(a0 + 3, a1 - 3, HUB));
      self.arcs.push(hub);
      for (var j = 0; j < area[1]; j++) {
        var s0 = a0 + j * SLOT_W + PAD, s1 = a0 + (j + 1) * SLOT_W - PAD;
        el(svg, 'path', 'ring-band').setAttribute('d', block(s0, s1, BAND0, BAND1));
        self.slots.push({ a0: s0, a1: s1, inner: el(svg, 'path', 'ring-in'), outer: el(svg, 'path') });
      }
      if (labels) {
        // Area names follow the ring; on the lower half they run the other way so they stay upright
        var flip = mid > 90 && mid < 270, guide = el(svg, 'path', 'ring-guide');
        guide.setAttribute('id', id + '-' + ai);
        guide.setAttribute('d', flip ? arc(mid + 44, mid - 44, RR + 12) : arc(mid - 44, mid + 44, RR + 7));
        var text = el(svg, 'text', 'ring-label'), tp = document.createElementNS(NS, 'textPath');
        tp.setAttribute('href', '#' + id + '-' + ai);
        tp.setAttribute('startOffset', '50%');
        tp.setAttribute('text-anchor', 'middle');
        tp.textContent = area[0].toUpperCase() + ' ›';
        text.appendChild(tp);
      }
      a = a1 + GAP;
    });
    if (svg.hasAttribute('data-name')) {
      this.name = [el(svg, 'text', 'ring-name'), el(svg, 'text', 'ring-name')];
      this.name[0].setAttribute('y', -3); this.name[1].setAttribute('y', 12);
      this.setName(svg.getAttribute('data-name'));
    }
    var t = ringTarget(svg.getAttribute('data-ring'));
    this.state = t.slots;
    this.mark(t);
    this.draw();
  }
  Ring.prototype.setName = function (name) {
    if (!this.name) return;
    var w = name.split(' ');
    this.name[0].textContent = w[0];
    this.name[1].textContent = w.slice(1).join(' ');
  };
  Ring.prototype.mark = function (t) {
    this.arcs.forEach(function (p, i) { p.classList.toggle('is-top', i === t.top); });
    if (this.countG) this.countG.textContent = t.g + ' superpower' + (t.g === 1 ? '' : 's');
    if (this.countR) this.countR.textContent = t.r + ' roadblock' + (t.r === 1 ? '' : 's');
  };
  Ring.prototype.draw = function () {
    for (var i = 0; i < SLOTS; i++) {
      var s = this.slots[i], st = this.state[i], rgb = 'rgb(' + st.c.map(Math.round).join(',') + ')';
      s.inner.setAttribute('d', block(s.a0, s.a1, IN0 - st.n, IN0));
      s.outer.setAttribute('d', block(s.a0, s.a1, OUT0, OUT0 + st.o));
      s.outer.setAttribute('fill', rgb); s.outer.setAttribute('stroke', rgb);
    }
  };
  Ring.prototype.morph = function (name, ms) {
    var self = this, to = ringTarget(name), t0 = performance.now();
    var from = this.state.map(function (s) { return { o: s.o, n: s.n, c: s.c.slice() }; });
    ms = reduce ? 0 : (ms || 900);
    this.mark(to);
    cancelAnimationFrame(this.raf);
    function step(now) {
      var t = ms ? Math.min(1, (now - t0) / ms) : 1;
      for (var i = 0; i < SLOTS; i++) {
        // ripple round the ring: each block starts a little later
        var k = ease(clamp(t * 1.6 - (i / SLOTS) * .6));
        var a = from[i], b = to.slots[i], s = self.state[i];
        s.o = a.o + (b.o - a.o) * k; s.n = a.n + (b.n - a.n) * k;
        for (var j = 0; j < 3; j++) s.c[j] = a.c[j] + (b.c[j] - a.c[j]) * k;
      }
      self.draw();
      if (t < 1) self.raf = requestAnimationFrame(step);
    }
    this.raf = requestAnimationFrame(step);
  };

  var rings = new Map();
  document.querySelectorAll('svg[data-ring]').forEach(function (svg) { rings.set(svg, new Ring(svg)); });

  /* A ring marked data-cycle moves through the seven patterns by itself while it is on screen */
  var NAMES = { p1: 'Security Seeker', p2: 'Confident Builder', p3: 'Quiet Worrier', p4: 'Avid Optimist', p5: 'Informed Analyst', p6: 'Present Explorer', p7: 'Pragmatic Realist' };
  if (!reduce && 'IntersectionObserver' in window) {
    document.querySelectorAll('svg[data-cycle]').forEach(function (svg) {
      var ring = rings.get(svg), keys = Object.keys(NAMES), i = Math.max(0, keys.indexOf(svg.getAttribute('data-ring'))), timer = null;
      new IntersectionObserver(function (es) {
        var on = es[0].isIntersecting;
        if (on && !timer) timer = setInterval(function () {
          i = (i + 1) % keys.length;
          ring.morph(keys[i], 1100);
          ring.setName(NAMES[keys[i]]);
        }, 3200);
        if (!on && timer) { clearInterval(timer); timer = null; }
      }, { threshold: .35 }).observe(svg);
    });
  }

  /* ---------- Phone videos: recorded walks through the app ----------
     Each plays only while it is on screen; with reduced motion it stays on a still screen.
     The hero starts as soon as it shows; the others wait until the phone is mostly in view.
     The hero reel opens on the Rai mark, so its poster is that opening frame. Where it cannot play
     (reduced motion, or autoplay refused, as in Low Power Mode) data-still names an app screen to show instead. */
  document.querySelectorAll('video.phone-video').forEach(function (tour) {
    var still = tour.getAttribute('data-still');
    if (reduce) { tour.removeAttribute('autoplay'); tour.pause(); if (still) { tour.poster = still; tour.load(); } return; }
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) {
        var pr = tour.play();
        if (pr && pr.catch) pr.catch(function (e) { if (still && e && e.name === 'NotAllowedError' && !tour.played.length) tour.poster = still; });
      }
      else tour.pause();
    }, { threshold: tour.closest('.phone-hero') ? .15 : .5 }).observe(tour);
  });

  /* ---------- Header background after scrolling ---------- */
  var header = document.querySelector('.site-header');

  /* ---------- Statement: words light up as you scroll ---------- */
  var reveal = document.querySelector('[data-reveal]');
  var words = [];
  if (reveal) {
    reveal.innerHTML = reveal.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
    words = reveal.querySelectorAll('.w');
  }

  /* ---------- Pinned scenes ---------- */
  var scenes = [].slice.call(document.querySelectorAll('[data-scene]')).map(function (el) {
    var n = parseInt(el.getAttribute('data-scene'), 10);
    return { el: el, n: n, step: -1, flow: el.classList.contains('scene-day'), rows: el.querySelectorAll('.row'), sets: el.querySelectorAll('.chat-set'), dial: dials.get(el.querySelector('.dial-pattern')) };
  });
  var dialName = document.getElementById('dial-name');
  function setStep(sc, k) {
    if (k === sc.step) return;
    var first = sc.step < 0;
    sc.step = k;
    sc.el.setAttribute('data-step', k);
    sc.rows.forEach(function (r, i) { r.classList.toggle('is-on', i === k); });
    sc.sets.forEach(function (s, i) { s.classList.toggle('is-on', i === k); });
    if (sc.dial) {
      var row = sc.rows[k];
      sc.dial.morph(row.getAttribute('data-shape'), first ? 1 : (sc.ms || 1000));
      if (dialName) dialName.textContent = row.querySelector('b').textContent;
    }
  }

  /* On phones and tablets the "week with Rai" scene is not pinned (see flow.css). It sits in the page at
     full size and runs through its three moments by itself while on screen; tapping a moment shows it. */
  var flowMq = window.matchMedia('(max-width:900px)');
  function runScene(sc) {
    clearInterval(sc.timer); sc.timer = null;
    if (sc.auto && sc.seen && !reduce) sc.timer = setInterval(function () { setStep(sc, (sc.step + 1) % sc.n); }, 4500);
  }
  function layoutScenes() {
    scenes.forEach(function (sc) {
      sc.auto = sc.flow && flowMq.matches;
      sc.el.style.height = sc.auto ? '' : 'calc(100svh + ' + (sc.n * 60) + 'svh)';
      if (sc.auto && sc.step < 0) setStep(sc, 0);
      runScene(sc);
    });
  }
  scenes.forEach(function (sc) {
    if (!sc.flow) return;
    sc.rows.forEach(function (r, i) {
      r.addEventListener('click', function () { if (sc.auto) { setStep(sc, i); runScene(sc); } });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { sc.seen = es[0].isIntersecting; runScene(sc); }, { threshold: .35 }).observe(sc.el.querySelector('.scene-visual'));
    } else { sc.seen = true; }
  });
  layoutScenes();
  function relayout() { layoutScenes(); onScroll(); }
  if (flowMq.addEventListener) flowMq.addEventListener('change', relayout); else if (flowMq.addListener) flowMq.addListener(relayout);

  var ticking = false;
  function onScroll() {
    ticking = false;
    var vh = window.innerHeight;
    header.classList.toggle('is-scrolled', window.scrollY > 40);

    if (reveal) {
      var r = reveal.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (vh * .85 - r.top) / (r.height + vh * .35)));
      var lit = Math.round(p * words.length);
      for (var i = 0; i < words.length; i++) words[i].classList.toggle('lit', i < lit);
    }

    scenes.forEach(function (sc) {
      if (sc.auto) return;
      var rect = sc.el.getBoundingClientRect();
      var p = Math.min(.9999, Math.max(0, -rect.top / (rect.height - vh)));
      setStep(sc, Math.floor(p * sc.n));
    });
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Seven patterns: runs through by itself while on screen ----------
     Pointing at a row holds on that pattern; a tap or click picks it and the run carries on from there. */
  document.querySelectorAll('[data-auto]').forEach(function (el) {
    var rows = el.querySelectorAll('.row');
    var sc = { el: el, n: rows.length, step: -1, ms: 800, rows: rows, sets: [], dial: dials.get(el.querySelector('.dial-pattern')) };
    var timer = null, hold = false, seen = false;
    setStep(sc, 0);
    function stop() { clearInterval(timer); timer = null; }
    function start() { stop(); if (!reduce && seen) timer = setInterval(function () { if (!hold) setStep(sc, (sc.step + 1) % sc.n); }, 2000); }
    rows.forEach(function (r, i) {
      r.addEventListener('mouseenter', function () { hold = true; setStep(sc, i); });
      r.addEventListener('mouseleave', function () { hold = false; start(); });
      r.addEventListener('click', function () { setStep(sc, i); start(); });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { seen = es[0].isIntersecting; seen ? start() : stop(); }, { threshold: .3 }).observe(el);
    } else { seen = true; start(); }
  });

  /* ---------- Fade-in on enter ---------- */
  if ('IntersectionObserver' in window) {
    var fades = document.querySelectorAll('[data-fade], .statement .wrap, .hw-head, .hw-card, .hw-arrow, .life-copy, .photo, .stats .h2, .stat, .share-copy, .share .pbox, .trust-grid > *, .plan, .faq-list, .guide, .closing-in, .how-list, .step-copy, .step-visual');
    var fio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); fio.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    fades.forEach(function (el, i) {
      if (!el.classList.contains('photo')) el.classList.add('fade');
      el.style.transitionDelay = (el.matches('.stat, .plan') ? (i % 3) * .12 : 0) + 's';
      fio.observe(el);
    });
  }

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector('.menu-toggle');
  var menu = document.getElementById('mobile-menu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      toggle.setAttribute('aria-label', open ? 'Open menu' : 'Close menu');
      menu.hidden = open;
      header.classList.toggle('is-scrolled', !open || window.scrollY > 40);
    });
    menu.addEventListener('click', function (e) { if (e.target.tagName === 'A') toggle.click(); });
  }

  /* ---------- FAQ: one open at a time ---------- */
  /* ---------- Legal pages: contents list open beside the text on wide screens, collapsed on phones ---------- */
  document.querySelectorAll('details.legal-toc').forEach(function (d) {
    var wide = window.matchMedia('(min-width:901px)');
    if (wide.matches) d.open = true;
    d.addEventListener('click', function (e) { if (e.target.closest('a') && !wide.matches) d.open = false; });
  });

  /* ---------- Overlays (a <dialog> opened by a [data-open="id"] button) ---------- */
  document.querySelectorAll('[data-open]').forEach(function (btn) {
    var dlg = document.getElementById(btn.getAttribute('data-open'));
    if (!dlg || !dlg.showModal) { btn.hidden = true; return; }
    btn.addEventListener('click', function () { dlg.showModal(); dlg.scrollTop = 0; });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  });

  var qs = document.querySelectorAll('.faq-q');
  qs.forEach(function (q) {
    q.addEventListener('click', function () {
      var wasOpen = q.getAttribute('aria-expanded') === 'true';
      qs.forEach(function (o) {
        o.setAttribute('aria-expanded', 'false');
        o.querySelector('.sign').textContent = '+';
        document.getElementById(o.getAttribute('aria-controls')).hidden = true;
      });
      if (!wasOpen) {
        q.setAttribute('aria-expanded', 'true');
        q.querySelector('.sign').textContent = '−';
        document.getElementById(q.getAttribute('aria-controls')).hidden = false;
      }
    });
  });

  /* ---------- Sign-up pop-up: "Join the waitlist" and "Get the guide" are links to the sign-up form
     (data-signup holds the pop-up's title). Here they open that form in a small dialog instead of a new tab.
     The form is HubSpot's embed, loaded the first time the pop-up is asked for: it sizes itself and tells
     the page when a sign-up has gone through, which is when the title comes off (the form shows its own
     thank-you). If HubSpot's script cannot load, the link's own page is shown in a frame instead. ---------- */
  var signup = null;
  var HS = { portal: '247549732', form: 'd872ea3b-fc35-4aef-b81e-227fb32fee56', region: 'na2' };
  document.querySelectorAll('a[data-signup]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (!window.HTMLDialogElement || e.metaKey || e.ctrlKey || e.shiftKey) return;   // no dialog support, or a new tab was asked for: follow the link
      e.preventDefault();
      if (!signup) {
        signup = document.createElement('dialog');
        signup.className = 'signup';
        signup.setAttribute('aria-labelledby', 'signup-title');
        signup.innerHTML = '<div class="signup-head"><h2 class="h3" id="signup-title"></h2><button class="story-close" type="button" data-close aria-label="Close">×</button></div>' +
          '<div class="signup-body"><div class="hs-form-frame" data-region="' + HS.region + '" data-form-id="' + HS.form + '" data-portal-id="' + HS.portal + '"></div></div>';
        document.body.appendChild(signup);
        signup.addEventListener('click', function (ev) { if (ev.target === signup || ev.target.closest('[data-close]')) signup.close(); });
        window.addEventListener('hs-form-event:on-ready', function () { signup.classList.add('is-ready'); });
        window.addEventListener('hs-form-event:on-submission:success', function () { signup.classList.add('is-done'); signup.setAttribute('aria-label', 'Sign-up complete'); signup.removeAttribute('aria-labelledby'); });
        var js = document.createElement('script');
        js.src = 'https://js-' + HS.region + '.hsforms.net/forms/embed/' + HS.portal + '.js';
        js.onerror = function () {
          var frame = document.createElement('iframe');
          frame.title = 'Sign-up form'; frame.src = a.href;
          signup.querySelector('.signup-body').replaceChildren(frame);
        };
        document.head.appendChild(js);
      }
      signup.querySelector('h2').textContent = a.getAttribute('data-signup');
      signup.showModal();
    });
  });

  /* ---------- Mobile sticky CTA: hidden while the hero CTA, closing or footer is visible ---------- */
  var sticky = document.getElementById('sticky-cta');
  var targets = [document.getElementById('hero-cta'), document.getElementById('closing'), document.querySelector('.site-footer')].filter(Boolean);
  if (sticky && 'IntersectionObserver' in window) {
    var visible = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.isIntersecting ? visible.add(e.target) : visible.delete(e.target); });
      sticky.classList.toggle('is-hidden', visible.size > 0);
    });
    targets.forEach(function (t) { io.observe(t); });
  }
})();
