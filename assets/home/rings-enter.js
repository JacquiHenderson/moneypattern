/* Homepage opening sequence. The scroll position drives everything. The blue banner is the phone's own screen,
   with the phone held so close that the screen fills the window. Scrolling draws the phone back: its edges come
   in from the sides, leaning a little as they do, the words blur away, the blue gives way to the app, and the
   phone lands at its resting size while the marina film plays behind, starting at her knees as the banner opens
   on to it. With reduced motion the page head never sets "enter-on", so nothing here runs and the two banners
   stay as stills. */
(function () {
  'use strict';
  var root = document.documentElement;
  var sec = document.querySelector('[data-enter]');
  if (!sec || !root.classList.contains('enter-on')) return;

  var pin = sec.querySelector('.enter-pin');
  var panel = sec.querySelector('.enter-panel');
  var words = sec.querySelector('.enter-words');
  var cue = sec.querySelector('.enter-scroll');
  var phone = sec.querySelector('.enter-phone');
  var screen = phone.querySelector('.phone-screen');
  /* an older copy of the stylesheet keeps the phone hidden and has no blue screen for it: leave its banner be */
  if (getComputedStyle(phone).opacity === '0') return;
  var app = sec.querySelector('.enter-app');
  var swing = sec.querySelector('.enter-swing');
  var header = document.querySelector('.site-header');
  var bar = header.querySelector('.bar');
  var mark = header.querySelector('.wordmark');
  var toggle = header.querySelector('.menu-toggle');
  var theme = document.querySelector('meta[name="theme-color"]');
  var themeLight = theme ? theme.content : '';

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seg(p, a, b) { return clamp((p - a) / (b - a)); }
  function inOut(u) { return u * u * (3 - 2 * u); }
  function mix(a, b, u) { return a + (b - a) * u; }

  var LEAN = 13;          // degrees the phone leans back while it is close
  var DONE = .85;         // how far through the scroll the phone lands
  var W = 0, H = 0, headH = 0, markX = 0, wordsW = 0, base = null, near = 1, depth = 1000;
  var queued = false, cur = null, last = 0, onScreen = true, started = false, appOn = false, swingOn = false, following = false, filmH = 0, drop = null, wasOver = null, wasNav = null;

  /* where the phone and its screen sit in the pinned banner, with the phone at its resting size */
  function measure() {
    headH = bar.offsetHeight;
    sec.style.setProperty('--ehead', headH + 'px');
    W = pin.clientWidth; H = pin.clientHeight;
    var held = phone.style.transform;
    phone.style.transform = 'none';
    var pr = pin.getBoundingClientRect(), fr = phone.getBoundingClientRect(), sr = screen.getBoundingClientRect();
    phone.style.transform = held;
    var cx = fr.left - pr.left + fr.width / 2, cy = fr.top - pr.top + fr.height / 2;
    var rad = parseFloat(getComputedStyle(screen).borderTopLeftRadius) || 0;
    /* the screen's reach from the phone's centre, kept inside its rounded corners */
    base = { cx: cx, cy: cy, w: sr.width,
             l: cx - (sr.left - pr.left) - .3 * rad, r: sr.right - pr.left - cx - .3 * rad,
             t: cy - (sr.top - pr.top) - .3 * rad, b: sr.bottom - pr.top - cy - .3 * rad,
             top: cy - (fr.top - pr.top) };
    depth = 1.5 * Math.max(W, H);
    near = cover();
    var m = mark.getBoundingClientRect();
    markX = m.left + m.width / 2;
    wordsW = words.offsetWidth;
    filmH = swing.offsetHeight;
    tilt();
  }

  /* how much larger than life the phone has to be for its screen, leaning back, to fill the window */
  function cover() {
    var sn = Math.sin(LEAN * Math.PI / 180), cs = Math.cos(LEAN * Math.PI / 180);
    var k = Math.max(base.cx / base.l, (W - base.cx) / base.r, base.cy / base.t, (H - base.cy) / base.b);
    for (var i = 0; i < 80; i++) {
      var t = base.t * k, b = base.b * k;
      var up = depth * cs - base.cy * sn;
      var far = up > 0 ? depth / (depth + base.cy * depth / up * sn) : 0;    // how much smaller the screen is drawn at the window's top edge
      var under = depth - b * sn;
      if (t * cs * depth / (depth + t * sn) >= base.cy && (under <= 0 || b * cs * depth / under >= H - base.cy) &&
          base.l * k * far >= base.cx && base.r * k * far >= W - base.cx) break;
      k *= 1.02;
    }
    return k * 1.02;
  }

  /* On wide screens the film stands taller than the banner and is held a little above its middle, which leaves
     its bottom edge out of view. The film opens as the camera lifts from her knees, so for its first moments it
     is held lower, keeping her legs in the picture, and it rises as the camera does. ("--drop" is only used by
     the wide layout.) */
  function tilt() {
    var d = Math.round(Math.min(0, H / 2 - .58 * filmH) * (1 - inOut(seg(swing.currentTime || 0, -1.1, .7))));
    if (d !== drop) { drop = d; swing.style.setProperty('--drop', d + 'px'); }
  }
  function step() { tilt(); if (swingOn && onScreen) requestAnimationFrame(step); else following = false; }
  function follow() { if (!following) { following = true; step(); } }

  function play(v) { var q = v.play(); if (q && q.catch) q.catch(function () {}); }

  function draw(now) {
    queued = false;
    if (!base) return;
    var r = sec.getBoundingClientRect();
    var p = clamp(-r.top / Math.max(1, sec.offsetHeight - H));

    /* the sequence glides after the scroll rather than stepping with it */
    if (cur === null || !now) cur = p;
    else cur += (p - cur) * (1 - Math.exp(-(last ? Math.min(64, now - last) : 16) / 130));
    if (Math.abs(p - cur) < .0004) { cur = p; last = 0; } else { last = now || performance.now(); queue(); }

    /* the phone drawing back: its size falls away quickly at first and slowly at the end */
    var z = 1 - Math.pow(1 - seg(cur, 0, DONE), 1.35);
    var k = Math.pow(near, 1 - z);
    var lean = LEAN * (1 - seg(z, 0, .9));
    var sn = Math.sin(lean * Math.PI / 180);
    var sky = 1 - inOut(seg(z, .62, .87));             // the blue giving way to the app

    /* The header sits clear over the sequence: dark type while the blue screen is behind it ("sky"), light once
       the screen's edge has passed its wordmark and the film shows ("film"). While the phone still stands
       behind the bar its links are put away, as there is nothing they can be read against. The header goes
       back to its own bar after the sequence (or when the menu is open). */
    var left = base.cx - base.l * k * depth / (depth + base.cy * sn), top = base.cy - base.t * k;
    var over = r.bottom > headH && toggle.getAttribute('aria-expanded') !== 'true' ? (top < headH * .5 && left < markX ? 'sky' : 'film') : '';
    var nav = over === 'film' && base.cy - base.top * k < headH ? 'off' : '';
    if (over !== wasOver) {
      wasOver = over;
      if (over) header.setAttribute('data-over', over); else header.removeAttribute('data-over');
      if (theme) theme.content = over === 'sky' ? '#BDD5E5' : over ? '#0D0C10' : themeLight;
    }
    if (nav !== wasNav) {
      wasNav = nav;
      if (nav) header.setAttribute('data-nav', nav); else header.removeAttribute('data-nav');
    }
    if (r.bottom < -50) return;

    phone.style.transform = z === 1 ? 'none' : 'perspective(' + depth + 'px) rotateX(' + lean.toFixed(3) + 'deg) scale(' + k.toFixed(4) + ')';
    phone.style.setProperty('--sky', sky.toFixed(3));

    /* the words stay where they are and blur away, gone before the screen is too narrow to hold them */
    var w = Math.min(1 - seg(z, .03, .55), seg(base.w * k, 1.02 * wordsW, Math.min(1.5 * wordsW, .97 * base.w * near)));
    words.style.opacity = w;
    words.style.filter = w < 1 ? 'blur(' + (10 * (1 - w)).toFixed(2) + 'px)' : '';
    sec.classList.toggle('is-in', w === 0);

    /* the app starts from its opening frame each time the screen arrives */
    if (z >= .72 && !appOn && onScreen) { appOn = true; play(app); }
    else if (z < .5 && appOn) { appOn = false; app.pause(); try { app.currentTime = 0; } catch (e) {} }

    /* and the film starts from its opening, at her knees, each time the banner opens on to it: once the screen's
       edge has drawn far enough in from the left to show her (on upright screens she is out of the picture, and
       it simply starts part of the way through) */
    if ((left > .15 * W || z >= .45) && !swingOn && onScreen) { swingOn = true; play(swing); follow(); }
    else if (z < .03 && swingOn) { swingOn = false; swing.pause(); try { swing.currentTime = 0; } catch (e) {} tilt(); }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  function relayout() { measure(); cur = null; queue(); }

  /* the films: fetched once the page itself has loaded (or on the first scroll), and only running on screen.
     Until the film runs, its still is its own opening frame rather than the later one the still banners use. */
  var first = swing.getAttribute('data-start');
  if (first) swing.poster = first;
  function start() {
    if (started) return;
    started = true;
    app.preload = 'auto';
    swing.preload = 'auto';
  }
  new IntersectionObserver(function (es) {
    onScreen = es[0].isIntersecting;
    if (onScreen) { if (swingOn) { play(swing); follow(); } if (appOn) play(app); }
    else { swing.pause(); app.pause(); }
  }).observe(sec);
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  window.addEventListener('scroll', function () { start(); queue(); }, { passive: true });

  /* the scroll cue plays the sequence through: an eased scroll down to where the phone has settled, which gives
     way the moment the reader scrolls for themselves */
  var run = 0;
  function halt() { if (run) { cancelAnimationFrame(run); run = 0; } }
  if (cue) cue.addEventListener('click', function () {
    halt();
    var from = window.pageYOffset, to = from + sec.getBoundingClientRect().top + (sec.offsetHeight - H) * .9, t0 = performance.now();
    (function step(now) {
      var u = clamp((now - t0) / 2600);
      window.scrollTo(0, mix(from, to, inOut(u)));
      run = u < 1 ? requestAnimationFrame(step) : 0;
    })(t0);
  });
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (e) { window.addEventListener(e, halt, { passive: true }); });

  window.addEventListener('resize', relayout);
  if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(pin);
  new MutationObserver(queue).observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });

  /* The blue sheet over the banner only stands in until this script has the phone in place; from here on the
     blue is the phone's own screen. */
  measure();
  draw();
  if (panel) panel.style.display = 'none';
})();
