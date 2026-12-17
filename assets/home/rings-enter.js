/* Homepage opening sequence. The scroll position drives everything: the blue banner closes down to the phone's
   screen, the phone's frame arrives round it, the blue gives way to the app, and the phone settles while the
   swing film plays behind. With reduced motion the page head never sets "enter-on", so nothing here runs and
   the two banners stay as stills. */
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
  var app = sec.querySelector('.enter-app');
  var swing = sec.querySelector('.enter-swing');
  var header = document.querySelector('.site-header');
  var bar = header.querySelector('.bar');
  var toggle = header.querySelector('.menu-toggle');
  var theme = document.querySelector('meta[name="theme-color"]');
  var themeLight = theme ? theme.content : '';

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seg(p, a, b) { return clamp((p - a) / (b - a)); }
  function inOut(u) { return u * u * (3 - 2 * u); }
  function out(u) { return 1 - (1 - u) * (1 - u); }
  function mix(a, b, u) { return a + (b - a) * u; }

  var W = 0, H = 0, headH = 0, rad = 0, base = null, queued = false, onScreen = true, started = false, appOn = false, wasOver = null;

  /* where the phone's screen sits in the pinned banner, with the phone at its resting size */
  function measure() {
    headH = bar.offsetHeight;
    sec.style.setProperty('--ehead', headH + 'px');
    W = pin.clientWidth; H = pin.clientHeight;
    var held = phone.style.transform;
    phone.style.transform = 'none';
    var pr = pin.getBoundingClientRect(), fr = phone.getBoundingClientRect(), sr = screen.getBoundingClientRect();
    phone.style.transform = held;
    base = { x: sr.left - pr.left, y: sr.top - pr.top, w: sr.width, h: sr.height,
             cx: fr.left - pr.left + fr.width / 2, cy: fr.top - pr.top + fr.height / 2 };
    rad = parseFloat(getComputedStyle(screen).borderTopLeftRadius) || 0;
  }

  function play(v) { var q = v.play(); if (q && q.catch) q.catch(function () {}); }

  function draw() {
    queued = false;
    if (!base) return;
    var r = sec.getBoundingClientRect();
    var p = clamp(-r.top / Math.max(1, sec.offsetHeight - H));

    var s = inOut(seg(p, 0, .5));                      // the banner closing down to the screen
    var k = 1.12 - .12 * out(seg(p, .5, .9));          // the phone settling back
    var x = base.cx + (base.x - base.cx) * k, y = base.cy + (base.y - base.cy) * k;
    var gone = seg(p, .52, .66);                       // the blue giving way to the app

    /* the header sits clear over the sequence: dark type while the blue banner is behind it ("sky"), light once
       the banner's top edge has passed and the film shows ("film"); it goes back to its own bar afterwards
       (or when the menu is open) */
    var over = r.bottom > headH && toggle.getAttribute('aria-expanded') !== 'true' ? (mix(0, y, s) < headH * .5 ? 'sky' : 'film') : '';
    if (over !== wasOver) {
      wasOver = over;
      if (over) header.setAttribute('data-over', over); else header.removeAttribute('data-over');
      if (theme) theme.content = over === 'sky' ? '#BDD5E5' : over ? '#0D0C10' : themeLight;
    }
    if (r.bottom < -50) return;

    panel.style.left = mix(0, x, s) + 'px';
    panel.style.top = mix(0, y, s) + 'px';
    panel.style.width = mix(W, base.w * k, s) + 'px';
    panel.style.height = mix(H, base.h * k, s) + 'px';
    panel.style.borderRadius = mix(0, rad * k, s) + 'px';
    panel.style.opacity = 1 - gone;
    panel.style.visibility = gone === 1 ? 'hidden' : '';

    phone.style.transform = 'scale(' + k + ')';
    phone.style.opacity = seg(p, .36, .5);

    var w = seg(p, 0, .13);
    words.style.opacity = 1 - w;
    words.style.transform = 'translateY(' + (-48 * w) + 'px)';
    sec.classList.toggle('is-in', w === 1);

    /* the app starts from its opening frame each time the screen arrives */
    if (p >= .5 && !appOn && onScreen) { appOn = true; play(app); }
    else if (p < .4 && appOn) { appOn = false; app.pause(); try { app.currentTime = 0; } catch (e) {} }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  function relayout() { measure(); queue(); }

  /* the films: fetched once the page itself has loaded (or on the first scroll), and only running on screen */
  function start() {
    if (started) return;
    started = true;
    app.preload = 'auto';
    if (onScreen) play(swing);
  }
  new IntersectionObserver(function (es) {
    onScreen = es[0].isIntersecting;
    if (!started) return;
    if (onScreen) { play(swing); if (appOn) play(app); }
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

  measure();
  draw();
})();
