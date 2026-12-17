/* The home page's "It's not just you": one thing a learner says, then many, then so many that they're lines, then
   dots on a globe, and the dots come together as Rusty's mouth. Scrolling does all of it, forwards and back.
   The words are the list in index.html (#stories); without this script, or with less motion asked for, that list is
   simply shown. Everything is drawn on one canvas, only while it's on screen. */
(function () {
  var section = document.getElementById('stories');
  var canvas = section && section.querySelector('canvas');
  var ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!ctx || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var MOUTH = window.RustyMouth.shapes; /* mouth.js */
  /* The continents, roughly: longitude,latitude. Dots don't need more. */
  var LAND = [
    '-17,15 -17,21 -13,27.5 -9.5,30 -9.5,32.5 -6,35.8 -2,35 3,36.8 10,37.3 11,34 15,32.3 20,31 20,32.8 25,31.7 30,31.3 32.5,31 34,27 37,21 39,16 43,11.5 51,12 50,8 46,2.5 41,-2 39,-6 40.5,-12 40,-16 35,-20 35.5,-24 32.5,-26 32,-29 28,-33 22,-34.3 18.3,-34.2 17,-30 14.5,-23 12,-17 13.8,-11 12,-5.5 9,-1 9.5,3.5 6,4.4 2,6.3 -4,5.2 -8,4.4 -13,8.5 -15.5,11.5',
    '49.3,-12 50.5,-15.5 47,-25 44,-25 43.3,-22 44.5,-16.5',
    '-9,37 -9.3,39 -9,43 -2,43.5 -1.2,46 -4.7,48.3 -1.5,48.7 1.5,50.2 4,52 7,53.6 8.5,55.5 8.2,57 10.5,57.6 10.5,55.5 11,54 14,54 19,54.5 21,55.5 21.5,57.5 24,57.2 23.5,59.2 28,59.6 30,60 25,60.2 22.5,60.2 21.3,61 21.5,63 25,65 24,65.8 22,65.6 21,64 17.3,61.5 18.8,60 16.5,57 14.2,55.4 12.8,55.5 11.2,59 8,58 5.5,58.8 5,61.8 10,64 14,67.5 19,70 25.5,71 31,70.3 41,67.5 40.5,66.3 34,66.6 37,64 40,64.6 44,66.2 44,68.3 54,68.5 60,69 68,68.5 67,72 73,72.8 74,68 77,72.2 87,74.5 100,76.3 105,77.6 113,74 128,73 140,72.5 152,71 161,69.6 171,69.8 180,68.8 180,65 177,62.5 170,60 163.3,59.8 162.5,56 156.8,51 156,57 163,61.5 156,61.8 152,59 142,59 135.5,54.7 141,53 140.3,48.5 135,43.5 130.8,42.3 127.5,39.7 129.3,37 129,35.2 126.5,34.5 126.7,37.5 125,39.5 121.5,39 121,40.7 117.8,39 119,37.3 122.4,37 119.3,35 121.8,31.5 121.5,28.5 118.5,24.6 114,22.4 110,21.3 108,21.7 106,19 109,12.8 107,10.5 105,8.7 105,10.5 102.5,12 101,13.3 99.5,11 100.5,7.2 103.3,4 104,1.4 101.3,2.9 100.3,6 98.4,8.3 98.7,12 97.6,16.5 94.3,16 94,19.5 91.7,22.5 87,21.3 82.3,16.6 80.2,15 79.9,10.5 77.6,8.1 76,11 73,17 72.7,21 70,21 69,22.4 67,24.8 61.5,25.2 57,26.8 54,26.6 51,28 49.5,30.2 48,30 50,26.7 51.5,25.5 52,24.2 54.3,24.2 56.3,26.2 56.8,24.2 59.8,22.5 57.7,19 55,17 52,15.6 45,12.8 43.2,13 42.6,16.5 39,21.5 35,28 34.5,31.5 36,36.7 32.5,36.1 30.6,36.8 27.3,36.9 26.3,39.3 27,40.5 31,41.1 35,42 41.5,41.5 39,44 37,45.3 39,47.2 35,46.2 33.6,44.5 31,46.6 28.7,44 28,42 29,41.1 26,40.8 23,40.3 24,38 22.5,36.5 21,38.5 19.4,41 19.3,42 15.5,43.8 13.7,45.2 12.4,44.8 14,42.4 18.4,40 16.5,39.8 17,38.9 15.8,38 15.7,40 12,42 10,44 7.5,43.8 4.5,43.4 3.1,42.5 0,40.3 -0.5,38 -2,36.8 -5.4,36.1',
    '-180,68.8 -175,67.4 -170,66 -173,64.4 -180,65',
    '-5.5,50 1.3,51.2 1.6,52.8 0,53.5 -1.8,55.5 -2,57.6 -4,57.8 -3.2,58.6 -5,58.6 -6,56.5 -3.2,54.5 -4.5,53.2 -5,51.8 -3,51.4',
    '-6,52.2 -10,51.7 -10,54 -7.5,55.3 -5.6,54.5',
    '-22.5,64 -18.5,63.4 -14,64.6 -15,66.3 -22,66.3 -24,65.3',
    '11,79 16,76.8 24,80',
    '52,71 57,70.7 58,73.5 68,76.7 60,76 54,73.2',
    '130,31.2 131.8,33.5 135.7,33.5 140,35.2 141.8,39.3 141.3,41.4 140,40.5 139,38 136.8,37 136,35.7 131,34.4 129.7,33',
    '140,41.6 143.3,42 145.4,43.3 141.8,45.4',
    '142,46 143.5,49.5 143,54 142,53.3',
    '120.2,23 121,22 121.9,25 121,25',
    '108.7,19.2 110,18.4 111,20 109.5,20',
    '120.3,16 120.7,18.5 122.2,18.4 121.6,15.5 124,12.7 120.7,13.8',
    '122,7 125.4,5.8 126.4,7.5 125.5,9.7 123.5,8.6',
    '122,10.5 125,11.5 124,9.8',
    '109,1.5 111.3,2.5 114,4.5 117,7 119,5 117.8,1 116,-3.7 111.7,-3.3 110,-1.5',
    '95.3,5.5 98,4.2 103.5,0 106,-3 105.7,-5.8 102,-4 98.8,1.5',
    '105.3,-6.7 108.5,-6.7 114.4,-7.7 114.4,-8.6 106.5,-7.4',
    '119.5,-5.5 119,-2.5 120,0.8 125,1.5 121,0.4 121.5,-1 123.2,-1 122,-3 122.5,-5.3 121,-4 120.4,-5.5',
    '131,-0.8 134,-0.8 135.5,-3.3 138,-1.7 145,-4.3 147.8,-6.2 150.7,-10.4 147,-9.3 143.5,-8.5 139,-8 137.8,-5.3 133,-4',
    '123.5,-10.3 127,-8.4 124.5,-9',
    '80,9.7 81.8,7.5 80.5,6 79.8,8',
    '113.7,-22.5 114.2,-26.5 115.7,-31.7 115,-34.3 118,-35 123.7,-33.9 131,-31.5 135.6,-34.9 138,-33 138.2,-35.6 140.5,-38 146.3,-39 150,-37.4 153.5,-29 153,-25 149,-20.5 146,-18.8 145.3,-15 142.5,-10.7 141.5,-13.5 140.8,-17.5 139,-17.4 135.5,-14.9 136.8,-12.2 132.5,-11.5 130,-13 128.5,-14.8 126,-14 122.2,-18 117,-20.7',
    '144.7,-40.8 148.3,-41 147.7,-43.4 146,-43.5',
    '172.8,-34.5 175.5,-36.7 178.4,-37.7 177,-39.7 175.2,-41.6 173.8,-39.4 174.8,-37.5',
    '172.7,-40.6 174.2,-41.7 171,-44.6 169,-46.6 166.5,-45.9 170,-43',
    '-168,65.7 -162,66.5 -166.5,68.3 -156.5,71.3 -141,69.7 -128,70 -115,68.2 -108,68 -98,68 -94,71.8 -90,69 -85,69.5 -81.5,68.5 -86,66.5 -93.5,62 -94.5,59 -92.5,57 -82.3,55 -82,52.8 -79,51.3 -79,54.5 -76.6,57 -78.3,59.5 -77.5,62.4 -72,61.3 -69.5,59 -65,60 -62,57.5 -57,54 -56,51.6 -60,50.2 -66,50 -70,47 -65,49 -64.5,46.5 -61,45.6 -65.6,43.6 -67,45 -70.5,43 -70,41.7 -74,40.7 -76,37 -75.8,35.3 -81,31.5 -80.2,25.5 -81.5,25.5 -82.8,29 -85,29.8 -90,29.3 -94,29.6 -97.3,27.5 -97.8,22.5 -95,18.7 -91.5,18.5 -90.3,21 -87,21.4 -88.3,16 -83.5,15 -83.7,11 -82,9 -79.5,9.5 -77.4,8.5 -78,7.4 -80.3,7.5 -83,8.3 -85.8,10.5 -87.6,13 -94,16.2 -97,15.8 -102,18 -105.6,20.5 -106,23 -109.4,26.5 -112.5,30 -114.7,31.7 -112.7,28 -109.6,23 -112.2,25 -115,28 -117.2,32.6 -120.6,34.6 -124.3,40.3 -124,46 -123,49 -128,51 -130.5,55 -135,58.5 -140,59.8 -146,60.8 -152,59.5 -151.5,61 -154,59.3 -158,56.5 -164,54.7 -158,58.5 -162,58.8 -165.5,61.5 -161,64.5 -166,64.5',
    '-62,66.6 -65,62.8 -72,63.8 -78,65 -73,68 -80,70 -88,71 -85,73.5 -78,72.8 -68,70',
    '-117,70 -105,69 -102,71.5 -110,73 -118,71.5',
    '-125,72 -120,71.5 -118,74 -124,74.2',
    '-90,76.5 -78,76.5 -64,81.7 -70,83 -90,81.5',
    '-92,75 -80,74.6 -80,75.6 -92,76.5',
    '-59,47.7 -53,46.7 -53,48.7 -55.5,51.5',
    '-84.8,22 -81,23.1 -74.3,20.2 -77.5,19.9 -78.5,21.2',
    '-74.3,18.5 -72.5,19.9 -68.5,18.6 -71.3,17.8',
    '-44,60 -51,63 -54,67 -51.5,70 -55,71 -59,75.5 -68,76 -72,78.3 -62,82 -35,83.5 -20,82 -18,79 -20,75 -22,71.5 -26,68.5 -38,65.7 -41,63',
    '-77.4,8.5 -75.5,10.7 -71.7,12.3 -71.5,10.9 -68,10.7 -62,10.7 -57,6 -51.5,4.2 -50,0.5 -48,-0.9 -44,-2.6 -39.5,-3 -35.2,-5.4 -35,-9 -39,-13.5 -39.2,-18 -41,-22 -45,-23.6 -48.6,-26 -49,-28.7 -53,-33.5 -56.5,-34.8 -58.4,-34 -57,-36.5 -62,-39 -65,-41 -65.3,-45 -67.5,-46.3 -65.8,-48 -69,-51 -68.3,-52.5 -65.3,-54.7 -70,-55.2 -74.5,-52 -75.5,-47 -73.2,-42 -73.6,-37.2 -71.5,-32 -70.3,-20 -76,-14 -79.5,-7.5 -81.3,-5 -80,-2.7 -80,0.5 -78.5,2.5 -77.2,4 -78,7.4',
    '-180,-78 -160,-77 -130,-74 -100,-73 -75,-72 -60,-64 -62,-75 -35,-78 -15,-72 10,-70 40,-69 80,-67.5 110,-66 140,-66.5 165,-71 165,-78 180,-78 180,-90 -180,-90',
    '12.5,38 15.6,38.2 15.1,36.7',
    '8.2,39 9.7,39.2 9.4,41.2 8.3,40.8'
  ];
  var SEA = '47,45 51,47 53,46.5 53,45 51,44.5 53,41.5 53.8,37 50,37.4 49,40.5'; /* the Caspian */
  var COLOURS = window.RustyMouth.colours;
  var read = function (which) {
    return Array.prototype.map.call(section.querySelectorAll('.voices__list li' + which), function (li) {
      return { text: '“' + li.children[0].textContent.trim() + '”', place: li.children[1].textContent.trim() };
    });
  };
  var firsts = read('.is-first'), quotes = read(':not(.is-first)');
  var line = section.querySelector('.voices__line'), end = section.querySelector('.voices__end');
  var stage = section.querySelector('.voices__stage');
  section.classList.add('is-live');

  var W = 0, H = 0, dpr = 1, F = 40, LH = 48, family = '', sans = '', SMALL = 0.42, ink = [27, 24, 20];
  var texts = [], openers = [], cells = [], dots = [], sprites = [], cw = 0, ch = 0, smallest = 0.06;
  var STEPS = 8;

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ramp(x, a, b) { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }
  function glide(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  /* The same "random" every time, so nothing jumps when the window changes size. */
  function dice(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  function sheet(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }

  /* Where the dots of the mouth go: an even grid inside the drawing, each with the colour it lands on. */
  function mouthDots(count) {
    var c = sheet(1060, 811);
    var fill = function (d, i) { c.fillStyle = 'rgb(' + (i + 1) * 25 + ',0,0)'; c.fill(new Path2D(d)); };
    fill(MOUTH.lowerShade, 0); fill(MOUTH.lips, 1); fill(MOUTH.inside, 2);
    c.save(); c.clip(new Path2D(MOUTH.opening));
    fill(MOUTH.tongueShade, 3); fill(MOUTH.tongue, 4); fill(MOUTH.teeth, 5); fill(MOUTH.teethShade, 6);
    c.restore();
    fill(MOUTH.upperShade, 0);
    MOUTH.shines.forEach(function (d) { fill(d, 7); });
    var px = c.getImageData(0, 0, 1060, 811).data;
    var grid = function (gap) {
      var out = [], odd = 0;
      for (var y = gap / 2; y < 811; y += gap * 0.866, odd ^= 1) {
        for (var x = odd ? gap : gap / 2; x < 1060; x += gap) {
          var at = ((y | 0) * 1060 + (x | 0)) * 4;
          if (px[at + 3] < 128) continue;
          /* On the edge between two colours the pixel is a mix: take a spot close by where the colour is even. */
          var even = function (i) { return px[i + 3] === 255 && px[i] && px[i] % 25 === 0 && px[i] === px[i + 4] && px[i] === px[i - 4] && px[i] === px[i + 4240] && px[i] === px[i - 4240]; };
          var near = [0, 8, -8, 8480, -8480, 16, -16, 16960, -16960], spot8 = at;
          for (var n = 0; n < near.length; n++) if (even(at + near[n])) { spot8 = at + near[n]; break; }
          var c8 = even(spot8) ? px[spot8] / 25 - 1 : 1;
          out.push({ x: x, y: y, c: c8 });
        }
      }
      return out;
    };
    var lo = 5, hi = 60, found;
    for (var i = 0; i < 16; i++) { var mid = (lo + hi) / 2; found = grid(mid); if (found.length > count) lo = mid; else hi = mid; }
    found = grid(hi);
    found.gap = hi;
    return found;
  }

  /* Dots spread evenly over the land of a globe. */
  function globeDots(count) {
    var c = sheet(1440, 720);
    var shape = function (s) {
      c.beginPath();
      s.split(' ').forEach(function (p) { p = p.split(','); c.lineTo((+p[0] + 180) * 4, (90 - p[1]) * 4); });
      c.closePath(); c.fill();
    };
    c.fillStyle = '#f00';
    LAND.forEach(shape);
    c.globalCompositeOperation = 'destination-out';
    shape(SEA);
    var px = c.getImageData(0, 0, 1440, 720).data, roll = dice(7);
    var spread = function (n) {
      var out = [];
      for (var i = 0; i < n; i++) {
        var z = 1 - 2 * (i + 0.5) / n, lon = (i * 2.399963 + (roll() - 0.5) * 0.02) % (Math.PI * 2) - Math.PI, lat = Math.asin(z);
        var at = (Math.min(719, (90 - lat * 57.29578) * 4 | 0) * 1440 + Math.min(1439, (lon * 57.29578 + 180) * 4 | 0)) * 4;
        if (px[at + 3] > 127) out.push({ lon: lon, lat: lat });
      }
      return out;
    };
    var share = spread(4000).length / 4000;
    var out = spread(Math.round(count / share * 1.02));
    while (out.length > count) out.splice(roll() * out.length | 0, 1);
    while (out.length < count) out.push(out[roll() * out.length | 0]);
    return out;
  }

  var TILT = 0.36, sinT = Math.sin(TILT), cosT = Math.cos(TILT);
  var turn = -0.95, since = 0; /* it opens on Europe, Africa and Asia, and turns slowly from there */
  function onGlobe(g, spin, to) {
    var l = g.lon + spin, cl = Math.cos(g.lat), y = Math.sin(g.lat), x = cl * Math.sin(l), z = cl * Math.cos(l);
    to.x = x; to.y = -(y * cosT - z * sinT); to.z = y * sinT + z * cosT;
  }

  /* Pair two crowds so each dot travels as little as possible: row by row, then left to right. */
  function pair(from, to) {
    var order = function (list) {
      var rows = Math.round(Math.sqrt(list.length)), per = Math.ceil(list.length / rows), out = [];
      var all = list.map(function (p, i) { return { x: p.x, y: p.y, i: i }; }).sort(function (a, b) { return a.y - b.y; });
      for (var r = 0; r < all.length; r += per) out = out.concat(all.slice(r, r + per).sort(function (a, b) { return a.x - b.x; }));
      return out.map(function (p) { return p.i; });
    };
    var a = order(from), b = order(to), out = [];
    a.forEach(function (i, k) { out[i] = b[k]; });
    return out;
  }

  /* Break a sentence into lines of about the same length. */
  function wrap(text, width) {
    var words = text.split(' ');
    var lay = function (w) {
      var lines = [], now = '';
      words.forEach(function (word) {
        var next = now ? now + ' ' + word : word;
        if (now && ctx.measureText(next).width > w) { lines.push(now); now = word; } else now = next;
      });
      lines.push(now);
      return lines;
    };
    var best = lay(width);
    for (var w = width * 0.95; w > width * 0.4; w *= 0.95) { var t = lay(w); if (t.length > best.length) break; best = t; }
    var space = ctx.measureText(' ').width;
    return best.map(function (s) {
      var full = ctx.measureText(s).width, x = -full / 2;
      return { text: s, w: full, words: s.split(' ').map(function (word) {
        var at = x;
        x += ctx.measureText(word).width + space;
        return { text: word, x: at };
      }) };
    });
  }
  /* One quote, laid out: its lines, then the country underneath */
  function layout(q, width) {
    ctx.font = '400 ' + F + 'px ' + family;
    var lines = wrap(q.text, width), n = lines.length;
    lines.forEach(function (l, i) { l.y = (i - (n - 1) / 2) * LH - F * 0.36; });
    ctx.font = '400 ' + F * SMALL + 'px ' + sans;
    return { lines: lines, place: { text: q.place, w: ctx.measureText(q.place).width, y: lines[n - 1].y + F * 1.16 } };
  }
  function write(c, t) {
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '400 ' + F + 'px ' + family;
    t.lines.forEach(function (l) { c.fillText(l.text, 0, l.y); });
    var was = c.globalAlpha;
    c.globalAlpha = was * 0.6;
    c.font = '400 ' + F * SMALL + 'px ' + sans;
    c.fillText(t.place.text, 0, t.place.y);
    c.globalAlpha = was;
  }
  /* Small quotes are drawn once and then placed as pictures: a hundred of them cost nothing that way. */
  var PIC = 17;
  function picture(t) {
    if (!t.pic) {
      var k = PIC / F * dpr, d = document.createElement('canvas'), c;
      d.width = Math.ceil(cw * k); d.height = Math.ceil(ch * k);
      c = d.getContext('2d');
      c.setTransform(k, 0, 0, k, d.width / 2, d.height / 2);
      c.fillStyle = 'rgb(' + ink.join(',') + ')';
      write(c, t);
      t.pic = d;
    }
    return t.pic;
  }

  function colours() {
    texts.concat(openers).forEach(function (t) { t.pic = null; });
    var m = (getComputedStyle(section).color.match(/[\d.]+/g) || []).map(Number);
    if (m.length >= 3) ink = m.slice(0, 3);
    sprites = COLOURS.map(function (c) {
      var row = [];
      for (var s = 0; s <= STEPS; s++) {
        var k = s / STEPS, d = document.createElement('canvas'), x;
        d.width = d.height = 24;
        x = d.getContext('2d');
        x.fillStyle = 'rgb(' + c.map(function (v, i) { return Math.round(ink[i] + (v - ink[i]) * k); }).join(',') + ')';
        x.beginPath(); x.arc(12, 12, 11.5, 0, 7); x.fill();
        row.push(d);
      }
      return row;
    });
  }

  /* How far you've scrolled through the section, counted in screens. First the quotes arrive one by one: the second
     after SCREENS[1] of a screen, the third after SCREENS[2]… and from there as many as there's room for. All the
     while it zooms out, slowly at first, until ZOOM. Then the globe and the mouth. SPAN is all of it (styles.css has
     the same number: the section is SPAN + 1 screens tall). */
  var SPAN = 5.65, ZOOM = 3.6, SCREENS = [0, 0.45, 0.72, 0.94, 1.1, 1.22, 1.32], PACE = 1.25;
  function scaleAt(u) { return Math.pow(smallest, Math.pow(clamp(u / ZOOM), PACE)); }
  function whenScale(s) { return s >= 1 ? 0 : ZOOM * Math.pow(Math.log(s) / Math.log(smallest), 1 / PACE); }
  function later(p) { return clamp((p * SPAN - ZOOM + 2.53) / 4.6); } /* the globe's and the mouth's own clock */

  /* The opening quote: its words come in one after another, it stays a while, steps aside, and the next one comes.
     Once you scroll it stays what it is, and becomes one of the many. */
  var now = 0, began = 0, leaving = 0;
  function middle() {
    var parts = openers[now].lines.concat(openers[now].place);
    cells[0].t = openers[now];
    dots.filter(function (d) { return d.cell === cells[0]; }).forEach(function (d) {
      var p = parts[d.n - 1];
      d.w = p ? p.w : 0; d.y = p ? p.y : 0; d.quiet = d.n === parts.length;
    });
  }
  /* A quote arriving: its words rise in one after another, then the country. `on` goes from 0 to 1. */
  function arrive(t, on, x, y, s, a) {
    var all = 0, n = 0;
    t.lines.forEach(function (l) { all += l.words.length; });
    ctx.setTransform(dpr * s, 0, 0, dpr * s, x * dpr, y * dpr);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '400 ' + F + 'px ' + family;
    t.lines.forEach(function (l) {
      l.words.forEach(function (word) {
        var k = clamp((on - n++ / all * 0.5) / 0.4);
        k = 1 - Math.pow(1 - k, 3);
        if (k <= 0) return;
        ctx.globalAlpha = k * a;
        ctx.fillText(word.text, word.x, l.y + (1 - k) * F * 0.42);
      });
    });
    ctx.textAlign = 'center';
    ctx.globalAlpha = ramp(on, 0.65, 1) * 0.6 * a;
    ctx.font = '400 ' + F * SMALL + 'px ' + sans;
    ctx.fillText(t.place.text, 0, t.place.y);
  }
  function opener(time, u, x, y, s) {
    if (!began) return;
    var t = openers[now], count = 0, since = time - began, gone = leaving ? clamp((time - leaving) / 420) : 0;
    ctx.setTransform(dpr * s, 0, 0, dpr * s, x * dpr, (y - gone * gone * 10) * dpr);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '400 ' + F + 'px ' + family;
    t.lines.forEach(function (l) {
      l.words.forEach(function (word) {
        var k = clamp((since - count++ * 85) / 620);
        k = 1 - Math.pow(1 - k, 3);
        if (k <= 0) return;
        ctx.globalAlpha = k * (1 - gone);
        ctx.fillText(word.text, word.x, l.y + (1 - k) * F * 0.42);
      });
    });
    var k2 = clamp((since - count * 85 - 180) / 700);
    ctx.textAlign = 'center';
    ctx.globalAlpha = k2 * 0.6 * (1 - gone);
    ctx.font = '400 ' + F * SMALL + 'px ' + sans;
    ctx.fillText(t.place.text, 0, t.place.y);
    if (gone === 1) {
      now = (now + 1) % openers.length; began = time + 120; leaving = 0; middle();
    } else if (!leaving && u < 0.04 && since > count * 85 + 3400) leaving = time;
  }

  var mouth = null, globe = null, reach = 0, room = 400, below = 40; /* the space left for the mouth under its sentence */
  function build() {
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w; H = h;
    below = W < 760 ? 112 : 36;
    room = H - below - (end.offsetTop + end.offsetHeight + 18);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    family = getComputedStyle(line).fontFamily; sans = getComputedStyle(section).fontFamily;
    F = Math.max(30, Math.min(54, W * 0.044));
    LH = F * 1.2;
    ctx.font = '400 ' + F + 'px ' + family;
    var widest = Math.min(W * 0.84, F * 11.5);
    cw = widest * 1.3; ch = F * 6.9;
    var count = W < 760 ? 3000 : 4400;
    if (!mouth || Math.abs(mouth.asked - count) > 1) {
      mouth = mouthDots(count); mouth.asked = count;
      globe = globeDots(mouth.length);
    }
    count = mouth.length;
    texts = quotes.map(function (q) { return layout(q, widest); });
    openers = firsts.map(function (q) { return layout(q, widest); });

    /* The field: every second row half a step aside, nearest to the middle first, in the shape of the screen. */
    var places = [];
    for (var r = -60; r <= 60; r++) {
      for (var c = -60; c <= 60; c++) {
        var x = (c + (r & 1 ? 0.5 : 0)) * cw, y = r * ch;
        places.push({ x: x, y: y, far: Math.max(Math.abs(x) / W, Math.abs(y) / H) + (Math.abs(x) / W + Math.abs(y) / H) * 0.01 });
      }
    }
    places.sort(function (a, b) { return a.far - b.far; });
    cells = []; dots = [];
    for (var i = 0; dots.length < count; i++) {
      var n = i - 1, t = i ? texts[n < texts.length ? n : (n * 7 + 3) % texts.length] : openers[now];
      var cell = { x: places[i].x, y: places[i].y, t: t, far: places[i].far, seen: 0 };
      cells.push(cell);
      /* The one in the middle keeps changing, so it gets room for its longest. */
      var parts = i ? t.lines.concat(t.place) : [1, 2, 3, 4, 5, 6];
      for (var l = 0; l < parts.length && dots.length < count; l++) {
        dots.push({ cell: cell, x: cell.x, y: cell.y + (i ? parts[l].y : 0), w: i ? parts[l].w : 0, quiet: i && l === parts.length - 1, n: l + 1 });
      }
      reach = places[i].far;
    }
    middle();
    smallest = 0.56 / reach;
    var toss = dice(5);
    /* The first few come one at a time, once there's room for the whole quote, each across from the one before. */
    var fits = function (c) {
      var half = 0;
      c.t.lines.forEach(function (l) { half = Math.max(half, l.w / 2); });
      var side = (W / 2 - 14) / (Math.abs(c.x) + half), up = (H / 2 - (c.y > 0 && W < 760 ? below : 20)) / (Math.abs(c.y) + ch * 0.36);
      return whenScale(Math.min(1, side, up));
    };
    var near = cells.slice(1, 25), before = cells[0], at = 0;
    near.forEach(function (c) { c.fits = fits(c); });
    cells[0].at = 0;
    for (var k = 1; k < SCREENS.length; k++) {
      near.sort(function (a, b) { return a.fits - b.fits; });
      var next = near[0], when = Math.max(SCREENS[k], next.fits, at + 0.1);
      near.forEach(function (c) {
        if (c.fits <= when && k > 1 && c.far < next.far * 1.6 && Math.hypot(c.x - before.x, c.y - before.y) > Math.hypot(next.x - before.x, next.y - before.y) + 1) next = c;
      });
      next.at = at = when; before = next;
      near.splice(near.indexOf(next), 1);
    }
    var rest = 0;
    cells.forEach(function (c) {
      if (c.at === undefined) c.at = Math.max(at + Math.min(++rest, 40) * 0.018, whenScale(0.47 / c.far) + toss() * 0.14);
    });
    settle();

    /* Where each line sits when the field curls up into a ball, before it finds its continent */
    dots.forEach(function (d) {
      var u = Math.max(-1, Math.min(1, d.x / W / reach)), v = Math.max(-1, Math.min(1, d.y / H / reach));
      var bx = u * Math.sqrt(1 - v * v / 2), by = v * Math.sqrt(1 - u * u / 2), far = Math.min(1, Math.hypot(bx, by));
      var out = far ? Math.sin(far * Math.PI / 2) / far : 1;
      d.bx = bx * out; d.by = by * out; d.bz = Math.cos(far * Math.PI / 2);
    });

    var roll = dice(11), flat = globe.map(function (g) { var p = {}; onGlobe(g, turn, p); return p; });
    var toGlobe = pair(dots, flat);
    var toMouth = pair(flat, mouth);
    dots.forEach(function (d, i) {
      d.globe = globe[toGlobe[i]]; d.mouth = mouth[toMouth[toGlobe[i]]]; d.late = roll();
    });
    dots.sort(function (a, b) { return a.mouth.c - b.mouth.c; });
  }

  /* Talking, as in the app: a sentence, then a breath. */
  function jaw(t) {
    t = t % 5.2;
    var length = 2.1;
    if (t > length) return 0;
    return Math.sin(Math.PI * t / length) * (72 * Math.abs(Math.sin(t * 10)) + 24 * Math.sin(t * 16));
  }

  /* Everyone in the place they'd be in after scrolling here: for a page that opens halfway, or a new window size */
  function settle() { var u = Math.max(0, shown) * SPAN; cells.forEach(function (c) { c.on = u >= c.at ? 1 : 0; }); }

  var shown = -1, spoke = 0, drawn = 0, busy = false;
  var spot = {};
  function draw(time, way) {
    var u = way * SPAN, p = later(way), step = Math.min(60, Math.max(0, time - drawn));
    drawn = time; busy = false;
    var g = clamp((p - 0.53) / 0.16), m = clamp((p - 0.76) / 0.14);
    var s = scaleAt(u) * (1 - 0.3 * g);
    var type = F * s;
    if (!g) since = time;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var mx = W / 2, my = H / 2;
    var gy = H * 0.585, R = Math.min(W * 0.43, H * 0.32);
    var inkText = 'rgb(' + ink.join(',') + ')';

    /* The words, as long as they can be read: the ones at the edge go first, the middle last */
    var hold = W < 760 ? 0.72 : 1; /* a phone's screen is sharp enough for smaller words, and it shows fewer of them */
    if (g === 0 && type > 3.5) {
      ctx.fillStyle = inkText;
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i], edge = c.far * s * 2;
        if (edge > 1.5) { c.seen = 0; c.on = u >= c.at ? 1 : 0; continue; }
        /* Scrolling lets them in, time moves them: they arrive softly however fast you scroll, and leave again on the way up */
        if (u >= c.at ? c.on < 1 : c.on > 0) {
          c.on = clamp(c.on + (u >= c.at ? step / (type > PIC ? 1150 : 620) : -step / 300));
          busy = true;
        }
        var a = ramp(type, (6 + 2.6 * edge) * hold, (7.6 + 3 * edge) * hold);
        c.seen = a;
        var x = mx + c.x * s, y = my + c.y * s;
        if (!i && type > PIC) { opener(time, u, x, y, s); continue; }
        if (a < 0.01 || !c.on || Math.abs(x - mx) > W / 2 + cw * s / 2 || Math.abs(y - my) > H / 2 + ch * s / 2) continue;
        if (type > PIC && c.on < 1) { arrive(c.t, c.on, x, y, s, a); continue; }
        var e = 1 - Math.pow(1 - c.on, 3);
        y += (1 - e) * type * 0.5;
        ctx.globalAlpha = a * e;
        if (type > PIC) {
          ctx.setTransform(dpr * s, 0, 0, dpr * s, x * dpr, y * dpr);
          write(ctx, c.t);
        } else {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.drawImage(picture(c.t), x - cw * s / 2, y - ch * s / 2, cw * s, ch * s);
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    /* Lines, then dots, then the mouth */
    if (type < 11) {
      ctx.fillStyle = inkText;
      var thick = Math.max(1.1, type * 0.17), width = Math.min(W * 0.84, 620, room / 0.96), k = width / 1060, ey = H - below - room / 2;
      var talk = m === 1 ? jaw(Math.max(0, time - spoke) / 1000) : 0, tilt = -7 * Math.PI / 180, ca = Math.cos(tilt) * k, sa = Math.sin(tilt) * k;
      var dotG = W < 760 ? 2 : 2.5, dotM = mouth.gap * k * 0.92, spin = turn + (time - since) * 0.00004;
      for (var j = 0; j < dots.length; j++) {
        var d = dots[j], fx = mx + d.x * s, fy = my + d.y * s;
        var tb = g ? glide(clamp(g / 0.6)) : 0, tg = g ? glide(clamp((g - 0.38) / 0.62 * 1.25 - d.late * 0.25)) : 0, tm = m ? glide(clamp(m * 1.3 - d.late * 0.3)) : 0;
        /* The words are gone before their lines come, or they'd look crossed out */
        var alpha = type > 3.5 ? ramp(d.cell.seen, 0.05, 0) : 1;
        if (!tb) {
          alpha *= d.quiet ? 0.34 : 0.62;
          var lw = d.w * s;
          if (alpha < 0.01 || fx + lw / 2 < 0 || fx - lw / 2 > W || fy < 0 || fy > H) continue;
          ctx.globalAlpha = alpha;
          ctx.fillRect(fx - lw / 2, fy - thick / 2, lw, thick);
          continue;
        }
        onGlobe(d.globe, spin, spot);
        var front = spot.z > 0 ? 0.28 + 0.62 * Math.min(1, spot.z * 2.2) : 0;
        var px = fx + (mx + d.bx * R - fx) * tb, py = fy + (gy + d.by * R - fy) * tb;
        px += (mx + spot.x * R - px) * tg; py += (gy + spot.y * R - py) * tg;
        alpha = (d.w ? d.quiet ? 0.34 : 0.62 : 0) * (1 - tb) + (0.2 + 0.6 * d.bz) * tb;
        alpha += (front - alpha) * tg;
        if (tm) {
          var q = d.mouth, follows = talk ? ramp(q.y, 300, 470) : 0;
          var ux = q.x + (530 - q.x) * 0.00035 * Math.max(0, talk) * follows - 530, uy = q.y + talk * follows - 405;
          px += (mx + ux * ca - uy * sa - px) * tm;
          py += (ey + ux * sa + uy * ca - py) * tm;
          alpha += (1 - alpha) * tm;
        }
        if (alpha < 0.02) continue;
        ctx.globalAlpha = alpha;
        var size = thick + (dotG - thick) * tg;
        size += (dotM - size) * tm;
        var long = d.w * s * (1 - tb * (0.45 + 0.4 * (1 - d.bz))) * (1 - tg);
        if (long > size) ctx.fillRect(px - long / 2, py - size / 2, long, size);
        else ctx.drawImage(sprites[d.mouth.c][Math.round(tm * STEPS)], px - size / 2, py - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;

    /* The two sentences: one has gone before the other comes */
    var a1 = ramp(p, 0.64, 0.69) * (1 - ramp(p, 0.76, 0.79)), a2 = ramp(p, 0.84, 0.9);
    line.style.opacity = a1.toFixed(3); line.style.transform = 'translateY(' + ((1 - ramp(p, 0.64, 0.69)) * 14).toFixed(1) + 'px)';
    end.style.opacity = a2.toFixed(3); end.style.transform = 'translateY(' + ((1 - a2) * 14).toFixed(1) + 'px)';
  }

  var here = false, running = false;
  function where() {
    var r = section.getBoundingClientRect(), way = r.height - H;
    return way > 0 ? clamp(-r.top / way) : 0;
  }
  function tick(time) {
    /* The section slides in empty; the first words come once it's nearly in place. */
    if (!began && section.getBoundingClientRect().top < H * 0.16) began = time;
    if (!here) { running = false; return; }
    var to = where(), was = shown;
    var first = shown < 0;
    shown = first ? to : Math.abs(to - shown) < 0.0004 ? to : shown + (to - shown) * 0.16;
    if (first) settle();
    if (later(shown) < 0.9 || later(was) < 0.9) spoke = time + 500;
    /* Only the opening quote and the globe move by themselves: in between, don't draw the same thing twice. */
    if (shown !== was || busy || later(shown) > 0.52 || shown * SPAN < 1.5) draw(time, shown);
    /* Get the small pictures ready a few at a time, while people read the first quote. */
    for (var i = 0, made = 0; i < texts.length && made < 2; i++) if (!texts[i].pic) { picture(texts[i]); made++; }
    requestAnimationFrame(tick);
  }
  function refresh() { build(); if (W) draw(performance.now(), shown < 0 ? where() : shown); }

  colours();
  build();
  new IntersectionObserver(function (entries) {
    here = entries[0].isIntersecting;
    if (here && !running) { running = true; build(); shown = -1; requestAnimationFrame(tick); }
  }, { rootMargin: '10% 0px' }).observe(section);
  window.addEventListener('resize', refresh);
  new MutationObserver(function () { colours(); refresh(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { colours(); refresh(); });
})();
