/* How Rusty works (how.html): everything that moves but the big pictures, which are in how-charts.js. how-data.json
   is an example learner (German, a call every weekday for six months). Things stand still for people who asked for less motion. */
(function () {
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg', TAU = Math.PI * 2;
  var $ = function (q, box) { return (box || document).querySelector(q); };
  var mid = function (a, x, b) { return Math.min(b, Math.max(a, x)); };
  var el = function (name, attrs, text) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text) e.textContent = text;
    return e;
  };
  /* Runs once, the first time it's seen */
  var once = function (box, share, run) {
    if (!('IntersectionObserver' in window)) { run(); return; }
    var io = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { io.disconnect(); run(); } }, { threshold: share });
    io.observe(box);
  };

  /* MARK: The marked sentence */
  var marked = $('.marked');
  if (marked) once(marked, 0.5, function () { marked.classList.add('is-visible'); });

  /* MARK: A skill comes back, a little later each time. The days are examples. */
  (function () {
    var box = $('.hops__plot');
    if (!box) return;
    var fig = $('.hops__fig'), word = $('.hops__now strong'), line = $('.hops__now span');
    var svg = el('svg', {}); box.appendChild(svg);
    var LATER = [1, 3, 7, 16, 35, 75], MOST = 9, calls, good, rest, span = 12, want = 12, grow = 1, raf = 0, last = 0, timer = 0;
    var clear = function () { calls = []; good = 0; rest = 0; };

    var say = function (days) {
      if (days <= 1) return 'next day';
      if (days < 14) return days + ' days';
      if (days < 60) { var w = Math.round(days / 7); return w + ' weeks'; }
      return Math.round(days / 30) + ' months';
    };
    var answer = function (how) {
      var was = good >= 2, text;
      if (how === 'wrong') {
        good = was ? 1 : 0; rest = Math.max(0, rest - 1);
        text = was ? 'A slip happens. It comes back in the next call.' : 'No harm done. It comes back in the next call.';
      } else if (how === 'help') text = was ? 'Still yours, but Rusty checks again soon.' : 'Nearly. Help doesn’t count yet, so it comes back soon.';
      else {
        good += 1; rest = Math.min(LATER.length, rest + 1);
        text = good === 1 ? 'Right once. One more day to go.' : good === 2 ? 'Right on two different days, without help.' : 'Still there. Rusty waits longer before the next check.';
      }
      calls.push({ how: how, days: how === 'right' ? LATER[rest - 1] : 1 });
      if (calls.length > MOST) calls.shift();
      word.textContent = good >= 2 ? 'It’s yours' : 'Getting there';
      fig.classList.toggle('is-known', good >= 2);
      line.textContent = text;
      want = Math.max(12, calls.reduce(function (n, c) { return n + c.days; }, 0) * 1.06);
      grow = still ? 1 : 0;
      if (still) { span = want; draw(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    var tick = function (now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      span += (want - span) * (1 - Math.exp(-dt * 6));
      grow = Math.min(1, grow + dt / 0.7);
      draw();
      raf = grow < 1 || Math.abs(want - span) > 0.02 ? requestAnimationFrame(tick) : 0;
    };
    var draw = function () {
      var W = box.clientWidth, H = box.clientHeight, pad = 16, base = H - 34;
      if (!W) return;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      var px = (W - pad * 2) / span, x = pad, out = document.createDocumentFragment(), free = -99;
      out.appendChild(el('line', { x1: 0, x2: W, y1: base, y2: base, 'class': 'base' }));
      calls.forEach(function (c, i) {
        var end = x + c.days * px, lastOne = i === calls.length - 1, t = lastOne ? 1 - Math.pow(1 - grow, 3) : 1;
        var high = Math.min(base - 34, 16 + Math.sqrt(c.days) * 15 + c.days * px * 0.16);
        var m = (x + end) / 2;
        out.appendChild(el('path', { d: 'M' + x + ' ' + base + 'C' + (x + (m - x) * 0.45) + ' ' + (base - high * 1.33) + ' ' + (end - (end - m) * 0.45) + ' ' + (base - high * 1.33) + ' ' + end + ' ' + base, 'class': 'hop' + (lastOne ? ' is-last' : ''), pathLength: 1, 'stroke-dasharray': t + ' 2' }));
        var name = say(c.days), half = name.length * 3.9;
        if (t > 0.6 && (lastOne || end - x > half * 2) && m - half > free) {
          out.appendChild(el('text', { x: mid(half, m, W - half), y: base - high - 11, 'class': 'days', opacity: (t - 0.6) / 0.4 }, name));
          free = m + half;
        }
        out.appendChild(el('circle', { cx: x, cy: base, r: 8, 'class': 'c-' + c.how }));
        if (lastOne && t > 0.85) out.appendChild(el('circle', { cx: end, cy: base, r: 6.5, 'class': 'next' }));
        x = end;
      });
      if (!calls.length) out.appendChild(el('circle', { cx: pad, cy: base, r: 6.5, 'class': 'next' }));
      svg.replaceChildren(out);
    };
    clear();
    word.textContent = 'New'; line.textContent = 'It hasn’t come up in a call yet.';
    draw();
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('[data-go]');
      if (!b) return;
      clearTimeout(timer); timer = -1;
      answer(b.getAttribute('data-go'));
    });
    window.addEventListener('resize', draw);
    /* It shows how by itself first: a good start, then it's the visitor's turn */
    once(fig, 0.6, function () {
      var play = ['help', 'right', 'right', 'right', 'right'];
      var go = function () { if (timer === -1 || !play.length) return; answer(play.shift()); timer = setTimeout(go, still ? 0 : 1900); };
      timer = setTimeout(go, still ? 0 : 700);
    });
  })();

  /* MARK: The stamps */
  (function () {
    var all = $('.stamps__all'), one = $('.stamps__one');
    if (!all) return;
    all.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      all.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      $('img', one).src = $('img', b).getAttribute('src');
      var h = $('h3', one), small = document.createElement('small');
      small.textContent = b.getAttribute('data-code');
      h.textContent = 'The ' + b.textContent; h.appendChild(small);
      $('p', one).textContent = b.getAttribute('data-can');
      if (!still && one.animate) one.firstElementChild.animate([{ transform: 'scale(0.82) rotate(-5deg)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    });
  })();

  /* MARK: A switch: the thumb slides to what's picked */
  document.querySelectorAll('.pick').forEach(function (p) {
    var put = function () { p.style.setProperty('--at', [].indexOf.call(p.querySelectorAll('input'), $('input:checked', p))); };
    p.addEventListener('change', put); put();
  });

  /* MARK: The windows: "What if I get stuck?", and a picture up close (how-charts.js) */
  window.howWindow = function (box, shut) {
    var root = document.documentElement, timer = 0, outside = false;
    var close = function () {
      box.classList.remove('is-open'); root.classList.remove('menu-open');
      clearTimeout(timer); timer = setTimeout(function () { box.close(); if (shut) shut(); }, still ? 0 : 320);
    };
    $('.wl__close', box).addEventListener('click', close);
    box.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    box.addEventListener('pointerdown', function (e) { outside = e.target === box; });
    box.addEventListener('click', function (e) { if (outside && e.target === box) close(); });
    return function () {
      clearTimeout(timer);
      if (!box.open) box.showModal();
      root.classList.add('menu-open'); /* the page behind stays still */
      var h = $('[tabindex="-1"]', box); if (h) h.focus({ preventScroll: true });
      requestAnimationFrame(function () { box.classList.add('is-open'); });
    };
  };
  (function () {
    var box = document.getElementById('stuck');
    if (!box || !box.showModal) return;
    var open = window.howWindow(box);
    document.querySelectorAll('[data-open="stuck"]').forEach(function (b) { b.addEventListener('click', function () { box.scrollTop = 0; open(); }); });
  })();

  /* MARK: A call from start to end: it plays by itself, part by part, until someone takes over */
  (function () {
    var card = $('.ride__card');
    if (!card) return;
    var parts = [].slice.call(card.querySelectorAll('.ride__parts > li')), bar = $('.ride__bar', card), box = $('.ride__steps', bar);
    var clock = $('.ride__clock', bar), play = $('.ride__play', bar), at = 0, run = 0, on = false, last = 0, raf = 0, seen = false, touched = false;
    var LONG = 5.6; /* seconds a part stays, long enough to read it */
    var time = function (s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); };
    var num = function (i, k) { return Number(parts[i].getAttribute(k)); };
    var steps = parts.map(function (li, i) {
      var b = document.createElement('button'), line = document.createElement('i'), name = document.createElement('span');
      b.type = 'button'; name.textContent = $('h3', li).textContent; b.appendChild(line); b.appendChild(name);
      b.addEventListener('click', function () { touched = true; stop(); go(i, 1); });
      box.appendChild(b);
      return b;
    });
    var paint = function () {
      steps.forEach(function (b, i) { b.style.setProperty('--run', i < at ? 1 : i === at ? run.toFixed(3) : 0); });
      clock.textContent = time(num(at, 'data-from') + (num(at, 'data-to') - num(at, 'data-from')) * run);
    };
    var go = function (i, r) {
      at = i; run = r;
      parts.forEach(function (li, k) { li.classList.toggle('is-on', k === i); });
      steps.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      paint();
    };
    var tick = function (now) {
      var dt = Math.min(0.1, (now - last) / 1000); last = now; raf = 0;
      if (!on || !seen) return;
      run += dt / LONG;
      if (run >= 1) { if (at === parts.length - 1) { run = 1; paint(); stop(); return; } go(at + 1, 0); }
      paint(); raf = requestAnimationFrame(tick);
    };
    var wake = function () { if (!raf && on && seen) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    var stop = function () { on = false; bar.classList.remove('is-playing'); play.setAttribute('aria-label', 'Play the call'); };
    var start = function () { if (at === parts.length - 1 && run >= 1) go(0, 0); else if (run >= 1) go(at + 1, 0); on = true; bar.classList.add('is-playing'); play.setAttribute('aria-label', 'Pause the call'); wake(); };
    play.addEventListener('click', function () { touched = true; if (on) stop(); else start(); });
    bar.hidden = false; card.classList.add('is-live');
    go(0, still ? 1 : 0);
    new IntersectionObserver(function (es) {
      seen = es[es.length - 1].intersectionRatio > 0.45;
      if (seen && !on && !touched && !still) { touched = true; start(); } else wake();
    }, { threshold: [0, 0.45, 0.6] }).observe(card);
  })();

  /* MARK: Between two calls: the switch and the swipe say the same thing */
  (function () {
    var track = $('.between__track'), pick = $('.between .pick');
    if (!track) return;
    var cards = track.children, inputs = pick.querySelectorAll('input'), busy = 0;
    var off = function (i) { return cards[i].offsetLeft - cards[0].offsetLeft; };
    var show = function (i) { track.scrollTo({ left: Math.min(off(i), track.scrollWidth - track.clientWidth), behavior: still ? 'auto' : 'smooth' }); };
    pick.addEventListener('change', function () { clearTimeout(busy); busy = setTimeout(function () { busy = 0; }, 900); show($('input:checked', pick).value === '1' ? 1 : 0); });
    track.addEventListener('scroll', function () {
      if (busy) return;
      var i = track.scrollLeft > off(1) / 2 ? 1 : 0;
      if (!inputs[i].checked) { inputs[i].checked = true; pick.style.setProperty('--at', i); }
    }, { passive: true });
    /* The card that peeks in can be tapped too */
    [].forEach.call(cards, function (c, i) { c.addEventListener('click', function () { if (!inputs[i].checked) { inputs[i].checked = true; inputs[i].dispatchEvent(new Event('change', { bubbles: true })); } }); });
  })();

  /* MARK: The web of a life: twelve topics round the middle, the levels as its rings. Further out is more to say. */
  (function () {
    var box = $('.life__web'), list = $('.life__all'), hold = $('.life__card'), pick = $('.life .pick');
    if (!box) return;
    var RING = ['A1', 'A2', 'B1', 'B2'], topics = [].map.call(list.children, function (li) {
      return { name: li.getAttribute('data-topic'), knows: $('p', li).textContent, says: [].map.call(li.querySelectorAll('ol li'), function (x) { return x.textContent; }) };
    });
    var n = topics.length, at = 2, level = 1, far = still ? 2 : 0, raf = 0, last = 0, seen = false, turned = false, timer = 0;
    box.closest('.life__both').classList.add('is-live');
    var svg = el('svg', { viewBox: '-300 -272 600 544', role: 'group', 'aria-label': 'A web of twelve topics. Pick one.' }); box.appendChild(svg);
    var R = 216, way = function (i) { var a = i / n * TAU - Math.PI / 2; return [Math.cos(a), Math.sin(a)]; };
    var rad = function (k) { return k <= 0 ? 0 : R * (0.16 + 0.84 * k / 4); };
    /* A thread from topic to topic hangs in a little, as in a real web */
    var ring = function (r) {
      var d = '';
      for (var i = 0; i <= n; i++) { var p = way(i % n), m = way(i - 0.5); d += i ? 'Q' + (m[0] * r * 0.88).toFixed(1) + ' ' + (m[1] * r * 0.88).toFixed(1) + ' ' + (p[0] * r).toFixed(1) + ' ' + (p[1] * r).toFixed(1) : 'M' + (p[0] * r).toFixed(1) + ' ' + (p[1] * r).toFixed(1); }
      return d + 'Z';
    };
    var fill = el('path', { 'class': 'fill' }), spokes = [], knots = [], names = [];
    svg.appendChild(fill);
    [1, 2, 3, 4].forEach(function (k) { svg.appendChild(el('path', { d: ring(rad(k)), 'class': 'thread' })); });
    topics.forEach(function (t, i) {
      var p = way(i), s = el('line', { x1: 0, y1: 0, x2: p[0] * (R + 8), y2: p[1] * (R + 8), 'class': 'spoke' });
      svg.appendChild(s); spokes.push(s);
    });
    var edge = el('path', { 'class': 'edge' }); svg.appendChild(edge);
    var mine = el('line', { x1: 0, y1: 0, 'class': 'mine' }); svg.appendChild(mine);
    topics.forEach(function (t, i) {
      var p = way(i), g = el('g', { 'class': 'topic', tabindex: 0, role: 'button', 'aria-label': t.name }), four = [];
      var side = Math.abs(p[0]) < 0.1 ? 'middle' : p[0] > 0 ? 'start' : 'end';
      /* what a finger can hit: the whole slice */
      var a = way(i - 0.5), b = way(i + 0.5), w = 300;
      g.appendChild(el('path', { d: 'M0 0L' + a[0] * w + ' ' + a[1] * w + 'L' + b[0] * w + ' ' + b[1] * w + 'Z', 'class': 'hit' }));
      [1, 2, 3, 4].forEach(function (k) { var c = el('circle', { cx: p[0] * rad(k), cy: p[1] * rad(k), r: 4.5, 'class': 'knot' }); g.appendChild(c); four.push(c); });
      g.appendChild(el('text', { x: p[0] * (R + 20), y: p[1] * (R + 20) + (Math.abs(p[1]) > 0.9 ? (p[1] > 0 ? 12 : -2) : 6), 'text-anchor': side }, t.name));
      g.addEventListener('click', function (e) {
        /* on the web itself, how far out says which level */
        var b = svg.getBoundingClientRect(), k = 600 / b.width, d = Math.hypot((e.clientX - b.left) * k - 300, (e.clientY - b.top) * k - 272);
        mine_(i, d > 30 && d < R + 12 ? mid(0, Math.round((d / R - 0.16) / 0.84 * 4) - 1, 3) : level);
      });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mine_(i, level); } });
      svg.appendChild(g); knots.push(four); names.push(g);
    });
    RING.forEach(function (l, k) { var m = way(0.5), r = rad(k + 1) * 0.94; svg.appendChild(el('text', { x: m[0] * r, y: m[1] * r + 4, 'class': 'lv' }, l)); });

    var draw = function () { var d = ring(rad(far)); fill.setAttribute('d', d); edge.setAttribute('d', d); };
    var tick = function (now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      far += (level + 1 - far) * (1 - Math.exp(-dt * 5.5)); draw();
      raf = Math.abs(level + 1 - far) > 0.004 ? requestAnimationFrame(tick) : 0;
    };
    var card = function () {
      var t = topics[at], d = document.createElement('div'), add = function (tag, text, c) { var e = document.createElement(tag); e.textContent = text; if (c) e.className = c; d.appendChild(e); return e; };
      add('h4', t.name); add('p', t.knows, 'knows'); add('small', 'At ' + RING[level] + ', you could say:'); add('blockquote', '“' + t.says[level] + '”');
      return d;
    };
    /* The new one pushes the old one out, towards the side it comes from */
    var push = function (dir) {
      var old = hold.lastElementChild, now = card(), opt = { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
      if (still || !now.animate || !old.children.length) { hold.replaceChildren(now); return; }
      hold.replaceChildren(old, now); old.className = 'is-old';
      old.animate([{ transform: 'none' }, { transform: 'translateX(' + -104 * dir + '%)' }], opt).onfinish = function () { old.remove(); };
      now.animate([{ transform: 'translateX(' + 104 * dir + '%)' }, { transform: 'none' }], opt);
    };
    var show = function (dir) {
      var p = way(at), r = rad(level + 1);
      names.forEach(function (g, i) { g.classList.toggle('is-on', i === at); g.setAttribute('aria-pressed', i === at); });
      knots.forEach(function (f, i) { f.forEach(function (c, k) { c.setAttribute('class', 'knot' + (k <= level ? ' is-in' : '') + (i === at && k === level ? ' is-here' : '')); c.setAttribute('r', i === at && k === level ? 10 : 4.5); }); });
      mine.setAttribute('x2', p[0] * r); mine.setAttribute('y2', p[1] * r);
      pick.querySelectorAll('input')[level].checked = true; pick.style.setProperty('--at', level);
      if (dir) push(dir); else hold.replaceChildren(card());
      if (still) { far = level + 1; draw(); } else if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    var mine_ = function (i, l) {
      turned = true; clearTimeout(timer);
      if (i === at && l === level) return;
      var dir = l !== level && i === at ? (l > level ? 1 : -1) : ((i - at + n) % n <= n / 2 ? 1 : -1);
      at = i; level = l; show(dir);
    };
    pick.addEventListener('change', function () { mine_(at, Number($('input:checked', pick).value)); });
    show(0); draw();
    once(box, 0.5, function () {
      seen = true; last = performance.now(); if (!still) raf = requestAnimationFrame(tick);
      /* It shows once by itself that the same topic goes further: one level up */
      timer = setTimeout(function () { if (!turned && !still) { level = 2; show(1); } }, 3400);
    });
  })();

  if (!window.fetch) return;
  window.howData = fetch('how-data.json?v=3').then(function (r) { if (!r.ok) throw 0; return r.json(); });
  window.howData.then(function (data) { level(data.curve); }).catch(function () { document.documentElement.classList.add('no-charts'); });

  /* MARK: The level: how likely each place on the scale is, from 1 below A1 to the end of C1 */
  function level(rough) {
    /* From a few points to a smooth line */
    var curve = rough.map(function (p) {
      var w = [], g = function (i) { return p[mid(0, i, p.length - 1)]; };
      for (var i = 0; i < p.length - 1; i++) for (var k = 0; k < 5; k++) {
        var t = k / 5, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
        w.push(((1 - t) * (1 - t) * (1 - t) * a + (3 * t * t * t - 6 * t * t + 4) * b + (3 * t * (1 + t - t * t) + 1) * c + t * t * t * d) / 6);
      }
      return { w: w.concat(g(p.length - 1)) };
    });
    var box = $('.find__plot'), cap = $('.find figcaption'), pick = $('.find .pick');
    if (!box) return;
    var SAYS = ['Before your first call, it could be anything.', 'A few answers in, Rusty has a first idea.',
      'After the first call: most likely A2.', 'After the second: between A2 and B1. So you start at A2, the easier one.'];
    var NAMES = ['Zero', 'A1', 'A2', 'B1', 'B2', 'C1'], PLAIN = ['', 'First chats', 'Everyday life', 'Conversations', 'At ease', ''];
    var svg = el('svg', {}); box.appendChild(svg);
    var now = curve[0].w.slice(), at = 0, raf = 0, last = 0, top = 30, band = 0, timer = 0, picked = false;
    var peak = function (w) { return Math.max.apply(null, w); };
    top = peak(now) * 1.9;
    var draw = function () {
      var W = box.clientWidth, H = box.clientHeight, plain = W >= 520, base = H - (plain ? 54 : 34), n = now.length;
      if (!W) return;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      var X = function (i) { return (i / (n - 1)) * W; }, Y = function (v) { return base - (v / top) * (base - 16); };
      var out = document.createDocumentFragment(), w = W / 6;
      if (band > 0.01) {
        out.appendChild(el('rect', { x: w * 2, y: 4, width: w, height: base - 4, rx: 14, 'class': 'start', opacity: band }));
        out.appendChild(el('text', { x: w * 2.5, y: 24, 'class': 'here', opacity: band }, W < 520 ? 'Start' : 'You start here'));
      }
      var d = 'M0 ' + Y(now[0]);
      for (var i = 1; i < n; i++) d += 'L' + X(i).toFixed(1) + ' ' + Y(now[i]).toFixed(1);
      out.appendChild(el('path', { d: d + 'L' + W + ' ' + base + 'L0 ' + base + 'Z', 'class': 'under' }));
      out.appendChild(el('path', { d: d, 'class': 'over' }));
      out.appendChild(el('line', { x1: 0, x2: W, y1: base, y2: base, 'class': 'base' }));
      NAMES.forEach(function (name, i) {
        if (i) out.appendChild(el('line', { x1: w * i, x2: w * i, y1: base - 5, y2: base + 5, 'class': 'base' }));
        out.appendChild(el('text', { x: w * (i + 0.5), y: base + 25, 'class': 'name' + (i === 2 && band > 0.5 ? ' is-on' : '') }, name));
        if (plain && PLAIN[i]) out.appendChild(el('text', { x: w * (i + 0.5), y: base + 45, 'class': 'plain' }, PLAIN[i]));
      });
      svg.replaceChildren(out);
    };
    var tick = function (t) {
      var dt = Math.min(0.05, (t - last) / 1000), k = still ? 1 : 1 - Math.exp(-dt * 4.2), far = 0, to = curve[at].w; last = t;
      for (var i = 0; i < now.length; i++) { now[i] += (to[i] - now[i]) * k; far = Math.max(far, Math.abs(to[i] - now[i])); }
      var high = Math.max(peak(to) * (at ? 1.22 : 1.9), 26), lit = at === 3 ? 1 : 0;
      top += (high - top) * k; band += (lit - band) * k;
      draw();
      raf = far > 0.02 || Math.abs(lit - band) > 0.01 ? requestAnimationFrame(tick) : 0;
    };
    var show = function (i) {
      at = i; cap.textContent = SAYS[i];
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    pick.addEventListener('change', function () { picked = true; clearTimeout(timer); show(Number($('input:checked', pick).value)); });
    window.addEventListener('resize', draw);
    cap.textContent = SAYS[0]; draw();
    var from = Number($('input:checked', pick).value);
    if (from) { show(from); return; }
    once(box, 0.6, function () {
      if (still) { set(3); return; }
      var go = function (i) { if (picked) return; set(i); if (i < 3) timer = setTimeout(go, 2300, i + 1); };
      timer = setTimeout(go, 1300, 1);
    });
    function set(i) {
      pick.querySelectorAll('input')[i].checked = true;
      pick.style.setProperty('--at', i);
      show(i);
    }
  }
})();
