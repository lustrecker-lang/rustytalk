/* How Rusty works (how.html): the charts. The rules and the numbers are the app's own; how-data.json is an example
   learner run through them (German, starts at A2, a call every weekday for six months). Everything is drawn only
   while it's on screen, and stands still for people who asked for less motion. */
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

  /* MARK: A skill, with the app's rule (rules/skills.py): right on two different days is known; a slip on a known
     skill costs one good day; after each good day it rests about two and a half times longer, at most 90 days. */
  (function () {
    var box = $('.hops__plot');
    if (!box) return;
    var fig = $('.hops__fig'), word = $('.hops__now strong'), line = $('.hops__now span');
    var svg = el('svg', {}); box.appendChild(svg);
    var MOST = 9, calls, good, rest, span = 12, want = 12, grow = 1, raf = 0, last = 0, timer = 0;
    var clear = function () { calls = []; good = 0; rest = 0; };

    var say = function (days) {
      if (days <= 1) return 'next day';
      if (days < 5) return (days % 1 ? Math.floor(days) + '½' : days) + ' days';
      if (days < 14) return Math.round(days) + ' days';
      if (days < 60) { var w = Math.round(days / 7); return w + ' weeks'; }
      return Math.round(days / 30) + ' months';
    };
    var answer = function (how) {
      var was = good >= 2, text;
      if (how === 'wrong') {
        good = was ? 1 : 0; rest = Math.max(0.5, rest * 0.4);
        text = was ? 'A slip happens. It comes back in the next call.' : 'No harm done. It comes back in the next call.';
      } else if (how === 'help') text = was ? 'Still yours, but Rusty checks again soon.' : 'Nearly. Help doesn’t count yet, so it comes back soon.';
      else {
        good += 1; rest = rest < 1 ? 1 : Math.min(90, rest * 2.5);
        text = good === 1 ? 'Right once. One more day to go.' : good === 2 ? 'Right on two different days, without help.' : 'Still there. Rusty waits longer before the next check.';
      }
      calls.push({ how: how, days: how === 'right' ? rest : 1 });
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
      var h = $('h3', one), small = document.createElement('small');
      small.textContent = b.getAttribute('data-code');
      h.textContent = 'The ' + b.textContent; h.appendChild(small);
      $('p', one).textContent = b.getAttribute('data-can');
      if (!still && one.animate) one.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    });
  })();

  if (!window.fetch) return;
  fetch('how-data.json?v=1').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (data) { level(data.curve); months(data); }).catch(function () {
    document.documentElement.classList.add('no-charts');
  });

  /* MARK: The level: how likely each place on the scale is, from 1 below A1 to the end of C1 */
  function level(curve) {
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

  /* MARK: Six months: the app's cloud, ball and disc (admin/orb.js and the app's DataCharts.swift draw the same) */
  function months(data) {
    var sec = $('.months');
    if (!sec) return;
    var range = $('input[type=range]', sec), out = $('output', sec), play = $('.months__play', sec);
    var nums = { known: $('[data-n=known]', sec), share: $('[data-n=share]', sec), said: $('[data-n=said]', sec) };
    var END = data.weeks.length - 1, week = 0, playing = 0, touched = false;
    var skills = data.skills, words = data.words.length / 2;
    var COLOUR = [[85, 77, 68], [245, 204, 94], [22, 158, 117]], INK = [243, 237, 228], BG = [27, 24, 20];
    var mix = function (a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
    var rgb = function (c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; };

    /* The stamps stand on the line where they were earned */
    var rail = $('.months__stamps', sec);
    [[0, 'explorer']].concat(data.stamps).forEach(function (s) {
      var i = document.createElement('img');
      i.src = 'stamps/' + s[1] + '.svg'; i.alt = ''; i.width = i.height = 64;
      i.style.setProperty('--x', s[0] / END); i.setAttribute('data-week', s[0]);
      rail.appendChild(i);
    });

    var pics = [].map.call(sec.querySelectorAll('canvas'), function (c) { return { c: c, x: c.getContext('2d'), W: 0, H: 0 }; });
    var cloud = pics[0], ball = pics[1], disc = pics[2];
    var measure = function () {
      var r = Math.min(2, window.devicePixelRatio || 1);
      pics.forEach(function (p) {
        p.W = p.c.clientWidth; p.H = p.c.clientHeight;
        p.c.width = Math.round(p.W * r); p.c.height = Math.round(p.H * r); p.r = r;
      });
      frame(performance.now());
    };

    /* Turned by the pointer, otherwise slowly by itself */
    var yaw = 0.5, tilt = 0.14, spin = 0.1, held = null, hover = null;
    cloud.c.addEventListener('pointerdown', function (e) { held = [e.clientX, e.clientY]; hover = null; try { cloud.c.setPointerCapture(e.pointerId); } catch (x) {} });
    cloud.c.addEventListener('pointermove', function (e) {
      if (held) { yaw += (e.clientX - held[0]) * 0.008; tilt = mid(-0.9, tilt + (e.clientY - held[1]) * 0.006, 0.9); held = [e.clientX, e.clientY]; if (still) frame(performance.now()); return; }
      if (e.pointerType === 'mouse') near(e);
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { cloud.c.addEventListener(n, function (e) { held = null; if (n === 'pointerup') near(e); }); });
    cloud.c.addEventListener('pointerleave', function () { if (!held) hover = null; });
    var near = function (e) {
      var b = cloud.c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = 24; hover = null;
      dots.forEach(function (d, i) { var f = Math.hypot(d.x - x, d.y - y); if (f < best && d.z > -0.4) { best = f; hover = i; } });
      if (still) frame(performance.now());
    };

    var state = function (i) { return Number(skills[i].s[week]); };
    var dots = skills.map(function (s, i) { return { x: 0, y: 0, z: 0, r: 0, c: COLOUR[state(i)].slice(), pop: 0, was: state(i) }; });
    var drawCloud = function (dt) {
      var g = cloud.x, W = cloud.W, H = cloud.H, S = Math.min(W * 0.47, H * 0.53), eye = 3;
      g.setTransform(cloud.r, 0, 0, cloud.r, 0, 0); g.clearRect(0, 0, W, H);
      if (!held && !still) yaw += dt * spin * (hover === null ? 1 : 0.15);
      var cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), unit = mid(0.5, S / 265, 1.1);
      dots.forEach(function (d, i) {
        var s = skills[i], p = s.p, x = p[0] * cy + p[2] * sy, z1 = p[2] * cy - p[0] * sy, y = p[1] * ct - z1 * st, z = p[1] * st + z1 * ct, k = eye / (eye - z);
        var now = state(i);
        if (now !== d.was) { d.was = now; d.pop = 1; }
        d.c = mix(d.c, COLOUR[now], still ? 1 : 1 - Math.exp(-dt * 4.5)); d.pop = Math.max(0, d.pop - dt * 1.3);
        d.x = W / 2 + x * S * k; d.y = H / 2 - y * S * k; d.z = z;
        d.r = (8 + 9 * Math.sqrt(s.w)) * unit * k * (1 + 0.18 * Math.sin(Math.PI * d.pop)); d.a = 0.5 + 0.5 * mid(0, (z + 1) / 2, 1);
      });
      data.links.forEach(function (l) {
        var a = dots[l[0]], b = dots[l[1]], on = hover !== null && (l[0] === hover || l[1] === hover);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
        g.strokeStyle = rgb(INK, on ? 0.65 : 0.2 * Math.min(a.a, b.a)); g.lineWidth = on ? 1.6 : 1; g.stroke();
      });
      dots.map(function (_, i) { return i; }).sort(function (a, b) { return dots[a].z - dots[b].z; }).forEach(function (i) {
        var d = dots[i], c = mix(BG, d.c, d.a), f = g.createRadialGradient(d.x - d.r * 0.34, d.y - d.r * 0.38, d.r * 0.05, d.x, d.y, d.r);
        f.addColorStop(0, rgb(mix(c, INK, 0.36))); f.addColorStop(0.6, rgb(c)); f.addColorStop(1, rgb(mix(c, BG, 0.16)));
        g.fillStyle = f; g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill();
      });
      /* Names: the few the most is built on, or the one pointed at */
      g.font = '600 13px ' + getComputedStyle(cloud.c).fontFamily; g.textAlign = 'center'; g.textBaseline = 'top';
      skills.forEach(function (s, i) {
        var d = dots[i], strong = hover === i ? 1 : hover === null && s.h ? mid(0, (d.z - 0.02) / 0.35, 1) : 0;
        if (strong < 0.04) return;
        var half = g.measureText(s.n).width / 2 + 6, x = mid(half, d.x, W - half), y = d.y + d.r + 5 > H - 18 ? d.y - d.r - 20 : d.y + d.r + 5;
        g.globalAlpha = strong; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = rgb(BG); g.strokeText(s.n, x, y); g.fillStyle = rgb(INK); g.fillText(s.n, x, y); g.globalAlpha = 1;
      });
    };

    /* The ball fills with the share of skills known, like a liquid: it rises and rocks until it settles */
    var water = 0, rock = 0, push = 0, wanted = 0;
    var drawBall = function (dt) {
      var g = ball.x, W = ball.W, H = ball.H, R = Math.min(W - 64, H - 16) / 2, cx = W / 2 + 12, cy = H / 2;
      var want = data.weeks[week][0] / skills.length;
      if (still) { water = want; rock = 0; } else {
        if (want !== wanted) { push += mid(-1.2, (want - wanted) * 14, 1.2); wanted = want; }
        water += (want - water) * (1 - Math.exp(-dt * 3)); push += (-50 * rock - 3.2 * push) * dt; rock = mid(-0.2, rock + push * dt, 0.2);
      }
      g.setTransform(ball.r, 0, 0, ball.r, 0, 0); g.clearRect(0, 0, W, H);
      var glass = g.createRadialGradient(cx - R * 0.3, cy - R * 0.4, 0, cx, cy, R);
      glass.addColorStop(0, 'rgba(243,237,228,.15)'); glass.addColorStop(0.6, 'rgba(243,237,228,.07)'); glass.addColorStop(1, 'rgba(243,237,228,.05)');
      g.fillStyle = glass; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
      var y = cy + R - 2 * R * water, half = Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy))), flat = half * 0.2;
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
      if (water > 0.003) {
        g.translate(cx, y); g.rotate(rock);
        var body = g.createLinearGradient(0, 0, 0, cy + R - y); body.addColorStop(0, 'rgba(20,150,112,.9)'); body.addColorStop(1, 'rgba(6,96,71,.95)');
        g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, half * 1.04, flat, 0, 0, Math.PI); g.lineTo(-R * 2, 0); g.lineTo(-R * 2, R * 2.4); g.lineTo(R * 2, R * 2.4); g.lineTo(R * 2, 0); g.closePath(); g.fill();
        g.fillStyle = 'rgba(58,180,142,.95)'; g.beginPath(); g.ellipse(0, 0, half * 1.04, flat, 0, 0, TAU); g.fill();
      }
      g.restore();
      g.font = '600 13px ' + getComputedStyle(ball.c).fontFamily; g.textAlign = 'right'; g.textBaseline = 'middle';
      var low = 0;
      data.levels.forEach(function (l, i) {
        var ly = cy + R - 2 * R * l[1], h = Math.sqrt(Math.max(0, R * R - (ly - cy) * (ly - cy))), my = cy + R - R * (low + l[1]);
        if (i < data.levels.length - 1) { g.strokeStyle = 'rgba(243,237,228,.28)'; g.lineWidth = 1; g.beginPath(); g.ellipse(cx, ly, h, h * 0.2, 0, 0, Math.PI); g.stroke(); }
        g.fillStyle = 'rgba(243,237,228,.66)'; g.fillText(l[0], cx - Math.sqrt(Math.max(0, R * R - (my - cy) * (my - cy))) - 9, my);
        low = l[1];
      });
    };

    /* The disc: the 2,000 most common words in a spiral, the most common in the middle */
    var GOLD = Math.PI * (3 - Math.sqrt(5)), turn = 0, spots = [];
    for (var i = 0; i < words; i++) {
      var f = data.words[i * 2], s = data.words[i * 2 + 1], r = Math.sqrt((i + 0.5) / words);
      spots.push({ r: r, a: i * GOLD, f: f === '-' ? 99 : parseInt(f, 36), s: s === '-' ? 99 : parseInt(s, 36), c: 0 });
    }
    var drawDisc = function (dt) {
      var g = disc.x, W = disc.W, H = disc.H, S = Math.min(W / 2 - 6, (H - 16) / 1.5), size = mid(0.9, S / 95, 2.3), T = 0.74;
      if (!still) turn += dt * 0.05;
      g.setTransform(disc.r, 0, 0, disc.r, 0, 0); g.clearRect(0, 0, W, H);
      var lists = [[], [], []];
      spots.forEach(function (p) {
        var now = week >= p.s ? 2 : week >= p.f ? 1 : 0;
        p.c += (now - p.c) * (still ? 1 : 1 - Math.exp(-dt * 3.4));
        lists[Math.round(p.c)].push(p);
      });
      lists.forEach(function (list, k) {
        g.beginPath();
        list.forEach(function (p) {
          var x = W / 2 + Math.cos(p.a + turn) * p.r * S, z = Math.sin(p.a + turn) * p.r, y = H / 2 + z * S * T, q = size * (1 + z * 0.16) * (k ? 1.12 : 0.9);
          g.moveTo(x + q, y); g.arc(x, y, q, 0, TAU);
        });
        g.fillStyle = rgb(COLOUR[k]); g.fill();
      });
    };

    var shown = { known: 0, share: 0, said: 0 };
    var count = function (dt) {
      var w = data.weeks[week], to = { known: w[0], share: 100 * w[0] / skills.length, said: w[2] };
      for (var k in to) { shown[k] += (to[k] - shown[k]) * (still ? 1 : 1 - Math.exp(-dt * 7)); nums[k].textContent = Math.round(shown[k]) + (k === 'share' ? '%' : ''); }
    };
    var last = 0, raf = 0;
    var frame = function (now) {
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      if (!cloud.W) return;
      drawCloud(dt); drawBall(dt); drawDisc(dt); count(dt);
    };
    var loop = function (now) { frame(now); raf = requestAnimationFrame(loop); };

    var go = function (w) {
      week = w; range.value = w; range.style.setProperty('--x', w / END);
      out.textContent = w ? 'Week ' + w : 'Day 1';
      range.setAttribute('aria-valuetext', out.textContent + ': ' + data.weeks[w][0] + ' skills shown, ' + data.weeks[w][2] + ' words used');
      rail.querySelectorAll('img').forEach(function (i) { i.classList.toggle('is-on', w >= Number(i.getAttribute('data-week'))); });
      if (still) frame(performance.now());
    };
    var stop = function () { clearInterval(playing); playing = 0; play.classList.remove('is-playing'); play.setAttribute('aria-label', 'Play the six months'); };
    var start = function () {
      if (week >= END) go(0);
      play.classList.add('is-playing'); play.setAttribute('aria-label', 'Pause');
      playing = setInterval(function () { if (week >= END) { stop(); return; } go(week + 1); }, 620);
    };
    range.addEventListener('input', function () { touched = true; stop(); go(Number(range.value)); });
    play.addEventListener('click', function () { touched = true; if (playing) stop(); else start(); });

    measure(); go(still ? END : 0);
    window.addEventListener('resize', measure);
    new IntersectionObserver(function (es) {
      var on = es[es.length - 1].isIntersecting;
      cancelAnimationFrame(raf);
      if (on && !still) { last = performance.now(); raf = requestAnimationFrame(loop); }
      if (!on && playing) stop();
    }).observe(sec);
    once($('.months__pics', sec), 0.45, function () { if (!touched && !still) setTimeout(function () { if (!touched) start(); }, 700); });
  }
})();
