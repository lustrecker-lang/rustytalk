/* The example call, to hear, on how.html: the lines light up as they're said (#call).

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

  var audio = new Audio(), lines = CALL.lines;
  var clock = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  /* Which line is being said: it stays until the next one starts */
  var line = function (t) { var at = -1; lines.forEach(function (l, i) { if (t >= l.from) at = i; }); return at; };

  function toggle() { if (audio.paused) audio.play().catch(function () {}); else audio.pause(); }

  /* The player, and the lines that light up in turn */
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
    audio.addEventListener('loadedmetadata', function () { player.hidden = false; document.getElementById('call-title').textContent = 'Listen to a sample conversation'; tell(); });
    audio.addEventListener('timeupdate', tell);
    audio.addEventListener('play', function () { call.classList.add('is-started'); tell(); playing(true); });
    audio.addEventListener('pause', function () { playing(false); });
    audio.addEventListener('ended', function () { call.classList.remove('is-started'); audio.currentTime = 0; label.textContent = 'Listen again'; });
    button.addEventListener('click', toggle);
  }

  page(document.getElementById('call'));
  audio.preload = 'metadata';
  audio.src = CALL.src;
})();
