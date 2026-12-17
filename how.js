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
  if (marked) {
    once(marked, 0.5, function () { marked.classList.add('is-visible'); });
    /* Pointing at a word, tapping it or tabbing to it says what Rusty noticed */
    var said = $('.marked__say', marked), words = marked.querySelectorAll('mark');
    var tell = function (m) {
      marked.classList.toggle('is-told', !!m);
      words.forEach(function (w) { w.classList.toggle('is-on', w === m); });
      if (m) { said.textContent = m.getAttribute('data-say'); said.className = 'marked__say ' + m.classList[0]; }
    };
    words.forEach(function (m) {
      m.tabIndex = 0; m.setAttribute('role', 'button');
      m.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') tell(m); });
      m.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') tell(null); });
      m.addEventListener('click', function () { tell(m); });
      m.addEventListener('focus', function () { tell(m); });
      m.addEventListener('blur', function () { tell(null); });
    });
  }

  /* MARK: The row of skills: the arrows move it a card at a time */
  (function () {
    var row = $('.cans'), arrows = document.querySelectorAll('.hops__nav .arrow');
    if (!row) return;
    var put = function () { var end = row.scrollWidth - row.clientWidth - 1; arrows.forEach(function (a) { a.disabled = a.getAttribute('data-dir') === '-1' ? row.scrollLeft <= 0 : row.scrollLeft >= end; }); };
    arrows.forEach(function (a) { a.addEventListener('click', function () { row.scrollBy({ left: Number(a.getAttribute('data-dir')) * (row.children[1].offsetLeft - row.children[0].offsetLeft), behavior: still ? 'auto' : 'smooth' }); }); });
    row.addEventListener('scroll', put, { passive: true }); window.addEventListener('resize', put); put();
  })();

  /* MARK: A skill comes back, a little later each time. The days are examples. */
  (function () {
    var box = $('.hops__plot');
    if (!box) return;
    var fig = $('.hops__fig'), line = $('.hops__now');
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
      var was = good >= 2;
      if (how === 'wrong') { good = was ? 1 : 0; rest = Math.max(0, rest - 1); }
      else if (how === 'right') { good += 1; rest = Math.min(LATER.length, rest + 1); }
      calls.push({ how: how, days: how === 'right' ? LATER[rest - 1] : 1 });
      if (calls.length > MOST) calls.shift();
      line.textContent = 'It comes back: ' + say(calls[calls.length - 1].days) + '.';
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

  /* MARK: The stamps: a click shows what it stands for, another click puts it away */
  (function () {
    var all = $('.stamps__all'), box = document.getElementById('stamp');
    if (!all || !box || !box.showModal) return;
    var open = window.howWindow(box);
    all.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      $('img', box).src = $('img', b).getAttribute('src');
      $('h2', box).textContent = 'The ' + b.textContent.trim();
      $('small', box).textContent = b.getAttribute('data-code');
      $('p', box).textContent = b.getAttribute('data-can');
      open();
    });
    $('.wl__in', box).addEventListener('click', function (e) { if (!e.target.closest('.wl__close')) $('.wl__close', box).click(); });
  })();

  /* MARK: A call from start to end: it plays by itself, part by part, until someone takes over */
  (function () {
    var card = $('.ride__card');
    if (!card) return;
    var parts = [].slice.call(card.querySelectorAll('.ride__parts > li')), bar = $('.ride__bar', card), box = $('.ride__steps', bar);
    var clock = $('.ride__clock', bar), play = $('.ride__play', bar), label = $('.ride__name', bar), at = 0, run = 0, on = false, last = 0, raf = 0, seen = false, touched = false;
    var LONG = 4.8; /* seconds a part stays, long enough to read it */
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
      label.textContent = steps[i].textContent;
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

  /* MARK: The topics of a life as a network: each with what someone talks about in it, some of it shared by two.
     The words are the network: the lines run from word to word.
     The places are worked out once for the size of the screen; after that it only drifts a little. */
  (function () {
    var box = $('.life__net'), list = $('.life__all');
    if (!box || !list) return;
    /* Where each topic starts, on a wide screen and on a phone, from 0 to 1 */
    var WIDE = { 'Home': [0.1, 0.3], 'Days': [0.3, 0.72], 'Work': [0.51, 0.8], 'Food': [0.44, 0.3], 'Family': [0.66, 0.2], 'Friends': [0.72, 0.64], 'Free time': [0.9, 0.74], 'Travel': [0.9, 0.22] };
    var TALL = { 'Home': [0.2, 0.12], 'Travel': [0.74, 0.1], 'Food': [0.5, 0.33], 'Free time': [0.84, 0.43], 'Days': [0.14, 0.5], 'Family': [0.52, 0.62], 'Work': [0.14, 0.82], 'Friends': [0.82, 0.86] };
    var dots = [], links = [], hubs = {};
    [].forEach.call(list.children, function (li) { var t = $('strong', li).textContent; hubs[t] = dots.length; dots.push({ name: t, hub: true, of: [dots.length] }); });
    [].forEach.call(list.children, function (li) {
      var h = hubs[$('strong', li).textContent];
      li.querySelectorAll('li').forEach(function (p) {
        var i = dots.length, and = p.getAttribute('data-and'), of = [h]; if (and) of.push(hubs[and]);
        dots.push({ name: p.textContent, hub: false, of: of, wide: p.hasAttribute('data-wide') });
        of.forEach(function (k) { links.push([k, i]); });
      });
    });
    var svg = el('svg', { role: 'img', 'aria-label': 'A network of topics: ' + Object.keys(hubs).join(', ') + '. Each is linked to what someone talks about in it.' });
    var lines = links.map(function () { var l = el('line', {}); svg.appendChild(l); return l; });
    dots.forEach(function (d, i) {
      d.g = el('g', { 'class': d.hub ? 'hub' : 'bit' }); d.c = el('rect', { 'class': 'hit' }); d.t = el('text', {}, d.name);
      d.g.appendChild(d.c); d.g.appendChild(d.t); svg.appendChild(d.g);
      d.g.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') light(i); });
      d.g.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') light(-1); });
      d.g.addEventListener('click', function () { light(lit === i ? -1 : i); });
    });
    box.appendChild(svg);
    /* Pointing at one: what belongs to it stays, the rest steps back */
    var lit = -1, light = function (i) {
      lit = i;
      var mine = function (d, k) { return i < 0 || k === i || (dots[i].hub ? d.of.indexOf(i) >= 0 : dots[i].of.indexOf(k) >= 0); };
      dots.forEach(function (d, k) { d.g.classList.toggle('is-off', !mine(d, k)); });
      links.forEach(function (l, k) { lines[k].setAttribute('class', i < 0 ? '' : l.indexOf(i) >= 0 ? 'is-lit' : 'is-off'); });
    };

    var W = 0, H = 0, ctx = document.createElement('canvas').getContext('2d'), age = still ? 9 : 0, seen = false, raf = 0, last = 0, t = 0;
    /* A line stops just before the word */
    var reach = function (d, x, y) { return Math.min((d.hw + 5) / Math.max(0.001, Math.abs(x)), (d.hh + 3) / Math.max(0.001, Math.abs(y))); };
    var lay = function () {
      W = box.clientWidth; H = box.clientHeight; if (!W) return;
      var tall = W < 640, at = tall ? TALL : WIDE, css = getComputedStyle(box), size = tall ? 13 : 16, big = tall ? 23 : 34;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); box.classList.toggle('is-tall', tall);
      var nth = {};
      dots.forEach(function (d, i) {
        d.off = tall && d.wide; d.g.style.display = d.off ? 'none' : '';
        d.size = d.hub ? big : size;
        ctx.font = d.hub ? '500 ' + big + 'px ' + css.getPropertyValue('--serif') : '500 ' + size + 'px ' + css.fontFamily;
        /* Half the word, then the room around it that the others keep free */
        d.hw = ctx.measureText(d.name).width / 2; d.hh = d.size * 0.5; d.w = d.hw + (tall ? 6 : 12); d.up = d.down = d.hh + (tall ? 6 : 11);
        if (d.hub) { d.home = at[d.name]; d.x = d.home[0] * W; d.y = d.home[1] * H; return; }
        var a = dots[d.of[0]], b = dots[d.of[1]], k = nth[d.of[0]] = (nth[d.of[0]] || 0) + 1, way = k * 2.4 + d.of[0];
        d.x = b ? (a.x + b.x) / 2 : a.x + Math.cos(way) * 80; d.y = b ? (a.y + b.y) / 2 + k : a.y + Math.sin(way) * 70;
      });
      var LONG = tall ? 26 : 50, ROUNDS = 700; /* how much of a line shows between two words */
      for (var n = 0; n < ROUNDS; n++) {
        var late = 1 - n / ROUNDS;
        links.forEach(function (l) {
          if (dots[l[1]].off) return;
          var a = dots[l[0]], b = dots[l[1]], x = b.x - a.x, y = b.y - a.y, f = Math.hypot(x, y) || 1, want = LONG + reach(a, x / f, y / f) + reach(b, x / f, y / f), both = b.of.length > 1;
          if (both) want = Math.min(want * 1.1, f); /* between two topics it may be longer, never shorter */
          var pull = (f - want) / f * (both ? 0.1 : 0.12);
          if (both && f > want) pull = 0;
          b.x -= x * pull; b.y -= y * pull; a.x += x * pull * 0.1; a.y += y * pull * 0.1;
        });
        dots.forEach(function (d) {
          if (d.of.length < 2) return; /* one that two topics share stands between them */
          var a = dots[d.of[0]], b = dots[d.of[1]]; d.x += ((a.x + b.x) / 2 - d.x) * 0.05; d.y += ((a.y + b.y) / 2 - d.y) * 0.05;
        });
        /* What hangs on one topic spreads out round it */
        for (var u = 0; u < dots.length; u++) for (var z = u + 1; z < dots.length; z++) {
          var e = dots[u], h = dots[z]; if (e.hub || h.hub || e.off || h.off) continue;
          var ex = h.x - e.x, ey = h.y - e.y, ef = Math.hypot(ex, ey) || 1, SAFE = tall ? 70 : 130; if (ef > SAFE) continue;
          var go = (SAFE - ef) / ef * 0.03 * late; e.x -= ex * go; e.y -= ey * go; h.x += ex * go; h.y += ey * go;
        }
        /* No line runs through a word it doesn't belong to */
        links.forEach(function (l) {
          if (dots[l[1]].off) return;
          var a = dots[l[0]], b = dots[l[1]], x = b.x - a.x, y = b.y - a.y, f2 = x * x + y * y || 1;
          dots.forEach(function (d, k) {
            if (k === l[0] || k === l[1] || d.off) return;
            var at = mid(0, ((d.x - a.x) * x + (d.y - a.y) * y) / f2, 1), ox = d.x - a.x - x * at, oy = d.y - a.y - y * at, f = Math.sqrt(f2);
            var nx = -y / f, ny = x / f, side = ox * nx + oy * ny < 0 ? -1 : 1, room = (d.hw + 4) * Math.abs(nx) + (d.hh + 4) * Math.abs(ny), off = Math.abs(ox * nx + oy * ny);
            if (at <= 0 || at >= 1 || off >= room) return;
            var by = (room - off) * side * (d.hub ? 0.03 : 0.22); d.x += nx * by; d.y += ny * by;
            if (!b.hub) { b.x -= nx * by * 0.5; b.y -= ny * by * 0.5; }
          });
        });
        dots.forEach(function (d) { if (d.hub) { d.x += (d.home[0] * W - d.x) * 0.06; d.y += (d.home[1] * H - d.y) * 0.06; } });
        /* No two of them, names included, on top of each other */
        for (var i = 0; i < dots.length; i++) for (var j = i + 1; j < dots.length; j++) {
          var p = dots[i], q = dots[j], ox = p.w + q.w - Math.abs(p.x - q.x), top = Math.min(p.y + p.down, q.y + q.down) - Math.max(p.y - p.up, q.y - q.up);
          if (ox <= 0 || top <= 0 || p.off || q.off) continue;
          var mp = p.hub ? 0.25 : 1, mq = q.hub ? 0.25 : 1, sum = mp + mq;
          if (ox < top) { var sx = (p.x < q.x ? -1 : 1) * ox * 0.6 / sum; p.x += sx * mp; q.x -= sx * mq; }
          else { var sy = (p.y < q.y ? -1 : 1) * top * 0.6 / sum; p.y += sy * mp; q.y -= sy * mq; }
        }
        dots.forEach(function (d) { d.x = mid(d.w, d.x, W - d.w); d.y = mid(d.up + 2, d.y, H - d.down); });
      }
      dots.forEach(function (d) { d.c.setAttribute('x', -d.w); d.c.setAttribute('y', -d.up); d.c.setAttribute('width', d.w * 2); d.c.setAttribute('height', d.up * 2); d.t.setAttribute('y', d.size * 0.33); d.t.setAttribute('font-size', d.size); });
      draw();
    };
    var ease = function (k) { return 1 - Math.pow(1 - mid(0, k, 1), 3); };
    var draw = function () {
      var sway = still ? 0 : 3.2;
      dots.forEach(function (d, i) {
        var k = d.hub ? ease((age - i * 0.07) / 0.6) : ease((age - 0.5 - i * 0.025) / 0.7), a = dots[d.of[0]];
        d.X = d.x + Math.sin(t * 0.5 + i * 1.9) * sway; d.Y = d.y + Math.cos(t * 0.42 + i * 2.7) * sway;
        if (!d.hub) { d.X = a.X + (d.X - a.X) * k; d.Y = a.Y + (d.Y - a.Y) * k; } /* it comes out of its topic */
        d.k = k;
        d.g.setAttribute('transform', 'translate(' + d.X.toFixed(2) + ' ' + d.Y.toFixed(2) + ')');
        d.t.setAttribute('opacity', mid(0, k * 2 - 1, 1).toFixed(2));
      });
      links.forEach(function (l, i) {
        var a = dots[l[0]], b = dots[l[1]], n = lines[i], x = b.X - a.X, y = b.Y - a.Y, f = Math.hypot(x, y) || 1, from, to;
        x /= f; y /= f; from = reach(a, x, y); to = f - reach(b, x, y);
        n.setAttribute('x1', (a.X + x * from).toFixed(2)); n.setAttribute('y1', (a.Y + y * from).toFixed(2)); n.setAttribute('x2', (a.X + x * to).toFixed(2)); n.setAttribute('y2', (a.Y + y * to).toFixed(2));
        n.style.display = b.off || to - from < 2 ? 'none' : '';
      });
    };
    var tick = function (now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; age += dt; draw();
      raf = seen && !still ? requestAnimationFrame(tick) : 0;
    };
    box.classList.add('is-live');
    lay(); window.addEventListener('resize', function () { if (box.clientWidth !== W) lay(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(lay);
    if (still) return;
    new IntersectionObserver(function (es) { seen = es[es.length - 1].intersectionRatio > 0.2; if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }, { threshold: [0, 0.2] }).observe(box);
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
    var SAYS = ['It could be anything.', 'A first idea.', 'Most likely A2.', 'Between A2 and B1, so you start at A2.'];
    var NAMES = ['A1', 'A2', 'B1', 'B2'];
    /* The scale runs from below A1 to C1; the picture shows the four in the middle */
    curve.forEach(function (c) { var n = (c.w.length - 1) / 6; c.w = c.w.slice(Math.round(n), Math.round(n * 5) + 1); });
    var svg = el('svg', {}); box.appendChild(svg);
    var now = curve[0].w.slice(), at = 0, raf = 0, last = 0, top = 30, band = 0, timer = 0, picked = false;
    var peak = function (w) { return Math.max.apply(null, w); };
    top = peak(now) * 1.9;
    var draw = function () {
      var W = box.clientWidth, H = box.clientHeight, base = H - 34, n = now.length;
      if (!W) return;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      var X = function (i) { return (i / (n - 1)) * W; }, Y = function (v) { return base - (v / top) * (base - 16); };
      var out = document.createDocumentFragment(), w = W / 4;
      if (band > 0.01) {
        out.appendChild(el('rect', { x: w, y: 4, width: w, height: base - 4, rx: 14, 'class': 'start', opacity: band }));
        out.appendChild(el('text', { x: w * 1.5, y: 24, 'class': 'here', opacity: band }, W < 420 ? 'Start' : 'You start here'));
      }
      var d = 'M0 ' + Y(now[0]);
      for (var i = 1; i < n; i++) d += 'L' + X(i).toFixed(1) + ' ' + Y(now[i]).toFixed(1);
      out.appendChild(el('path', { d: d + 'L' + W + ' ' + base + 'L0 ' + base + 'Z', 'class': 'under' }));
      out.appendChild(el('path', { d: d, 'class': 'over' }));
      out.appendChild(el('line', { x1: 0, x2: W, y1: base, y2: base, 'class': 'base' }));
      NAMES.forEach(function (name, i) {
        if (i) out.appendChild(el('line', { x1: w * i, x2: w * i, y1: base - 5, y2: base + 5, 'class': 'base' }));
        out.appendChild(el('text', { x: w * (i + 0.5), y: base + 25, 'class': 'name' + (i === 1 && band > 0.5 ? ' is-on' : '') }, name));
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
