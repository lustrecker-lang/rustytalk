/* The example call, to hear: on the home page Rusty's mouth speaks it (index.html #stories, voices.js), and on
   how.html its lines light up (#call).

   To put in a real recording:
   1. save it in audio/ (mp3 or m4a) and write its name in `src`;
   2. in `lines`, write what is really said, who says it, and the second each line starts and ends. The same words
      stand in how.html (#call): change them there too, and "An example call" under them to "A real call";
   3. set `sample` to false. While it's true, nobody sees a play button on rusty.talk, only on this Mac. */
(function () {
  var CALL = {
    src: 'audio/call.m4a',
    sample: true, /* the Mac's own voices, standing in */
    lines: [
      { by: 'rusty', from: 0.35, to: 2.72, say: '<span lang="de">Und, was hast du am Wochenende gemacht?</span>', means: 'So, what did you do at the weekend?' },
      { by: 'you', from: 3.47, to: 7.74, say: '<span lang="de">Ich habe gekocht. Mit…</span> how do you say ‘mushrooms’?', means: 'I cooked. With…' },
      { by: 'rusty', from: 8.34, to: 11.14, say: '<span lang="de">Pilze! Und was hast du mit den Pilzen gekocht?</span>', means: 'Mushrooms! And what did you cook with them?' },
      { by: 'you', from: 11.94, to: 13.48, say: '<span lang="de">Eine Suppe mit Pilzen!</span>', means: 'A soup with mushrooms!' }
    ]
  };
  if (CALL.sample && /rusty\.talk$/.test(location.hostname)) return;
  if (!CALL.src || !window.Audio) return;

  var audio = new Audio(), lines = CALL.lines, loud = null, asked = false;
  var clock = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  /* Which line is being said: it stays until the next one starts */
  var line = function (t) { var at = -1; lines.forEach(function (l, i) { if (t >= l.from) at = i; }); return at; };

  /* How loud it is, fifty times a second, so a mouth can follow it. Worked out from the file itself, so the sound is
     played the ordinary way and never depends on this. */
  function listen() {
    var Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (asked || !Offline || !window.fetch) return;
    asked = true;
    fetch(CALL.src).then(function (r) { return r.arrayBuffer(); }).then(function (data) {
      new Offline(1, 1, 44100).decodeAudioData(data, function (sound) {
        var all = sound.getChannelData(0), step = Math.floor(sound.sampleRate / 50), out = [];
        for (var i = 0; i + step <= all.length; i += step) {
          var sum = 0;
          for (var j = 0; j < step; j += 4) sum += all[i + j] * all[i + j];
          out.push(Math.sqrt(sum / (step / 4)));
        }
        var high = out.slice().sort(function (a, b) { return a - b; })[Math.floor(out.length * 0.96)] || 1;
        loud = out.map(function (v) { return Math.min(1, v / high); });
      }, function () {});
    }).catch(function () {});
  }

  window.RustyCall = {
    /* For the mouth: null when nothing plays, otherwise how far it's open, from 0 to 1. Closed while you talk. */
    mouth: function () {
      if (audio.paused) return null;
      var t = audio.currentTime, l = lines[line(t)];
      if (!l || l.by !== 'rusty' || t > l.to + 0.1) return 0;
      if (!loud) return 0.35 + 0.35 * Math.abs(Math.sin(t * 10));
      return Math.pow(loud[Math.min(loud.length - 1, Math.floor(t * 50))] || 0, 0.8);
    },
    pause: function () { if (!audio.paused) audio.pause(); }
  };

  function toggle() { listen(); if (audio.paused) audio.play().catch(function () {}); else audio.pause(); }

  /* MARK: The home page: a button, and what's being said in the place of the sentence above it */
  function home(end) {
    var button = end.querySelector('.hear'), name = button.querySelector('.hear__name'), time = button.querySelector('.hear__time');
    var now = end.querySelector('.voices__now'), shown = -1, timer = 0;
    button.hidden = false;
    var write = function (i) {
      now.innerHTML = '';
      if (i < 0) return;
      var p = document.createElement('p'), small = document.createElement('small');
      p.innerHTML = lines[i].say; small.textContent = lines[i].means;
      p.className = lines[i].by === 'you' ? 'is-you' : '';
      now.appendChild(p); now.appendChild(small);
    };
    /* The old line goes before the new one comes */
    var show = function (i) {
      if (i === shown) return;
      shown = i;
      now.classList.remove('is-on');
      clearTimeout(timer);
      timer = setTimeout(function () { write(i); now.offsetWidth; now.classList.toggle('is-on', i >= 0); }, 200);
    };
    var tell = function () {
      var on = !audio.paused;
      end.classList.toggle('is-heard', on || (audio.currentTime > 0 && !audio.ended));
      button.classList.toggle('is-playing', on);
      name.textContent = on ? 'Pause' : audio.currentTime > 0 && !audio.ended ? 'Carry on' : 'Hear a call';
      time.textContent = isFinite(audio.duration) ? clock(audio.duration - (audio.ended ? 0 : audio.currentTime)) : '';
      show(audio.ended ? -1 : Math.max(line(audio.currentTime), on ? 0 : -1));
    };
    ['loadedmetadata', 'timeupdate', 'play', 'pause'].forEach(function (n) { audio.addEventListener(n, tell); });
    audio.addEventListener('ended', function () { audio.currentTime = 0; end.classList.remove('is-heard'); tell(); show(-1); });
    button.addEventListener('click', toggle);
    tell();
  }

  /* MARK: how.html: the player, and the lines that light up in turn */
  function page(call) {
    var player = call.querySelector('.player'), button = player.querySelector('.player__btn'), label = player.querySelector('.player__label');
    var time = player.querySelector('.player__time'), bar = player.querySelector('.player__bar'), says = call.querySelectorAll('.say');
    var tell = function () {
      var t = audio.currentTime;
      if (isFinite(audio.duration)) { time.textContent = clock(audio.duration - t); bar.style.setProperty('--played', (t / audio.duration).toFixed(4)); }
      says.forEach(function (li, i) { li.classList.toggle('is-said', i <= line(t)); });
    };
    var playing = function (on) {
      call.classList.toggle('is-playing', on);
      label.textContent = on ? 'Listening' : audio.currentTime > 0 && !audio.ended ? 'Carry on' : 'Tap to listen';
      button.setAttribute('aria-label', on ? 'Pause the call' : 'Listen to the call');
    };
    audio.addEventListener('loadedmetadata', function () { player.hidden = false; tell(); });
    audio.addEventListener('timeupdate', tell);
    audio.addEventListener('play', function () { call.classList.add('is-started'); tell(); playing(true); });
    audio.addEventListener('pause', function () { playing(false); });
    audio.addEventListener('ended', function () { call.classList.remove('is-started'); audio.currentTime = 0; label.textContent = 'Listen again'; });
    button.addEventListener('click', toggle);
  }

  var end = document.querySelector('.voices__end'), call = document.getElementById('call');
  if (end) home(end);
  if (call) page(call);
  audio.preload = 'metadata';
  audio.src = CALL.src;
})();
