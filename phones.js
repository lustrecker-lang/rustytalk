/* The three phones in the cards of index.html (#features): the app in use. The teacher is always Anna, in Russian.
   - The call: a tap on "Call Anna", the phone rings, Anna picks up and talks in turns with you (mouth.js draws the
     mouth), her words come up as she says them, a word she gave you comes up under her name, and you hang up.
     The captions are only hers, as in the app; while you talk, her mouth rests.
   - Rusty calls you: the phone buzzes softly, then rests (styles.css, "buzz").
   - Activity: the days with a call fill up, a tap on the level opens the ball that fills, a tap on a call opens it,
     and a tap on a red part of it shows what to say next time.
   Each is a little film: a list of [second, what happens], played over and over while the phone is on screen. With
   reduced motion, and without JavaScript, everything stands still: the call, and the Activity page. */
(function () {
  var box = document.querySelector('.bens');
  if (!box) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* MARK: Films */

  /* reset: everything as at the start. again: where the next round starts, in seconds */
  var film = function (scene) {
    var waiting = [];
    var stop = function () { waiting.forEach(clearTimeout); waiting = []; if (scene.stop) scene.stop(); };
    var later = function (s, what) { waiting.push(setTimeout(what, s * 1000)); };
    var play = function (from) {
      waiting = [];
      scene.steps.forEach(function (step) {
        if (step[0] >= from) later(step[0] - from, function () { step[1](later); });
      });
      later(scene.length - from, function () { play(scene.again || 0); });
    };
    return { go: function () { stop(); cut(scene.phone, scene.reset); play(0); }, stop: stop };
  };
  /* A change that's just there, without its movement */
  var cut = function (phone, change) {
    phone.classList.add('is-cut');
    change();
    void phone.offsetWidth;
    phone.classList.remove('is-cut');
  };
  /* The finger: a soft dot that comes down on something, presses it, and lifts */
  var finger = function (phone) {
    var dot = document.createElement('i');
    dot.className = 'tap';
    phone.appendChild(dot);
    return {
      tap: function (what, then) {
        return function (later) {
          var p = phone.getBoundingClientRect(), r = what.getBoundingClientRect();
          dot.style.left = (r.left + r.width / 2 - p.left) / p.width * 100 + '%';
          dot.style.top = (r.top + r.height / 2 - p.top) / p.height * 100 + '%';
          dot.classList.add('is-down');
          later(0.24, function () { what.classList.add('is-pressed'); });
          later(0.44, function () { what.classList.remove('is-pressed'); dot.classList.remove('is-down'); });
          later(0.5, then);
        };
      },
      lift: function () { dot.classList.remove('is-down'); phone.querySelectorAll('.is-pressed').forEach(function (e) { e.classList.remove('is-pressed'); }); }
    };
  };
  /* Which screen is on. Screens lie on each other in their order in the page: a later one comes over an earlier one. */
  var turnTo = function (phone, on) {
    var past = false;
    phone.querySelectorAll('.scr').forEach(function (s) {
      if (s === on) past = true;
      s.classList.toggle('is-on', s === on);
      s.classList.toggle('was-on', !past && s === phone.querySelector('.scr'));
    });
  };

  /* MARK: The call */

  var call = box.querySelector('.scr--call'), callPhone = call.parentNode;
  var home = callPhone.querySelector('.scr--home'), homeSay = home.querySelector('.hm__say');
  var word = call.querySelector('.cl__word'), clock = call.querySelector('.cl__time'), cap = call.querySelector('.cl__cap');
  var state = call.querySelector('.cl__state');
  /* what Anna says and when, in seconds from when she picks up; in between, you answer (about your weekend, then mushrooms, then a soup) */
  var LINES = [
    { from: 0.3, to: 3.7, say: 'Привет! Рада тебя слышать. Как прошли выходные?' },
    { from: 6.7, to: 9.4, say: 'Грибы! И что ты из них готовишь?' },
    { from: 11.9, to: 15.2, say: 'Грибной суп? Вкусно! Ты часто готовишь для друзей?' }
  ];
  var WORDS = [[0, 'none'], [6.8, ''], [13, 'next']];  /* nothing yet, then "грибы", then "вкусно" */
  var capAt = -2, capWords = [];
  /* Her captions: the line she's on, each word as it's said; the last one stays while you answer */
  var showCap = function (t) {
    var k = -1;
    LINES.forEach(function (l, i) { if (t >= l.from) k = i; });
    if (k !== capAt) {
      capAt = k;
      cap.classList.toggle('is-none', k < 0);
      if (k >= 0) {
        var inner = document.createElement('span'); /* one block, so the words wrap like text */
        cap.replaceChildren(inner);
        capWords = LINES[k].say.split(' ').map(function (w, i) {
          var span = document.createElement('span');
          span.textContent = (i ? ' ' : '') + w;
          span.className = 'is-ahead';
          inner.appendChild(span);
          return span;
        });
      }
    }
    if (k < 0) return;
    var l = LINES[k], share = (t - l.from) / (l.to - l.from);
    capWords.forEach(function (span, i) { span.classList.toggle('is-ahead', i / capWords.length > share - 0.04); });
  };
  var open = window.RustyMouth ? window.RustyMouth.draw(call.querySelector('.cl__mouth svg')) : function () {};
  var raf = 0, start = 0, last = -1, mouth = 0, wordAt = -1;

  /* How open the mouth wants to be: syllables, louder and softer, closing at the ends of a sentence */
  var talking = function (t) {
    for (var k = 0; k < LINES.length; k++) {
      var a = LINES[k].from, b = LINES[k].to;
      if (t >= a && t <= b) {
        var edge = Math.min(1, (t - a) / 0.15, (b - t) / 0.2);
        var syl = Math.abs(Math.sin((t - a) * Math.PI * 4.4));
        var loud = 0.6 + 0.4 * Math.sin((t - a) * 5.3 + k);
        return edge * (0.12 + 0.88 * syl * loud);
      }
    }
    return 0;
  };
  var showWord = function (t) {
    var k = 0;
    WORDS.forEach(function (w, i) { if (t >= w[0]) k = i; });
    if (k === wordAt) return;
    wordAt = k;
    word.classList.toggle('is-none', WORDS[k][1] === 'none');
    word.classList.toggle('is-next', WORDS[k][1] === 'next');
  };
  var tick = function (ms) {
    var t = Math.max(0, (ms - start) / 1000), s = Math.floor(t);
    mouth += (talking(t) - mouth) * 0.45;
    open(mouth);
    showWord(t);
    showCap(t);
    call.classList.toggle('is-you', t > LINES[0].to && !LINES.some(function (l) { return t > l.from - 0.2 && t < l.to; }));
    if (s !== last) { last = s; clock.textContent = '0:' + ('0' + s % 60).slice(-2); }
    raf = requestAnimationFrame(tick);
  };
  var callStop = function () { cancelAnimationFrame(raf); raf = 0; };
  var callQuiet = function () {
    callStop();
    mouth = 0; wordAt = capAt = last = -1; open(0);
    word.classList.add('is-none'); word.classList.remove('is-next');
    cap.classList.add('is-none'); call.classList.remove('is-you');
    clock.textContent = ''; state.textContent = 'Picking up…';
  };
  var callFinger = finger(callPhone);
  var callFilm = film({
    phone: callPhone, length: 25.4,
    reset: function () { callQuiet(); callFinger.lift(); home.classList.remove('is-calling'); homeSay.textContent = 'Call Anna'; turnTo(callPhone, home); },
    stop: callStop,
    steps: [
      [1.6, callFinger.tap(home.querySelector('.hm__call'), function () { home.classList.add('is-calling'); homeSay.textContent = 'Calling…'; })],
      [4.7, function () { callQuiet(); turnTo(callPhone, call); }],
      [6, function () { state.textContent = ''; start = performance.now(); raf = requestAnimationFrame(tick); }],
      [22.4, callFinger.tap(call.querySelector('.cl__end'), function () {
        callStop(); open(0);
        home.classList.remove('is-calling'); homeSay.textContent = 'Call Anna';
        turnTo(callPhone, home);
      })]
    ]
  });

  /* MARK: Activity */

  /* The level: a glass ball, green up to the share of the skills that are known, as in the app (DataCharts.swift). It
     rises like a liquid and rocks until it settles. s: { water, rock, push }; bare: without the levels beside it. */
  var LEVELS = [['A1', 0.3165], ['A2', 0.6456], ['B1', 0.8734], ['B2', 1]], SHARE = 0.38, TAU = Math.PI * 2;
  var ball = function (canvas, s, bare) {
    var W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
    if (!W) return;
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    var g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var R = Math.min(W * (bare ? 0.92 : 0.8), H * 0.92) / 2, cx = W / 2 + (bare ? 0 : W * 0.03), cy = H * 0.48;
    var shade = function (x, y, r, stops) {
      var f = g.createRadialGradient(x, y, 0, x, y, r);
      stops.forEach(function (c, i) { f.addColorStop(i / (stops.length - 1), c); });
      return f;
    };
    var round = function () { g.beginPath(); g.arc(cx, cy, R, 0, TAU); };
    g.save(); g.translate(cx, cy + R); g.scale(1, 0.1);
    g.fillStyle = shade(0, 0, R * 0.9, ['rgba(60,40,20,.2)', 'rgba(60,40,20,0)']); g.beginPath(); g.arc(0, 0, R * 0.9, 0, TAU); g.fill(); g.restore();
    g.fillStyle = shade(cx - R * 0.2, cy - R * 0.3, R * 1.36, ['#ffffff', '#faf7f1', '#ebe4d8']); round(); g.fill();
    var line = function (up, front) {
      var y = cy + R - 2 * R * up, half = Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)));
      g.strokeStyle = 'rgba(27,24,20,' + (front ? 0.2 : 0.08) + ')'; g.lineWidth = bare ? 0.5 : 0.8;
      g.beginPath(); g.ellipse(cx, y, half, half * 0.17, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
    };
    var lines = function (front) { LEVELS.slice(0, 3).forEach(function (l) { line(l[1], front); }); };
    lines(false);
    if (s.water > 0.004) {
      var y = cy + R - 2 * R * s.water, half = Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)));
      g.save(); round(); g.clip();
      g.translate(cx, y); g.rotate(s.rock);
      var deep = g.createLinearGradient(0, 0, 0, cy + R - y);
      deep.addColorStop(0, 'rgba(22,150,113,.9)'); deep.addColorStop(1, 'rgba(7,110,81,.96)');
      g.fillStyle = deep; g.beginPath(); g.ellipse(0, 0, half * 1.03, half * 0.17, 0, 0, Math.PI);
      g.lineTo(-R * 2, 0); g.lineTo(-R * 2, R * 2.4); g.lineTo(R * 2, R * 2.4); g.lineTo(R * 2, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(92,187,157,.97)'; g.beginPath(); g.ellipse(0, 0, half * 1.03, half * 0.17, 0, 0, TAU); g.fill();
      g.restore();
    }
    lines(true);
    g.fillStyle = shade(cx - R * 0.36, cy - R * 0.46, R * 0.5, ['rgba(255,255,255,.5)', 'rgba(255,255,255,0)']); round(); g.fill();
    if (bare) return;
    g.font = '600 ' + W * 0.034 + 'px ' + getComputedStyle(canvas).fontFamily;
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(27,24,20,.64)';
    LEVELS.forEach(function (l, i) {
      var at = cy + R - R * ((i ? LEVELS[i - 1][1] : 0) + l[1]);
      g.fillText(l[0], cx - Math.sqrt(Math.max(0, R * R - (at - cy) * (at - cy))) - W * 0.026, at);
    });
  };

  var act = box.querySelector('.scr--act'), actPhone = act.parentNode;
  var level = actPhone.querySelector('.scr--level'), one = actPhone.querySelector('.scr--one');
  var small = act.querySelector('canvas'), big = level.querySelector('canvas');
  var firstCall = act.querySelector('.ac__calls li'), red = one.querySelector('.on__wave .is-fix');
  act.querySelectorAll('.ac__days li:not(.is-gap)').forEach(function (li, i) { li.style.setProperty('--d', (0.4 + i * 0.07).toFixed(2) + 's'); });
  one.querySelectorAll('.on__wave i').forEach(function (i, k) { i.style.setProperty('--d', (0.3 + k * 0.014).toFixed(3) + 's'); });
  var tile = function () { ball(small, { water: SHARE, rock: 0 }, true); };

  var pouring = 0, poured = 0, liquid = {};
  var pourStop = function () { cancelAnimationFrame(pouring); pouring = 0; };
  var pour = function (ms) {
    var dt = Math.min(0.05, Math.max(0, (ms - poured) / 1000));
    poured = ms;
    liquid.water += (SHARE - liquid.water) * (1 - Math.exp(-dt * 2.4));
    liquid.push += (-50 * liquid.rock - 2.6 * liquid.push) * dt;
    liquid.rock = Math.max(-0.3, Math.min(0.3, liquid.rock + liquid.push * dt));
    ball(big, liquid);
    pouring = requestAnimationFrame(pour);
  };
  var actFinger = finger(actPhone);
  var toActivity = function () { turnTo(actPhone, act); };
  var actFilm = film({
    phone: actPhone, length: 23, again: 1.9, /* the days fill only once */
    reset: function () {
      actFinger.lift(); tile(); turnTo(actPhone, act);
      act.classList.remove('is-down'); level.classList.add('is-from'); one.classList.add('is-from'); one.classList.remove('is-said');
      act.classList.add('is-from'); void act.offsetWidth;
    },
    stop: pourStop,
    steps: [
      [0.05, function () { act.classList.remove('is-from'); }],
      [3.2, function () { act.classList.add('is-down'); }],
      [4.6, actFinger.tap(small.parentNode, function () {
        liquid = { water: 0, rock: 0, push: 1.5 };
        ball(big, liquid);
        turnTo(actPhone, level);
      })],
      [5.5, function () { level.classList.remove('is-from'); pourStop(); poured = performance.now(); pouring = requestAnimationFrame(pour); }],
      [10, actFinger.tap(level.querySelector('.ac__back'), toActivity)],
      [11.3, function () { pourStop(); level.classList.add('is-from'); }],
      [11.6, actFinger.tap(firstCall, function () { turnTo(actPhone, one); one.classList.remove('is-from'); })],
      [14.4, actFinger.tap(red, function () { one.classList.add('is-said'); })],
      [19, actFinger.tap(one.querySelector('.ac__back'), toActivity)],
      [20.4, function () { one.classList.remove('is-said'); one.classList.add('is-from'); }],
      [20.7, function () { act.classList.remove('is-down'); }]
    ]
  });

  /* MARK: Each phone moves while it can be seen */

  tile();
  window.addEventListener('resize', tile);
  if (reduce || !('IntersectionObserver' in window)) { open(0.4); return; }
  callQuiet();
  cut(callPhone, function () { turnTo(callPhone, home); });

  var watch = function (phone, go, stop) {
    var seen = false;
    new IntersectionObserver(function (entries) {
      var on = entries[entries.length - 1].isIntersecting;
      if (on === seen) return;
      seen = on;
      if (seen) go(); else stop();
    }, { threshold: 0.35 }).observe(phone);
  };
  var ring = box.querySelector('.ben__shot--ring');
  watch(callPhone, callFilm.go, callFilm.stop);
  watch(ring, function () { ring.classList.add('is-ringing'); }, function () { ring.classList.remove('is-ringing'); });
  watch(actPhone, actFilm.go, actFilm.stop);
})();
