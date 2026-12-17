/* How Rusty works (how.html): the big pictures. Every language's skills as a map, and the four pictures of one example
   learner over six months: skills (a cloud), level (a ball that fills), words (a disc) and conversations (a tower).
   They're the app's own pictures (the app's project: admin/orb.js, and DataCharts.swift on the phone).

   On the page they turn by themselves and can be turned; a tap opens one big (#closer), where you can go closer and
   touch every skill, word and call. Everything is drawn on plain canvases, only while it can be seen.
   how-maps.json: _tools/how_maps.py. how-data.json: _tools/how_learner.py and how_data.py. */
(function () {
  var page = document.querySelector('.four'), maps = document.querySelector('.maps');
  if (!page || !maps || !window.howData) return;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2, GOLD = Math.PI * (3 - Math.sqrt(5));
  var $ = function (q, box) { return (box || document).querySelector(q); };
  var all = function (q, box) { return [].slice.call((box || document).querySelectorAll(q)); };
  var mid = function (a, x, b) { return Math.min(b, Math.max(a, x)); };
  var soft = function (dt, speed) { return calm ? 1 : 1 - Math.exp(-dt * speed); };
  var mix = function (a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  var rgb = function (c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; };
  var wrap = function (a) { return a - TAU * Math.round(a / TAU); };
  var make = function (tag, c, text) { var e = document.createElement(tag); if (c) e.className = c; if (text !== undefined) e.textContent = text; return e; };
  var EYE = 3, REST = { cloud: 0.14, disc: 0.92, tower: 0.46, ball: 0 };

  Promise.all([window.howData, fetch('how-maps.json?v=1').then(function (r) { if (!r.ok) throw 0; return r.json(); })])
    .then(function (d) { start(d[0], d[1]); })
    .catch(function () { document.documentElement.classList.add('no-charts'); });

  function start(data, lands) {
    var END = data.weeks.length - 1, week = calm ? END : 0, views = [];
    var names = data.names.split('|'), count = names.length;
    var words = names.map(function (name, i) {
      var f = data.words[i * 2], s = data.words[i * 2 + 1], r = 0.98 * Math.sqrt((i + 0.5) / count);
      return { name: name, x: Math.cos(i * GOLD) * r, z: Math.sin(i * GOLD) * r, f: f === '-' ? 99 : parseInt(f, 36), s: s === '-' ? 99 : parseInt(s, 36) };
    });
    var wordAt = function (i) { return week >= words[i].s ? 2 : week >= words[i].f ? 1 : 0; };
    var skillAt = function (i) { return Number(data.skills[i][week]); };
    var LEVELS = ['A1', 'A2', 'B1', 'B2'];
    Object.keys(lands).forEach(function (k) {
      var m = lands[k];
      m.builds = m.skills.map(function () { return []; }); m.leads = m.skills.map(function () { return []; });
      m.links.forEach(function (l) { m.leads[l[0]].push(l[1]); m.builds[l[1]].push(l[0]); });
      m.hubs = m.skills.map(function (_, i) { return i; }).filter(function (i) { return m.skills[i].h; });
      m.order = m.hubs.concat(m.skills.map(function (_, i) { return i; }).filter(function (i) { return !m.skills[i].h; }));
    });

    /* MARK: One picture on one canvas. big: in the window, where it can be gone into. */
    function View(canvas, kind, o) {
      var v = this;
      v.c = canvas; v.x = canvas.getContext('2d'); v.kind = kind; v.map = o.map; v.big = o.big; v.byLevel = o.byLevel; v.tap = o.tap;
      v.yaw = o.yaw || 0.5; v.tilt = REST[kind]; v.zoom = v.zoomTo = 1; v.spin = v.lean = 0; v.aim = null; v.pick = v.over = null;
      v.look = [0, 0, 0]; v.lookTo = [0, 0, 0]; v.age = calm ? 9 : 0; v.on = false; v.W = v.H = 0; v.fingers = {}; v.was = {};
      v.water = v.rock = v.push = v.want = 0;
      if (kind === 'cloud') v.dots = v.map.skills.map(function (s) { return { x: 0, y: 0, z: 0, r: 0, c: null, far: Math.hypot(s.p[0], s.p[1], s.p[2]) }; });
      if (kind === 'disc') v.dots = words.map(function (w) { return { x: 0, y: 0, z: 0, r: 0, k: 0, far: Math.hypot(w.x, w.z) }; });
      if (kind === 'tower') v.dots = data.tower.map(function () { return { v: 0, top: null, wall: null }; });
      v.listen(); views.push(v);
    }
    View.prototype = {
      size: function () {
        var r = Math.min(2, window.devicePixelRatio || 1), c = this.c;
        this.W = c.clientWidth; this.H = c.clientHeight; this.q = r;
        c.width = Math.round(this.W * r); c.height = Math.round(this.H * r); this.C = null;
        this.draw(0);
      },
      colours: function () {
        var css = getComputedStyle(this.c), hex = function (n) { var h = css.getPropertyValue(n).trim().slice(1); return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
        this.C = { state: [hex('--dot-0'), hex('--dot-1'), hex('--dot-2')], level: [hex('--lv-1'), hex('--lv-2'), hex('--lv-3'), hex('--lv-4')], ink: hex('--dot-ink'), bg: hex('--dot-bg'), font: css.fontFamily, dark: css.getPropertyValue('--dot-dark').trim() === '1' };
      },
      base: function () {
        var W = this.W, H = this.H;
        if (this.kind === 'cloud') return Math.min(W * 0.47, H * 0.53);
        if (this.kind === 'disc') return Math.min((W / 2 - 14) / 1.06, (H - 40) / 1.78);
        return Math.min((W / 2 - 14) / 0.82, (H / 2 - 18) / 1.1);
      },
      /* Where a point is on the screen: turned, and seen from a little way off */
      put: function (x, y, z, o) {
        x -= this.lx; y -= this.ly; z -= this.lz;
        var x1 = x * this.cy + z * this.sy, z1 = z * this.cy - x * this.sy, y2 = y * this.ct - z1 * this.st, z2 = y * this.st + z1 * this.ct, k = EYE / Math.max(0.6, EYE - z2);
        o.x = this.ox + x1 * this.S * k; o.y = this.oy - y2 * this.S * k; o.z = z2; o.k = k;
        return o;
      },
      step: function (dt) {
        var held = Object.keys(this.fingers).length;
        if (this.aim) {
          var k = soft(dt, 6); this.yaw += (this.aim[0] - this.yaw) * k; this.tilt += (this.aim[1] - this.tilt) * k;
          if (Math.abs(this.aim[0] - this.yaw) + Math.abs(this.aim[1] - this.tilt) < 0.003) this.aim = null;
        } else if (!held) {
          if (Math.abs(this.spin) + Math.abs(this.lean) > 0.02) {
            this.yaw += this.spin * dt; this.tilt = this.bend(this.tilt + this.lean * dt); var slow = Math.exp(-dt * 3.2); this.spin *= slow; this.lean *= slow;
          } else if (!calm && this.pick === null && this.over === null && this.zoomTo < 1.4) {
            this.yaw += 0.07 * dt; this.tilt += (REST[this.kind] - this.tilt) * Math.min(1, dt * 0.8);
          }
        }
        this.zoom += (this.zoomTo - this.zoom) * soft(dt, 7);
        for (var i = 0; i < 3; i++) this.look[i] += (this.lookTo[i] - this.look[i]) * soft(dt, 7);
        this.age += dt;
      },
      bend: function (t) { return this.kind === 'tower' ? mid(0.12, t, 1) : this.kind === 'disc' ? mid(0.35, t, 1.45) : mid(-1, t, 1); },
      draw: function (dt) {
        if (!this.W) return;
        if (!this.C) this.colours();
        var g = this.x, f = mid(0, (this.zoom - 1) / 0.6, 1);
        this.S = this.base() * this.zoom; this.ox = this.W / 2; this.oy = this.H / 2;
        this.lx = this.look[0] * f; this.ly = this.look[1] * f; this.lz = this.look[2] * f;
        this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw); this.ct = Math.cos(this.tilt); this.st = Math.sin(this.tilt);
        g.setTransform(this.q, 0, 0, this.q, 0, 0); g.clearRect(0, 0, this.W, this.H); g.globalAlpha = 1; g.lineJoin = 'round'; g.lineCap = 'round';
        this[this.kind](g, dt);
      },
      /* At the start a picture grows from its middle */
      grown: function (far) { return calm ? 1 : 1 - Math.pow(1 - mid(0, (this.age * 0.9 - far) / 0.4, 1), 3); },

      /* MARK: Skills */
      cloud: function (g, dt) {
        var v = this, C = v.C, W = v.W, H = v.H, m = v.map, at = v.pick !== null ? v.pick : v.over, unit = mid(0.42, v.base() / 265, 1.1) * Math.pow(v.zoom, 0.55);
        var near = v.pick === null ? null : [v.pick].concat(m.builds[v.pick], m.leads[v.pick]);
        v.dots.forEach(function (d, i) {
          var s = m.skills[i], to = v.byLevel ? C.level[LEVELS.indexOf(s.l)] : C.state[skillAt(i)];
          v.put(s.p[0], s.p[1], s.p[2], d);
          d.c = d.c ? mix(d.c, to, soft(dt, 4.5)) : to.slice();
          var want = !near || near.indexOf(i) >= 0 ? 1 : 0.28; d.b = d.b === undefined ? want : d.b + (want - d.b) * soft(dt, 7);
          d.r = (8 + 9 * Math.sqrt(s.w)) * unit * d.k * v.grown(d.far); d.a = (0.55 + 0.45 * mid(0, (d.z + 1) / 2, 1)) * d.b;
        });
        m.links.forEach(function (l) {
          var a = v.dots[l[0]], b = v.dots[l[1]], on = at !== null && (l[0] === at || l[1] === at);
          if (a.r < 0.5 || b.r < 0.5) return;
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
          g.strokeStyle = rgb(C.ink, on ? 0.6 : 0.26 * Math.min(a.a, b.a)); g.lineWidth = (on ? 1.7 : 1) * Math.sqrt(v.zoom); g.stroke();
        });
        v.dots.map(function (_, i) { return i; }).sort(function (a, b) { return v.dots[a].z - v.dots[b].z; }).forEach(function (i) {
          var d = v.dots[i]; if (d.r < 0.4) return;
          var c = mix(C.bg, d.c, d.a), f = g.createRadialGradient(d.x - d.r * 0.34, d.y - d.r * 0.38, d.r * 0.05, d.x, d.y, d.r);
          f.addColorStop(0, rgb(mix(c, [255, 252, 246], C.dark ? 0.34 : 0.42))); f.addColorStop(0.6, rgb(c)); f.addColorStop(1, rgb(mix(c, C.dark ? C.bg : C.ink, 0.12)));
          g.fillStyle = f; g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill();
          if (i === v.pick) { g.strokeStyle = rgb(C.ink); g.lineWidth = 2; g.beginPath(); g.arc(d.x, d.y, d.r + 4.5, 0, TAU); g.stroke(); }
        });
        /* Names: the one pointed at and what it's linked to, the few the most is built on, and close up everything in front.
           Always laid out in the same order, or they'd flicker. */
        if (v.byLevel && !v.big) return;
        var close = v.big ? mid(0, (v.zoom - 1.5) / 0.4, 1) : 0, taken = [];
        g.font = '600 13px ' + C.font; g.textAlign = 'center'; g.textBaseline = 'top';
        (at === null ? [] : [at]).concat(near || [], m.order).forEach(function (i, k) {
          var d = v.dots[i], s = m.skills[i], linked = near && near.indexOf(i) >= 0, front = mid(0, (d.z - 0.02) / 0.35, 1);
          if (k && i === at) return;
          var strong = i === at || linked ? 1 : near || (at !== null && !close) ? 0 : Math.max(close * front, s.h ? front : 0);
          if (strong < 0.04 || d.r < 2) return;
          var w = g.measureText(s.n).width / 2 + 5, x = mid(w, d.x, Math.max(w, W - w)), y = d.y + d.r + 5 > H - 18 ? d.y - d.r - 20 : d.y + d.r + 5;
          if (d.x < -20 || d.x > W + 20 || y < 0 || y > H) return;
          if (taken.some(function (b) { return x - w < b[2] && x + w > b[0] && y - 1 < b[3] && y + 16 > b[1]; })) return;
          taken.push([x - w, y - 1, x + w, y + 16]);
          g.globalAlpha = strong; g.lineWidth = 5; g.strokeStyle = rgb(C.bg); g.strokeText(s.n, x, y); g.fillStyle = rgb(C.ink); g.fillText(s.n, x, y); g.globalAlpha = 1;
        });
      },

      /* MARK: Words: the 2,000 most common ones in a spiral, the most common in the middle */
      disc: function (g, dt) {
        var v = this, C = v.C, W = v.W, H = v.H, unit = mid(0.5, v.base() / 300, 1.15) * Math.pow(v.zoom, 0.62), quiet = [], bright = [], at = v.pick !== null ? v.pick : v.over;
        if (v.zoom < 1.05) v.oy = H / 2 - 0.05 * v.S;
        v.dots.forEach(function (d, i) {
          var now = wordAt(i); v.put(words[i].x, 0, words[i].z, d);
          d.k2 = now; d.s = d.s === undefined ? now : d.s + (now - d.s) * soft(dt, 3.4);
          d.r = 3.7 * unit * d.k * v.grown(d.far) * (now ? 1.1 : 0.92);
          if (d.x < -9 || d.x > W + 9 || d.y < -9 || d.y > H + 9 || d.r < 0.2) return;
          (d.s < 0.03 ? quiet : bright).push(i);
        });
        g.beginPath(); quiet.forEach(function (i) { var d = v.dots[i]; g.moveTo(d.x + d.r, d.y); g.arc(d.x, d.y, d.r, 0, TAU); }); g.fillStyle = rgb(C.state[0]); g.fill();
        bright.forEach(function (i) { var d = v.dots[i]; g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fillStyle = rgb(d.s < 1 ? mix(C.state[0], C.state[1], d.s) : mix(C.state[1], C.state[2], d.s - 1)); g.fill(); });
        if (!v.big) return;
        if (at !== null && words[at].name) { var o = v.dots[at]; g.strokeStyle = rgb(C.ink); g.lineWidth = 1.8; g.beginPath(); g.arc(o.x, o.y, o.r + 4, 0, TAU); g.stroke(); }
        var close = mid(0, (v.zoom - 1.9) / 0.5, 1), taken = [], done = 0;
        if (close < 0.05) return;
        g.font = '600 13px ' + C.font; g.textAlign = 'center'; g.textBaseline = 'top';
        var write = function (i, strong) {
          var d = v.dots[i], name = words[i].name; if (!name || d.x < 0 || d.x > W || d.y < 0 || d.y > H - 14) return;
          var w = g.measureText(name).width / 2 + 3, y = d.y + d.r + 3;
          if (taken.some(function (b) { return d.x - w < b[2] && d.x + w > b[0] && y - 1 < b[3] && y + 15 > b[1]; })) return;
          taken.push([d.x - w, y - 1, d.x + w, y + 15]); done++;
          g.globalAlpha = strong; g.lineWidth = 4; g.strokeStyle = rgb(C.bg); g.strokeText(name, d.x, y); g.fillStyle = rgb(C.ink); g.fillText(name, d.x, y); g.globalAlpha = 1;
        };
        if (at !== null) write(at, 1);
        for (var i = 0; i < count && done < 260; i++) if (i !== at && v.dots[i].k2) write(i, close);
        for (i = 0; i < count && done < 260; i++) if (i !== at && !v.dots[i].k2) write(i, close * 0.5);
      },

      /* MARK: Conversations: a disc for every few calls, the first at the bottom. As wide as the answers were long, as
         thick as the calls were; solid for what was said in German, a pale shell for what was said in English. */
      round: function (r, y, a) {
        var z1 = r * Math.sin(a), z2 = y * this.st + z1 * this.ct, k = 3.6 / (3.6 - z2);
        return [this.ox + r * Math.cos(a) * this.S * k, this.oy - (y * this.ct - z1 * this.st) * this.S * k];
      },
      barrel: function (r, y0, y1) {
        var top = new Path2D(), wall = new Path2D(), n = 40, j, q;
        for (j = 0; j <= n; j++) { q = this.round(r, y1, j / n * TAU); if (j) top.lineTo(q[0], q[1]); else top.moveTo(q[0], q[1]); } top.closePath();
        for (j = 0; j <= n / 2; j++) { q = this.round(r, y0, Math.PI - j / n * TAU); if (j) wall.lineTo(q[0], q[1]); else wall.moveTo(q[0], q[1]); }
        for (j = 0; j <= n / 2; j++) { q = this.round(r, y1, j / n * TAU); wall.lineTo(q[0], q[1]); } wall.closePath();
        return { top: top, wall: wall };
      },
      tower: function (g, dt) {
        var v = this, C = v.C, FOOT = -0.74, KNOWN = C.state[2], PALE = C.state[0], LIT = [255, 252, 246], at = v.pick !== null ? v.pick : v.over;
        var stand = v.barrel(0.76, FOOT - 0.014, FOOT);
        g.fillStyle = rgb(mix(PALE, C.bg, 0.4)); g.fill(stand.wall); g.fillStyle = rgb(mix(PALE, C.bg, 0.66)); g.fill(stand.top);
        g.strokeStyle = rgb(C.ink, 0.22); g.lineWidth = 1; g.stroke(v.barrel(data.ring, FOOT, FOOT).top);
        data.tower.forEach(function (t, i) {
          var d = v.dots[i], want = t[6] <= week && v.age > i * 0.03 ? 1 : 0;
          d.v += (want - d.v) * soft(dt, 8);
          if (d.v < 0.02) { d.top = d.wall = null; return; }
          var up = 1 - Math.pow(1 - d.v, 3), y0 = FOOT + t[2], y1 = y0 + t[3] * up, r = t[0] * up, core = t[1] * up;
          g.globalAlpha = Math.min(1, d.v * 1.5);
          var b = v.barrel(core, y0, y1), l = v.round(core, y0, Math.PI)[0], f = g.createLinearGradient(l, 0, v.round(core, y0, 0)[0], 0), outer = v.barrel(r, y0, y1);
          f.addColorStop(0, rgb(mix(KNOWN, LIT, 0.28))); f.addColorStop(0.5, rgb(KNOWN)); f.addColorStop(1, rgb(mix(KNOWN, C.dark ? C.bg : C.ink, 0.26)));
          g.fillStyle = f; g.fill(b.wall); g.fillStyle = rgb(mix(KNOWN, LIT, 0.2)); g.fill(b.top);
          g.strokeStyle = rgb(C.dark ? C.bg : C.ink, 0.16); g.lineWidth = 1; g.stroke(b.top);
          g.fillStyle = rgb(PALE, 0.42); g.fill(outer.wall);
          var edge = new Path2D(outer.top); edge.addPath(b.top); g.fillStyle = rgb(PALE, 0.34); g.fill(edge, 'evenodd');
          d.top = outer.top; d.wall = outer.wall;
        });
        g.globalAlpha = 1;
        if (at !== null && v.dots[at].top) { g.strokeStyle = rgb(C.ink); g.lineWidth = 1.7; g.stroke(v.dots[at].wall); g.stroke(v.dots[at].top); }
        var front = v.round(data.ring, FOOT, Math.PI / 2), text = '10 words an answer';
        g.font = '500 12px ' + C.font; g.textAlign = 'center'; g.textBaseline = 'middle';
        var half = g.measureText(text).width / 2 + 6; g.fillStyle = rgb(mix(PALE, C.bg, 0.66)); g.fillRect(front[0] - half, front[1] - 8, half * 2, 16);
        g.fillStyle = rgb(C.ink, 0.66); g.fillText(text, front[0], front[1] + 0.5);
      },

      /* MARK: Level: it fills with the share of all skills that are known, like a liquid: it rises and rocks until it settles */
      ball: function (g, dt) {
        var v = this, C = v.C, W = v.W, H = v.H, R = Math.min(W - 72, H - 18) / 2 * Math.min(1, v.grown(0.2) * 0.25 + 0.75), cx = W / 2 + 14, cy = H / 2;
        var want = data.weeks[week][0] / data.skills.length;
        if (calm) { v.water = want; v.rock = 0; } else if (dt) {
          if (want !== v.want) { v.push += mid(-1.2, (want - v.want) * 14, 1.2); v.want = want; }
          v.water += (want - v.water) * (1 - Math.exp(-dt * 3)); v.push += (-50 * v.rock - 3.2 * v.push) * dt; v.rock = mid(-0.26, v.rock + v.push * dt, 0.26);
        }
        var D = C.dark, sh = g.createRadialGradient(cx, 0, 0, cx, 0, R * 0.9);
        sh.addColorStop(0, D ? 'rgba(0,0,0,.5)' : 'rgba(60,40,20,.22)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
        g.save(); g.translate(0, cy + R); g.scale(1, 0.09); g.fillStyle = sh; g.beginPath(); g.arc(cx, 0, R * 0.9, 0, TAU); g.fill(); g.restore();
        var glass = g.createRadialGradient(cx - R * 0.3, cy - R * 0.4, 0, cx, cy, R);
        if (D) { glass.addColorStop(0, 'rgba(243,237,228,.16)'); glass.addColorStop(0.6, 'rgba(243,237,228,.08)'); glass.addColorStop(1, 'rgba(243,237,228,.06)'); }
        else { glass.addColorStop(0, '#ffffff'); glass.addColorStop(0.55, '#f3eee6'); glass.addColorStop(1, '#e2dacd'); }
        g.fillStyle = glass; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
        var y = cy + R - 2 * R * v.water, half = Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy))), K = C.state[2];
        g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
        if (v.water > 0.003) {
          g.translate(cx, y); g.rotate(v.rock);
          var body = g.createLinearGradient(0, 0, 0, cy + R - y); body.addColorStop(0, rgb(K, 0.9)); body.addColorStop(1, rgb(mix(K, [0, 30, 22], 0.42), 0.96));
          g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, half * 1.04, half * 0.2, 0, 0, Math.PI); g.lineTo(-R * 2, 0); g.lineTo(-R * 2, R * 2.4); g.lineTo(R * 2, R * 2.4); g.lineTo(R * 2, 0); g.closePath(); g.fill();
          g.fillStyle = rgb(mix(K, [255, 255, 255], 0.26), 0.96); g.beginPath(); g.ellipse(0, 0, half * 1.04, half * 0.2, 0, 0, TAU); g.fill();
        }
        g.restore();
        var gloss = g.createRadialGradient(cx - R * 0.36, cy - R * 0.46, 0, cx - R * 0.36, cy - R * 0.46, R * 0.5);
        gloss.addColorStop(0, D ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.7)'); gloss.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gloss; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
        g.font = '600 ' + (v.big ? 15 : 13) + 'px ' + C.font; g.textAlign = 'right'; g.textBaseline = 'middle';
        var low = 0;
        lands.de.levels.forEach(function (l, i, list) {
          var ly = cy + R - 2 * R * l[1], h = Math.sqrt(Math.max(0, R * R - (ly - cy) * (ly - cy))), my = cy + R - R * (low + l[1]);
          if (i < list.length - 1) { g.strokeStyle = rgb(C.ink, 0.24); g.lineWidth = 1; g.beginPath(); g.ellipse(cx, ly, h, h * 0.2, 0, 0, Math.PI); g.stroke(); }
          g.fillStyle = rgb(C.ink, 0.66); g.fillText(l[0], cx - Math.sqrt(Math.max(0, R * R - (my - cy) * (my - cy))) - 10, my);
          low = l[1];
        });
      },

      /* MARK: Fingers and the mouse */
      under: function (p, reach) {
        var v = this, best = null, score = 1e9;
        if (v.kind === 'ball') return null;
        if (v.kind === 'tower') {
          v.x.setTransform(1, 0, 0, 1, 0, 0);
          for (var i = v.dots.length - 1; i >= 0; i--) { var d = v.dots[i]; if (d.v > 0.5 && d.top && (v.x.isPointInPath(d.top, p[0], p[1]) || v.x.isPointInPath(d.wall, p[0], p[1]))) return i; }
          return null;
        }
        v.dots.forEach(function (d, i) {
          if (v.kind === 'disc' && !words[i].name) return;
          var far = Math.hypot(d.x - p[0], d.y - p[1]); if (far > d.r + reach) return;
          var k = Math.max(0, far - d.r) - d.z * 5; if (k < score) { score = k; best = i; }
        });
        return best;
      },
      choose: function (i) {
        this.pick = i; this.over = null; this.spin = this.lean = 0;
        if (i !== null && this.kind === 'cloud') {
          var s = this.map.skills[i].p;
          this.aim = [this.yaw + wrap(-Math.atan2(s[0], s[2]) - this.yaw), mid(-1, Math.atan2(s[1], Math.hypot(s[0], s[2])), 1)];
          this.lookTo = s.slice(); this.zoomTo = Math.max(this.zoomTo, 1.75);
        }
        if (i !== null && this.kind === 'disc') { this.lookTo = [words[i].x, 0, words[i].z]; this.zoomTo = Math.max(this.zoomTo, 3.4); }
        if (i === null) { this.zoomTo = 1; }
        if (this.tap) this.tap(i);
      },
      closer: function (by) {
        if (this.kind === 'ball' || this.kind === 'tower') return;
        this.zoomTo = mid(1, this.zoomTo * by, this.kind === 'disc' ? 7 : 4);
        if (this.zoomTo < 1.05 && this.pick !== null) this.choose(null);
      },
      /* Seen whole there are too many words to hit one: a tap flies in to that part first */
      touch: function (p, mouse) {
        var v = this;
        if (v.kind === 'ball') { v.push += 1.1; return; }
        if (v.kind === 'disc' && v.zoom < 2.2) {
          var best = 0, near = 1e9; v.dots.forEach(function (d, i) { var f = Math.hypot(d.x - p[0], d.y - p[1]); if (f < near) { near = f; best = i; } });
          if (near > 60) return;
          v.lookTo = [words[best].x, 0, words[best].z]; v.zoomTo = 3.6; return;
        }
        v.choose(v.under(p, mouse ? 8 : 16));
      },
      listen: function () {
        var v = this, c = v.c, moved = 0, pinch = 0, then = 0;
        var here = function (e) { var b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
        var held = function () { return Object.keys(v.fingers); };
        c.addEventListener('pointerdown', function (e) {
          if (e.button) return;
          try { c.setPointerCapture(e.pointerId); } catch (x) {}
          v.fingers[e.pointerId] = here(e); v.spin = v.lean = 0; v.aim = null;
          var f = held(); if (f.length === 1) moved = 0; else { moved = 99; pinch = 0; }
        });
        c.addEventListener('pointermove', function (e) {
          var to = here(e), from = v.fingers[e.pointerId];
          if (!from) {
            if (e.pointerType !== 'mouse') return;
            var i = v.kind === 'disc' && v.zoom < 1.9 ? null : v.under(to, 8);
            if (v.kind === 'cloud' && v.byLevel && !v.big) i = null;
            v.over = i; c.style.cursor = v.big ? (i === null ? '' : 'pointer') : ''; if (calm) v.draw(0); return;
          }
          v.fingers[e.pointerId] = to; var f = held();
          if (f.length === 2 && v.big) {
            var a = v.fingers[f[0]], b = v.fingers[f[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
            if (pinch) v.closer(d / pinch); pinch = d; return;
          }
          var dx = to[0] - from[0], dy = to[1] - from[1], dt = Math.max(8, e.timeStamp - then) / 1000; then = e.timeStamp;
          moved += Math.hypot(dx, dy); if (moved <= 5) return;
          v.over = null;
          if (v.kind === 'ball') { v.push = mid(-2.4, v.push - dx * 0.03, 2.4); }
          else if (v.kind === 'disc' && v.zoom > 1.4) { /* close up, the disc is pulled along under the finger */
            var x1 = -dx / v.S, z1 = -dy / (v.S * Math.max(0.3, v.st)), x = v.lookTo[0] + x1 * v.cy - z1 * v.sy, z = v.lookTo[2] + x1 * v.sy + z1 * v.cy, r = Math.max(1, Math.hypot(x, z));
            v.lookTo = [x / r, 0, z / r]; v.look = v.lookTo.slice();
          } else {
            var k = 1 / (v.base() * Math.pow(v.zoom, 0.9)), up = e.pointerType === 'mouse' || v.big ? dy : 0;
            v.yaw += dx * k; v.tilt = v.bend(v.tilt + up * k);
            v.spin = calm ? 0 : 0.6 * v.spin + 0.4 * mid(-5, dx * k / dt, 5); v.lean = calm ? 0 : 0.6 * v.lean + 0.4 * mid(-5, up * k / dt, 5);
          }
          if (calm) v.draw(0);
        });
        var lift = function (e) {
          if (!v.fingers[e.pointerId]) return; delete v.fingers[e.pointerId];
          if (held().length) { moved = 99; return; }
          if (e.timeStamp - then > 90) v.spin = v.lean = 0;
          if (moved <= 5 && e.type === 'pointerup') { if (v.big) v.touch(here(e), e.pointerType === 'mouse'); else if (v.tap) v.tap(); }
          if (calm) { v.step(0); v.draw(0); }
        };
        c.addEventListener('pointerup', lift); c.addEventListener('pointercancel', lift);
        c.addEventListener('pointerleave', function () { v.over = null; });
        if (v.big) c.addEventListener('wheel', function (e) {
          if (v.kind === 'ball' || v.kind === 'tower') return;
          e.preventDefault(); v.closer(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.012 : 0.0022))); if (calm) { v.step(0); v.draw(0); }
        }, { passive: false });
      }
    };

    /* MARK: The clock everything is drawn by, the numbers, and the weeks */
    var nums = { known: $('[data-n=known]', page), share: $('[data-n=share]', page), said: $('[data-n=said]', page), talk: $('[data-n=talk]', page) }, shown = { known: 0, share: 0, said: 0, talk: 0 };
    var tell = function (dt) {
      var w = data.weeks[week], to = { known: w[0], share: 100 * w[0] / data.skills.length, said: w[2], talk: w[4] };
      for (var k in to) { shown[k] += (to[k] - shown[k]) * soft(dt, 7); var t = Math.round(shown[k]) + (k === 'share' ? '%' : ''); if (nums[k].textContent !== t) nums[k].textContent = t; }
    };
    var last = 0, raf = 0;
    var tick = function (now) {
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)), busy = false; last = now;
      views.forEach(function (v) { if (!v.on) return; busy = true; v.step(dt); v.draw(dt); });
      tell(dt);
      raf = busy && !calm ? requestAnimationFrame(tick) : 0;
    };
    var wake = function () { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    var sight = new IntersectionObserver(function (es) { es.forEach(function (e) { var v = views.filter(function (x) { return x.c === e.target; })[0]; if (!v || v.big) return; v.on = e.isIntersecting; if (v.on) wake(); }); });

    var bars = [], playing = 0, touched = false, told = [];
    var go = function (w) {
      week = w;
      bars.forEach(function (b) {
        b.range.value = w; b.range.style.setProperty('--x', w / END); b.out.textContent = w ? 'Week ' + w : 'Day 1';
        b.range.setAttribute('aria-valuetext', b.out.textContent + ': ' + data.weeks[w][0] + ' skills shown, ' + data.weeks[w][2] + ' words used');
      });
      told.forEach(function (f) { f(); }); if (calm) wake();
    };
    var stop = function () { clearInterval(playing); playing = 0; bars.forEach(function (b) { b.box.classList.remove('is-playing'); b.play.setAttribute('aria-label', 'Play the six months'); }); };
    var run = function () {
      if (week >= END) go(0);
      bars.forEach(function (b) { b.box.classList.add('is-playing'); b.play.setAttribute('aria-label', 'Pause'); });
      playing = setInterval(function () { if (week >= END) { stop(); return; } go(week + 1); if (week >= END) stop(); }, 620);
    };
    var bar = function (box) {
      var b = { box: box, range: $('input', box), out: $('output', box), play: $('.timebar__play', box) };
      b.range.addEventListener('input', function () { touched = true; stop(); go(Number(b.range.value)); });
      b.play.addEventListener('click', function () { touched = true; if (playing) stop(); else run(); });
      bars.push(b);
    };
    bar($('.timebar', page));

    /* MARK: Up close: one window for all of them, with a switch on top. A new picture pushes the old one out. */
    var box = document.getElementById('closer'), stage = $('.closer__stage', box), side = $('.closer__side', box), top = $('.closer__pick', box), foot = $('.closer__time', box), zoom = $('.closer__zoom', box);
    var SETS = {
      map: [['de', 'German'], ['ru', 'Russian'], ['zh', 'Mandarin']],
      pic: [['cloud', 'Skills'], ['ball', 'Level'], ['disc', 'Words'], ['tower', 'Talking']]
    };
    var open = null, set = null, made = { map: null, pic: null }, at = 0, view = null;
    if (box.showModal) open = window.howWindow(box, function () { views.forEach(function (v) { if (v.big) v.on = false; }); });
    foot.appendChild($('.timebar', page).cloneNode(true)); bar($('.timebar', foot));

    var put = function (kind) {
      if (made[kind]) return made[kind];
      return (made[kind] = SETS[kind].map(function (s) {
        var c = document.createElement('canvas'); c.tabIndex = 0; c.setAttribute('role', 'img'); c.setAttribute('aria-label', s[1]); stage.insertBefore(c, zoom);
        var tap = function () { tellSide(); };
        return kind === 'map' ? new View(c, 'cloud', { map: lands[s[0]], byLevel: true, big: true, tap: tap }) : new View(c, s[0], { map: lands.de, big: true, tap: tap });
      }));
    };
    var lay = function () { made[set].forEach(function (v, i) { v.c.style.transform = 'translateX(' + (i - at) * 100 + '%)'; }); };
    var turn = function (i) {
      at = i; view = made[set][i];
      made[set].forEach(function (v) { v.pick = v.over = null; v.zoomTo = 1; v.on = true; });
      setTimeout(function () { made[set].forEach(function (v, k) { if (k !== at) v.on = false; }); }, 700);
      lay(); zoom.hidden = view.kind === 'ball' || view.kind === 'tower';
      $('.pick', top).style.setProperty('--at', i); all('input', top)[i].checked = true; tellSide(); wake();
    };
    var show = function (kind, id) {
      if (!open) return;
      var f = make('fieldset', 'pick'), l = make('legend', 'visually-hidden', 'Which one'); f.appendChild(l); set = kind;
      f.style.setProperty('--many', SETS[kind].length);
      SETS[kind].forEach(function (s, i) {
        var lab = make('label'), inp = make('input'); inp.type = 'radio'; inp.name = 'closer'; inp.value = i; inp.addEventListener('change', function () { turn(i); });
        lab.appendChild(inp); lab.appendChild(make('span', '', s[1])); f.appendChild(lab);
      });
      top.replaceChildren(f); foot.hidden = kind === 'map'; box.classList.toggle('is-map', kind === 'map');
      ['map', 'pic'].forEach(function (k) { (made[k] || []).forEach(function (v) { v.c.hidden = k !== kind; v.on = false; }); });
      put(kind); open();
      made[kind].forEach(function (v) { v.c.style.transition = 'none'; v.age = calm ? 9 : 0; v.zoom = 1; v.yaw = 0.5; v.tilt = REST[v.kind]; v.size(); });
      var i = SETS[kind].map(function (s) { return s[0]; }).indexOf(id); turn(i < 0 ? 0 : i); $('h2', side).focus({ preventScroll: true });
      requestAnimationFrame(function () { requestAnimationFrame(function () { made[kind].forEach(function (v) { v.c.style.transition = ''; }); }); });
    };

    /* What's said beside it */
    var head = function (title, big, small) {
      var d = document.createDocumentFragment(), h = make('h2', '', title); h.id = 'closer-title'; h.tabIndex = -1; d.appendChild(h);
      if (big !== undefined) { var p = make('p', 'closer__big'); p.appendChild(make('strong', '', big)); p.appendChild(document.createTextNode(' ' + small)); d.appendChild(p); }
      return d;
    };
    var rows = function (list) { var u = make('ul', 'closer__rows'); list.forEach(function (r) { var l = make('li', r[0]); l.appendChild(make('span', '', r[1])); l.appendChild(make('b', '', r[2])); u.appendChild(l); }); return u; };
    var hint = function (t) { return make('p', 'closer__hint', t); };
    var SAYS = ['Hasn’t come up yet', 'Getting there', 'You can use it'];
    var tellSide = function () {
      if (!view) return;
      var k = view.kind, i = view.pick, w = data.weeks[week], d, m = view.map;
      if (k === 'cloud' && i !== null) {
        var s = m.skills[i]; d = head(s.n);
        d.appendChild(make('p', 'closer__is ' + (view.byLevel ? 'l-' + LEVELS.indexOf(s.l) : 'k-' + skillAt(i)), s.l + (view.byLevel ? '' : ' · ' + SAYS[skillAt(i)])));
        if (s.e) { var q = make('blockquote'), t = make('p', '', s.e); t.lang = view.byLevel ? SETS.map[at][0] : 'de'; q.appendChild(t); q.appendChild(make('small', '', s.t)); d.appendChild(q); }
        [['Builds on', m.builds[i]], ['Leads to', m.leads[i]]].forEach(function (g) {
          if (!g[1].length) return; d.appendChild(make('h3', '', g[0])); var u = make('ul', 'closer__links');
          g[1].forEach(function (j) { var l = make('li'), b = make('button', '', m.skills[j].n); b.type = 'button'; b.addEventListener('click', function () { view.choose(j); }); l.appendChild(b); u.appendChild(l); }); d.appendChild(u);
        });
        var back = make('button', 'closer__back', 'Back to all skills'); back.type = 'button'; back.addEventListener('click', function () { view.choose(null); }); d.appendChild(back);
      } else if (k === 'cloud' && view.byLevel) {
        d = head(m.name, m.skills.length, 'skills'); d.appendChild(rows(m.levels.map(function (l, j) { return ['l-' + j, l[0], l[2]]; })));
        d.appendChild(hint('Tap a dot to see the skill and an example. A bigger dot means more is built on it.'));
      } else if (k === 'cloud') {
        d = head('Your skills', w[0], 'of ' + m.skills.length + ' shown in a call'); d.appendChild(rows([['k-2', SAYS[2], w[0]], ['k-1', SAYS[1], w[1]], ['k-0', SAYS[0], m.skills.length - w[0] - w[1]]]));
        d.appendChild(hint('A skill turns green once you’ve got it right on two different days, without help. Tap one to see it.'));
      } else if (k === 'ball') {
        d = head('Your level', Math.round(100 * w[0] / m.skills.length) + '%', 'of the way from A1 to B2');
        d.appendChild(rows(m.levels.map(function (l) { return ['', l[0], m.skills.filter(function (s, j) { return s.l === l[0] && skillAt(j) === 2; }).length + ' of ' + l[2] + ' skills']; })));
        d.appendChild(hint('The ball fills with every skill that becomes yours. The lines show where one level ends and the next begins.'));
      } else if (k === 'disc' && i !== null) {
        d = head(words[i].name); $('h2', d).lang = 'de'; d.appendChild(make('p', 'closer__is k-' + wordAt(i), ['Hasn’t come up yet', 'You understand it', 'You’ve used it yourself'][wordAt(i)]));
        d.appendChild(hint('Number ' + (i + 1).toLocaleString('en') + ' of the 2,000 most common words in German.'));
      } else if (k === 'disc') {
        d = head('Your words', w[2], 'you’ve used yourself'); d.appendChild(rows([['k-2', 'You’ve used it yourself', w[2]], ['k-1', 'You understand it', w[3]], ['k-0', 'Hasn’t come up yet', count - w[2] - w[3]]]));
        d.appendChild(hint('The 2,000 most common words, with the most common in the middle. Tap anywhere to fly in and read them.'));
      } else if (i !== null && data.tower[i][6] <= week) {
        var c = data.tower[i]; d = head('Week ' + c[6]); d.appendChild(rows([['', 'Words in an answer', Math.round(c[4])], ['k-2', 'In German', c[5] + '%'], ['k-0', 'In English', 100 - c[5] + '%'], ['', 'Calls', c[7]], ['', 'Minutes', c[8]]]));
      } else {
        d = head('Your conversations', Math.round(w[4]), 'words in a typical answer'); d.appendChild(rows([['', 'Calls', w[6]], ['', 'Minutes', w[5].toLocaleString('en')], ['k-2', 'Said in German'], ['k-0', 'Said in English']].map(function (r) { return r.length < 3 ? r.concat('') : r; })));
        d.appendChild(hint('Every disc is a few calls, the first at the bottom. The wider it is, the longer your answers were. The thicker, the longer you talked.'));
      }
      side.replaceChildren(d);
    };
    told.push(function () { if (box.open && set === 'pic') tellSide(); });
    all('button', zoom).forEach(function (b, i) { b.addEventListener('click', function () { view.closer(i ? 1 / 1.6 : 1.6); if (calm) { view.step(0); view.draw(0); } }); });
    box.addEventListener('keydown', function (e) {
      if (document.activeElement !== view.c) return;
      var f = { ArrowLeft: function () { view.yaw -= 0.2; }, ArrowRight: function () { view.yaw += 0.2; }, ArrowUp: function () { view.tilt = view.bend(view.tilt - 0.2); }, ArrowDown: function () { view.tilt = view.bend(view.tilt + 0.2); }, '+': function () { view.closer(1.3); }, '=': function () { view.closer(1.3); }, '-': function () { view.closer(0.77); } }[e.key];
      if (f) { e.preventDefault(); f(); if (calm) { view.step(0); view.draw(0); } }
    });

    /* MARK: On the page */
    all('button[data-map]', maps).forEach(function (b, i) {
      var id = b.getAttribute('data-map'), c = $('canvas', b);
      if (c) { var v = new View(c, 'cloud', { map: lands[id], byLevel: true, yaw: 0.5 + i * 0.7 }); sight.observe(c); v.size(); }
      b.addEventListener('click', function () { show('map', id); });
    });
    all('.pic', page).forEach(function (f) {
      var kind = f.getAttribute('data-pic'), c = $('canvas', f), v = new View(c, kind, { map: lands.de, tap: function () { show('pic', kind); } });
      v.size(); sight.observe(c); $('button', f).addEventListener('click', function () { show('pic', kind); });
    });
    var resize = function () { views.forEach(function (v) { if (v.c.clientWidth) v.size(); }); };
    window.addEventListener('resize', resize);
    var theme = function () { views.forEach(function (v) { v.C = null; if (v.dots && v.kind === 'cloud') v.dots.forEach(function (d) { d.c = null; }); }); if (calm) wake(); };
    new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);

    go(week); wake();
    if (!calm) {
      var io = new IntersectionObserver(function (es) {
        var e = es[es.length - 1];
        if (e.intersectionRatio > 0.3 && !touched) { touched = true; setTimeout(function () { if (!playing && !week) run(); }, 900); }
        if (!e.isIntersecting && playing && !box.open) stop();
      }, { threshold: [0, 0.3] });
      io.observe($('.four__grid', page));
    }
  }
})();
