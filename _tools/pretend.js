/* A played call for looking at Try Rusty without the server (try.js loads this, never on rusty.talk): the stand-in
   recording, with the mouth following it. Nobody listens to you, and it's always German. */
window.RustyPretend = function (on, sound) {
  var timers = [], closed = false;
  var at = function (s, f) { timers.push(setTimeout(f, s * 1000)); };
  var work = new Promise(function (ok) { at(1.4, ok); }).then(function () { return fetch('audio/call.m4a'); })
    .then(function (r) { return r.arrayBuffer(); }).then(function (d) { return new Promise(function (ok, no) { sound.decodeAudioData(d, ok, no); }); })
    .then(function (clip) {
      if (closed) throw Object.assign(new Error('left'), { code: 'left' });
      /* Only Rusty's two lines; where the learner speaks in the recording, it's your turn */
      var out = sound.createMediaStreamDestination();
      [[0.2, 0.35, 2.5], [7, 8.3, 2.9]].forEach(function (p) {
        var s = sound.createBufferSource();
        s.buffer = clip; s.connect(out); s.start(sound.currentTime + p[0], p[1], p[2]);
      });
      'Und, was hast du am Wochenende gemacht?'.split(/(?= )/).forEach(function (w, i) { at(0.4 + i * 0.28, function () { on.words(w, !i); }); });
      'Pilze! Und was hast du mit den Pilzen gekocht?'.split(/(?= )/).forEach(function (w, i) { at(7.2 + i * 0.28, function () { on.words(w, !i); }); });
      at(14, on.gone);
      return { stream: out.stream, close: function () {} };
    });
  work.close = function () { closed = true; timers.forEach(clearTimeout); };
  work.hangUp = function () { work.close(); return new Promise(function (ok) { setTimeout(function () { ok({ fix: { said: 'Ich habe ins Kino gegangen.', better: 'Ich bin ins Kino gegangen.' } }); }, 1200); }); };
  return work;
};
