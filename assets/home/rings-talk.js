/* Homepage only, "Meet Rai": Rai says three things, one after another. Each message comes up in its speech
   bubble, and under it Rai's mark keeps time with the words: while Rai talks the spokes draw in and reach out
   again word by word, pausing at commas and full stops, and when the sentence is done the mark stands whole
   and still before the bubble goes. It only runs while the block is on screen. Without this script, and under
   reduced motion, the page's own markup stands: the three bubbles one under another, the mark still. */
(function () {
  var root = document.querySelector('[data-rai-talk]');
  if (!root || !window.requestAnimationFrame || !document.createElementNS) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var lines = [].slice.call(root.querySelectorAll('.rai-line'));
  if (!lines.length) return;

  /* The brandmark (rings v3, version M, in its colours for plum): 60 straight spokes of one length in a 1000
     box, numbered clockwise from the top. At rest it is drawn exactly as the brand file draws it, without the
     file's plum tile, since it stands on the plum of the section. */
  var NS = 'http://www.w3.org/2000/svg';
  var N = 60, C = 500, R0 = 177.31, R1 = 390.08, SW = 14.18;
  var INK = { p: ['#BCACAE', null], b: ['#A5D1F0', null], r: ['#D6A19F', null] };
  var MIX = 'pppbbbbpbbbbpbbbbppppppppppppppbprrrpprprrpppppppprppppppppp';
  var SIN = [], COS = [], k;
  for (k = 0; k < N; k++) { SIN.push(Math.sin(k / N * Math.PI * 2)); COS.push(-Math.cos(k / N * Math.PI * 2)); }

  function mark() {
    var svg = document.createElementNS(NS, 'svg'), g = document.createElementNS(NS, 'g'), spokes = [];
    svg.setAttribute('viewBox', '0 0 1000 1000');
    g.setAttribute('fill', 'none'); g.setAttribute('stroke-width', SW); g.setAttribute('stroke-linecap', 'butt');
    for (var i = 0; i < N; i++) {
      var l = document.createElementNS(NS, 'line'), ink = INK[MIX.charAt(i)];
      l.setAttribute('x1', (C + SIN[i] * R0).toFixed(2)); l.setAttribute('y1', (C + COS[i] * R0).toFixed(2));
      l.setAttribute('stroke', ink[0]);
      if (ink[1]) l.setAttribute('stroke-opacity', ink[1]);
      g.appendChild(l); spokes.push(l);
    }
    svg.appendChild(g);
    return { svg: svg, spokes: spokes };
  }
  // len(i) is how much of its length spoke i shows: 1 is the whole spoke
  function draw(spokes, len) {
    for (var i = 0; i < N; i++) {
      var r = R0 + (R1 - R0) * len(i);
      spokes[i].setAttribute('x2', (C + SIN[i] * r).toFixed(2));
      spokes[i].setAttribute('y2', (C + COS[i] * r).toFixed(2));
    }
  }
  function whole() { return 1; }

  /* The tempo of a sentence: a beat for each word, longer for a longer word, with a short rest after a comma
     and a longer one after a full stop. Each beat is [start, length, strength], in milliseconds. */
  function tempo(text) {
    var beats = [], t = 0;
    text.replace(/^\s+|\s+$/g, '').split(/\s+/).forEach(function (w, n) {
      var letters = Math.min(w.replace(/[^A-Za-z0-9]/g, '').length || 1, 9);
      var d = 80 + letters * 30;
      beats.push([t, d, .64 + .36 * ((letters * 7 + n * 3) % 5) / 4]);
      t += d + 25;
      if (/[.?!]$/.test(w)) t += 300; else if (/[,;:]$/.test(w)) t += 150;
    });
    var last = beats[beats.length - 1];
    return { beats: beats, ms: last[0] + last[1] };
  }
  function loudness(beats, t) {
    var v = 0;
    for (var i = 0; i < beats.length; i++) {
      var u = (t - beats[i][0]) / beats[i][1];
      if (u > 0 && u < 1) v = Math.max(v, beats[i][2] * Math.pow(Math.sin(Math.PI * u), .7));
    }
    return v;
  }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function ease(t) { return t * t * (3 - 2 * t); }

  // Each message gets a mark of its own, so the mark sits under its own bubble
  var still = root.querySelector('.rai-voice');
  var turns = lines.map(function (p) {
    var turn = document.createElement('div'), disc = document.createElement('span'), m = mark();
    turn.className = 'rai-turn';
    disc.className = 'rai-voice is-bare'; disc.setAttribute('aria-hidden', 'true');
    root.insertBefore(turn, p);
    turn.appendChild(p); disc.appendChild(m.svg); turn.appendChild(disc);
    draw(m.spokes, whole);
    return { el: turn, spokes: m.spokes, say: tempo(p.textContent) };
  });
  if (still) root.removeChild(still);
  root.classList.add('is-live');
  turns[0].el.classList.add('is-on');

  /* One message, in milliseconds: the bubble comes up with the mark whole; Rai starts talking at START; after the
     last word the mark stands whole for REST; the bubble goes (OUT) and there is a short GAP before the next. */
  var START = 650, SETTLE = 420, REST = 900, OUT = 450, GAP = 420, LOW = .36;
  var at = 0, el = 0, level = 0, gone = false, raf = 0, prev = 0;

  function begin(i) {
    at = i; el = 0; level = 0; gone = false;
    turns.forEach(function (t, n) { t.el.classList.toggle('is-on', n === i); });
    draw(turns[i].spokes, whole);
  }
  function frame(now) {
    var dt = Math.min(now - prev, 50); prev = now; el += dt;
    var turn = turns[at], say = turn.say, t = el - START, end = say.ms;
    if (el > START + end + SETTLE + REST + OUT + GAP) { begin((at + 1) % turns.length); raf = requestAnimationFrame(frame); return; }
    if (!gone && el > START + end + SETTLE + REST) { gone = true; turn.el.classList.remove('is-on'); }
    // how far the mark has turned from standing whole to talking, and back again after the last word
    var talk = ease(clamp((t + 300) / 300)) * (1 - ease(clamp((t - end) / SETTLE)));
    level += (loudness(say.beats, t) - level) * (1 - Math.exp(-dt / 55));
    var s = el / 1000, lv = level;
    draw(turn.spokes, talk <= 0 ? whole : function (i) {
      var a = i / N * Math.PI * 2;
      var wave = .5 + .5 * (.5 * Math.sin(a * 3 + s * 5.1) + .3 * Math.sin(a * 7 - s * 8.3) + .2 * Math.sin(a * 13 + s * 12.7));
      var said = LOW + (1 - LOW) * lv * (.3 + .7 * wave);
      return 1 + (said - 1) * talk;
    });
    raf = requestAnimationFrame(frame);
  }
  function run(on) {
    cancelAnimationFrame(raf); raf = 0;
    if (!on) return;
    begin(at);                       // back on screen: the message it was on starts again
    prev = performance.now();
    raf = requestAnimationFrame(frame);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { run(es[es.length - 1].isIntersecting); }, { threshold: .35 }).observe(root);
  } else run(true);
})();
