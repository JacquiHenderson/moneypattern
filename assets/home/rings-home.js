/* The rings and the homepage's moving parts. Every page loads this for the closing band's ring. The menu and the
   sign-up pop-up come from flow.js, which every page shares. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  /* Tells fn whether el is on screen. A browser can report several crossings at once (Safari does after a quick
     scroll on a phone): the last one is how things stand now. */
  function onScreen(el, threshold, fn) {
    if (!('IntersectionObserver' in window)) { fn(true); return; }
    new IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }, { threshold: threshold }).observe(el);
  }

  /* ---------- Pattern rings ----------
     The brandmark (rings v3, version L, for light backgrounds): 150 straight spokes of one length, evenly
     spaced round the circle in a 1000 box, plum at reduced strength with a blue cluster and a rose cluster.
     Each of the seven patterns keeps that geometry and those colours and has its own arrangement of blue
     and rose. Spokes are numbered clockwise from the top, 2.4 degrees apart. */
  var N = 150, C = 500, R0 = 171, R1 = 396, SW = 2.34;
  var INK = { p: ['#461A30', '.34'], b: ['#5E8EBE', '1'], r: ['#B96069', '1'] };
  // The same mark for a plum ground (the brand's "plum tile" colours): data-rings-on="plum"
  var INK_PLUM = { p: ['#9D868D', '1'], b: ['#A5D1F0', '1'], r: ['#D6A19F', '1'] };

  // A part is [colour, first spoke, last spoke, mask] (the mask repeats along the run; 1 = coloured)
  // or [colour, [spokes]]. Runs may pass the top of the ring (below 0 or above 149).
  function arrange(parts) {
    var a = [], i;
    for (i = 0; i < N; i++) a.push('p');
    parts.forEach(function (p) {
      if (typeof p[1] !== 'number') { p[1].forEach(function (s) { a[((s % N) + N) % N] = p[0]; }); return; }
      var mask = p[3] || '1';
      for (var s = p[1], k = 0; s <= p[2]; s++, k++) if (mask.charAt(k % mask.length) === '1') a[((s % N) + N) % N] = p[0];
    });
    return a;
  }
  var MIX = {
    // Security Seeker: one unbroken wall of blue, a small closed block of rose
    p1: arrange([['b', 10, 40], ['r', 91, 99]]),
    // Confident Builder: the brandmark's own arrangement. Blue building up through the upper right, rose lower left
    p2: arrange([
      ['b', [8, 9, 10, 11, 12, 14, 15, 19, 21, 23, 24, 25, 26, 28, 31, 33, 34, 35, 37, 38, 40, 41, 56, 78, 106, 130, 134]],
      ['r', [6, 7, 70, 82, 83, 84, 85, 86, 87, 88, 89, 90, 92, 94, 95, 96, 97, 98, 99, 100, 101, 102, 115, 124, 125, 129]]
    ]),
    // Quiet Worrier: rose leads, in a long broken arc; blue is there, in quiet pairs
    p3: arrange([['r', 74, 114, '1101110110'], ['r', [58, 64, 69, 119, 124, 131]], ['b', [13, 14, 21, 22, 29, 30, 38]]]),
    // Avid Optimist: blue all the way round, in bursts; hardly any rose
    p4: arrange([
      ['b', 3, 13, '11101101111'], ['b', 22, 27, '110111'], ['b', 34, 44, '10111101101'], ['b', 55, 61, '1011011'],
      ['b', 72, 76, '11011'], ['b', 86, 93, '10110111'], ['b', 104, 108, '11101'], ['b', 117, 126, '1101111011'],
      ['b', 135, 141, '1011101'], ['b', [17, 49, 66, 81, 98, 112, 130, 146]], ['r', [69, 100, 101, 145]]
    ]),
    // Informed Analyst: measured. Blue in even threes, rose in even pairs
    p5: arrange([['b', 5, 67, '11100'], ['r', 84, 117, '110000']]),
    // Present Explorer: a burst at the top, now, thinning out to either side; rose scattered thin
    p6: arrange([['b', -9, 9], ['b', [11, 12, 14, 17, 21, 26, 32, 138, 139, 136, 133, 129, 124]], ['r', [56, 63, 69, 76, 82, 89, 95, 102]]]),
    // Pragmatic Realist: balanced. Two even blocks of blue and, straight across the ring, two of rose
    p7: arrange([['b', 9, 18], ['b', 25, 34], ['r', 84, 93], ['r', 100, 109]])
  };
  // The brandmark as it is drawn for a plum ground: the same blue, and a lighter rose cluster
  var P2_PLUM = arrange([
    ['b', [8, 9, 10, 11, 12, 14, 15, 19, 21, 23, 24, 25, 26, 28, 31, 33, 34, 35, 37, 38, 40, 41, 56, 78, 106, 130, 134]],
    ['r', [6, 7, 70, 82, 84, 85, 86, 88, 89, 94, 95, 96, 99, 100, 101, 102, 115, 124, 125, 129]]
  ]);

  var SIN = [], COS = [];
  for (var k = 0; k < N; k++) { SIN.push(Math.sin(k / N * Math.PI * 2)); COS.push(-Math.cos(k / N * Math.PI * 2)); }

  function Rings(svg) {
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('fill', 'none'); g.setAttribute('stroke-width', SW); g.setAttribute('stroke-linecap', 'butt');
    var key = svg.getAttribute('data-rings'), plum = svg.getAttribute('data-rings-on') === 'plum';
    this.inks = plum ? INK_PLUM : INK;
    this.lines = []; this.len = []; this.col = (plum && (key === 'p2' || !MIX[key]) ? P2_PLUM : MIX[key] || MIX.p2).slice();
    for (var i = 0; i < N; i++) {
      var l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', (C + SIN[i] * R0).toFixed(2)); l.setAttribute('y1', (C + COS[i] * R0).toFixed(2));
      g.appendChild(l);
      this.lines.push(l); this.len.push(1);
      this.ink(i, this.col[i]);
    }
    svg.appendChild(g);
    this.g = g;
    this.draw();
  }
  Rings.prototype.ink = function (i, c) {
    this.col[i] = c;
    this.lines[i].setAttribute('stroke', this.inks[c][0]);
    this.lines[i].setAttribute('stroke-opacity', this.inks[c][1]);
  };
  Rings.prototype.draw = function () {
    for (var i = 0; i < N; i++) {
      var r = R0 + (R1 - R0) * this.len[i];
      this.lines[i].setAttribute('x2', (C + SIN[i] * r).toFixed(2));
      this.lines[i].setAttribute('y2', (C + COS[i] * r).toFixed(2));
    }
  };
  // Runs fn(u, i) for every spoke, u going 0 to 1; the change travels clockwise round the ring from the top
  Rings.prototype.sweep = function (ms, fn) {
    var self = this, t0 = performance.now();
    cancelAnimationFrame(this.raf);
    (function step(now) {
      var t = ms ? clamp((now - t0) / ms) : 1;
      for (var i = 0; i < N; i++) fn(clamp((t - (i / N) * .55) / .45), i);
      self.draw();
      if (t < 1) self.raf = requestAnimationFrame(step);
    })(t0);
  };
  // Hidden, ready to be drawn in
  Rings.prototype.clear = function () { for (var i = 0; i < N; i++) this.len[i] = 0; this.draw(); };
  // Draws the ring in, spoke after spoke
  Rings.prototype.intro = function (ms) {
    var self = this;
    this.sweep(reduce ? 0 : ms || 1300, function (u, i) { self.len[i] = ease(u); });
  };
  // Changes to another pattern: a spoke that changes colour draws back into the ring and comes out again in
  // its new colour; the others dip a little as the change passes.
  Rings.prototype.show = function (key, ms) {
    var self = this, to = MIX[key];
    if (!to) return;
    var from = this.len.slice();
    this.sweep(reduce ? 0 : ms || 1100, function (u, i) {
      if (self.col[i] !== to[i]) {
        if (u < .5) { self.len[i] = from[i] * (1 - ease(u * 2)); return; }
        self.ink(i, to[i]);
        from[i] = 0;
      }
      if (from[i] < 1) self.len[i] = from[i] + (1 - from[i]) * ease(from[i] ? u : u * 2 - 1);
      else self.len[i] = 1 - .2 * Math.sin(Math.PI * u);
    });
  };

  /* The closing band's ring goes round: the whole mark turns clockwise about its centre, slowly and at one even
     speed, every spoke keeping its length and its colour, so it stays the brandmark's circle the whole way. */
  var TURN = 48000;                   // milliseconds for one turn
  Rings.prototype.turn = function () {
    var self = this, deg = 0, gain = 0, prev = 0;
    function frame(now) {
      var dt = Math.min(now - prev, 50); prev = now;
      gain = Math.min(1, gain + dt / 2400);                 // it gets under way gently from the still mark
      deg = (deg + ease(gain) * dt / TURN * 360) % 360;
      self.g.setAttribute('transform', 'rotate(' + deg.toFixed(3) + ' ' + C + ' ' + C + ')');
      self.raf = requestAnimationFrame(frame);
    }
    // returns a switch: on while the ring is on screen, off (held where it is) while it is not
    return function (on) {
      cancelAnimationFrame(self.raf);
      if (!on) return;
      prev = performance.now();
      self.raf = requestAnimationFrame(frame);
    };
  };

  var rings = new Map();
  document.querySelectorAll('svg[data-rings]').forEach(function (svg) { rings.set(svg, new Rings(svg)); });

  /* ---------- Seven patterns: runs through the seven by itself while on screen ----------
     Pointing at a row holds on that pattern; a tap or click picks it and the run carries on from there. */
  document.querySelectorAll('[data-patterns]').forEach(function (root) {
    var rows = [].slice.call(root.querySelectorAll('[data-pattern]'));
    var svg = root.querySelector('svg[data-rings]'), ring = rings.get(svg), name = root.querySelector('[data-pattern-name]');
    var DWELL = 3200, at = -1, timer = null, seen = false, drawn = false, swap = null;
    root.style.setProperty('--dwell', DWELL + 'ms');
    function pick(i, quiet) {
      if (i === at) return;
      at = i;
      rows.forEach(function (r, j) { r.setAttribute('aria-current', j === i ? 'true' : 'false'); });
      var label = rows[i].querySelector('b').textContent;
      svg.setAttribute('aria-label', 'Pattern rings for the ' + label + ' mix');
      if (quiet) return;
      ring.show(rows[i].getAttribute('data-pattern'));
      clearTimeout(swap);
      if (reduce) { name.textContent = label; return; }
      name.classList.add('is-out');
      swap = setTimeout(function () { name.textContent = label; name.classList.remove('is-out'); }, 260);
    }
    function stop() { clearInterval(timer); timer = null; root.classList.remove('is-running'); }
    function start() {
      stop();
      if (reduce || !seen) return;
      void root.offsetWidth;                      // so the active row's progress line starts again
      root.classList.add('is-running');
      timer = setInterval(function () { pick((at + 1) % rows.length); }, DWELL);
    }
    rows.forEach(function (r, i) {
      r.addEventListener('mouseenter', function () { stop(); pick(i); });
      r.addEventListener('mouseleave', start);
      r.addEventListener('focus', function () { stop(); pick(i); });
      r.addEventListener('blur', start);
      r.addEventListener('click', function () { pick(i); start(); });
    });
    rows.some(function (r, i) { if (r.getAttribute('aria-current') === 'true') { pick(i, true); return true; } });
    if (at < 0) pick(0, true);
    if (!reduce && 'IntersectionObserver' in window) ring.clear();
    onScreen(svg, .3, function (on) {
      seen = on;
      if (on && !drawn) { drawn = true; ring.intro(); }
      if (on) start(); else stop();
    });
  });

  /* ---------- Closing band: the large ring draws itself in, then goes round, slowly and evenly ---------- */
  document.querySelectorAll('svg[data-rings-cycle]').forEach(function (svg) {
    var ring = rings.get(svg), wait = null, drawn = false, run;
    if (reduce || !('IntersectionObserver' in window)) return;      // stays as the still brandmark
    ring.clear();
    run = ring.turn();
    onScreen(svg, .15, function (on) {
      clearTimeout(wait);
      if (!on) { if (drawn) run(false); return; }
      if (drawn) { run(true); return; }
      ring.intro(1800);                                             // the first time: drawn in, then set turning
      wait = setTimeout(function () { drawn = true; run(true); }, 1900);
    });
  });

  /* ---------- A week with Rai: the list and Rai's notification move through the three moments while the phone is
     on screen (and so does the drawn chat, in a page a browser kept from when the phone held one) ---------- */
  document.querySelectorAll('[data-week]').forEach(function (root) {
    var sets = root.querySelectorAll('.chat-set'), rows = root.querySelectorAll('[data-moment]'), notes = root.querySelectorAll('.notes p');
    var at = 0, timer = null, count = Math.max(sets.length, rows.length, notes.length);
    function show(i) {
      at = i;
      [sets, rows, notes].forEach(function (list) {
        list.forEach(function (el, j) { el.classList.toggle('is-on', j === i); });
      });
    }
    function run(on) {
      clearInterval(timer); timer = null;
      if (on && !reduce && count) timer = setInterval(function () { show((at + 1) % count); }, 4800);
    }
    show(0);
    onScreen(root.querySelector('.phone'), .4, run);
  });

  /* ---------- Member reviews: arrows and dots appear once there is more than one review ---------- */
  document.querySelectorAll('[data-reviews]').forEach(function (root) {
    var items = [].slice.call(root.querySelectorAll('.review')), nav = root.querySelector('.review-nav');
    if (items.length < 2 || !nav) return;
    var dots = nav.querySelector('.review-dots'), at = 0;
    function show(i) {
      at = (i + items.length) % items.length;
      items.forEach(function (it, j) { it.classList.toggle('is-on', j === at); it.setAttribute('aria-hidden', j === at ? 'false' : 'true'); });
      [].forEach.call(dots.children, function (d, j) { d.setAttribute('aria-current', j === at ? 'true' : 'false'); });
    }
    items.forEach(function (it, i) {
      var d = document.createElement('button');
      d.type = 'button'; d.setAttribute('aria-label', 'Review ' + (i + 1) + ' of ' + items.length);
      d.addEventListener('click', function () { show(i); });
      dots.appendChild(d);
    });
    nav.querySelector('[data-prev]').addEventListener('click', function () { show(at - 1); });
    nav.querySelector('[data-next]').addEventListener('click', function () { show(at + 1); });
    nav.hidden = false;
    show(0);
  });
})();
