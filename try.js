/* Try Rusty: a 30-second live call on the home page, in a card (index.html #languages). "Get started" brings the flags,
   tapping one starts the call in its language; the mouth takes their place until it's over, and then shows one sentence
   of yours, put right.

   The server (acquired/functions/try.js) decides everything that costs money: whether there's a call left, what Rusty is
   told, when to say goodbye, when the line is cut, and which sentence is worth putting right. This page asks for the
   microphone, shows the mouth talking and what Rusty says, and ends with the way onto the waiting list. If the server says
   there are no calls today, or can't be reached, the section stays what it was: the flags open the waiting list.

   On this Mac: `node functions/try.local.js` in the acquired folder gives real calls (they cost money). Without it, or on
   any address that isn't rusty.talk, the call is played (_tools/pretend.js), so the section can be looked at. */
(function () {
  var section = document.getElementById('languages'), box = section && section.querySelector('.try');
  var can = window.RTCPeerConnection && window.fetch && window.ReadableStream && window.TextDecoder && window.AbortController;
  if (!box || !can || !window.RustyMouth) return;

  var LIVE = /(^|\.)rusty\.talk$/.test(location.hostname);
  var SERVER = LIVE ? 'https://europe-west1-acquired-app.cloudfunctions.net/tryRusty' : 'http://localhost:4180/';
  var SECONDS = 30;
  var SORRY = {
    mic: ['Rusty can’t hear you.', 'Allow the microphone for this page in your browser, then call again.'],
    nomic: ['Rusty can’t hear you.', 'There’s no microphone here. Try it on your phone.'],
    check: ['That didn’t go through.', 'We couldn’t check that you’re a person. Please try once more.'],
    busy: ['Rusty’s on another call.', 'Try again in a minute.'],
    yours: ['That’s enough for today.', 'In the app, Rusty has ten minutes for you every day. Free.'],
    full: ['Rusty has talked all day.', 'The trial calls are used up until tomorrow.'],
    failed: ['The line didn’t open.', 'Please try again.']
  };
  var BYE = /tschüs|bis bald|bis dann|bis morgen|mach.s gut|ciao|wiedersehen|пока[!.]|до (свидания|встречи|завтра)|счастливо|拜拜|再见|回头见|下次|bye/i; /* as in the app's language packs */
  var LAST = { yours: 1, full: 1, off: 1, limit: 1 }; /* nothing more to try today */

  var say = box.querySelector('.try__say'), line = say.querySelector('p'), under = say.querySelector('small');
  var button = box.querySelector('.try__call'), join = box.querySelector('.try__join'), again = box.querySelector('.try__again');
  var ring = box.querySelector('.try__ring circle'), status = box.querySelector('[role="status"]');
  var flags = [].slice.call(section.querySelectorAll('.lang'));
  var open = window.RustyMouth.draw(box.querySelector('.try__mouth'));
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var language = '', flag = null, call = null, check = null, pretend = null;

  /* MARK: What's written: the old words go before the new ones come */
  var writing = 0;
  function write(words, small, now) {
    clearTimeout(writing);
    if (!now) { say.classList.add('is-going'); writing = setTimeout(function () { write(words, small, true); }, 200); return; }
    line.textContent = words; under.textContent = small || '';
    say.classList.remove('is-going', 'is-fix');
  }
  function tell(words) { status.textContent = words; }

  var LANG = { German: 'de', Russian: 'ru', Mandarin: 'zh', French: 'fr' };
  /* What's to be pressed: the hang-up button, or the way on */
  function offer(onward, more) {
    button.hidden = onward || more; join.hidden = !onward; again.hidden = !more;
    if (onward) join.setAttribute('data-language', language);
  }
  function backToFlags() {
    section.classList.remove('is-call');
    if (flag) flag.focus({ preventScroll: true });
  }
  /* The end: one thing to do, and a quiet way back */
  function invite(words, small, last) {
    line.removeAttribute('lang');
    write(words, small);
    setTimeout(function () { offer(true, !last); }, 200);
    again.textContent = 'Call again';
    tell(words);
  }
  /* Their own sentence, as they said it, and put right: what changed is green */
  function putRight(fix) {
    var cut = function (s) { return language === 'Mandarin' ? s.split('') : (s.match(/\S+\s*/g) || []); };
    var bare = function (w) { return w.toLowerCase().replace(/[\s.,!?;:«»“”„"。，！？、]+/g, ''); };
    var was = cut(fix.said).map(bare), now = cut(fix.better), same = [], i, j;
    for (i = was.length; i >= 0; i--) { same[i] = []; for (j = now.length; j >= 0; j--) {
      same[i][j] = i === was.length || j === now.length ? 0 : was[i] === bare(now[j]) ? same[i + 1][j + 1] + 1 : Math.max(same[i + 1][j], same[i][j + 1]);
    } }
    say.classList.add('is-going');
    clearTimeout(writing);
    writing = setTimeout(function () {
      var mine = document.createElement('span');
      mine.lang = line.lang = LANG[language];
      mine.textContent = fix.said;
      under.replaceChildren('You said: ', mine);
      line.textContent = '';
      for (i = 0, j = 0; j < now.length;) {
        if (i < was.length && was[i] === bare(now[j])) { line.append(now[j]); i++; j++; }
        else if (i < was.length && same[i + 1][j] >= same[i][j + 1]) i++;
        else {
          var b = document.createElement(bare(now[j]) ? 'b' : 'span'), word = now[j].replace(/\s+$/, '');
          b.textContent = word; line.append(b, now[j].slice(word.length)); j++;
        }
      }
      say.classList.remove('is-going');
      say.classList.add('is-fix');
      offer(true, true);
    }, 200);
    again.textContent = 'Call again';
    tell('You said: ' + fix.said + ' Better: ' + fix.better);
  }

  /* MARK: The line itself */
  function fail(code) { var e = new Error(code); e.code = code; return e; }

  /* Opens the line to OpenAI, through our server. → {stream}. `on.words(text, startsNew)`, `on.gone()`.
     close(): away, at once. hangUp(): the line only; → the server's last word, {fix} or nothing. */
  function real(on) {
    var leave = new AbortController(), peer = null, mic = null, closed = false, rest = null;
    var close = function (waiting) {
      closed = true;
      if (waiting !== true) leave.abort(); /* the server hears this and hangs up */
      if (peer) peer.close();
      if (mic) mic.getTracks().forEach(function (t) { t.stop(); });
    };
    /* The robot check runs while they answer the microphone question, so nobody waits for it */
    var token = check(function (asking) { box.querySelector('.try__check').classList.toggle('is-asking', asking); if (asking) write('One moment.', 'Please tick the box.'); })
      .catch(function () { throw fail('check'); });
    token.catch(function () {});
    var late;
    var work = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(function (e) {
      throw fail(e && /NotFound|Overconstrained/.test(e.name) ? 'nomic' : 'mic');
    }).then(function (stream) {
      mic = stream;
      if (closed) { close(); throw fail('left'); }
      write('Calling Rusty…', '');
      tell('Calling Rusty');
      peer = new RTCPeerConnection();
      mic.getTracks().forEach(function (t) { peer.addTrack(t, mic); });
      var heard = new Promise(function (ok) { peer.ontrack = function (e) { ok(e.streams[0] || new MediaStream([e.track])); }; });
      var up = new Promise(function (ok, no) {
        peer.onconnectionstatechange = function () {
          if (peer.connectionState === 'connected') ok();
          if (/failed|closed/.test(peer.connectionState)) { no(fail('failed')); if (!closed) on.gone(); }
        };
      });
      up.catch(function () {});
      var last = -1e9;
      peer.createDataChannel('oai-events').onmessage = function (e) {
        var m;
        try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.type === 'session.output_transcript.delta' && m.delta) {
          on.words(m.delta, (m.start_ms || 0) - last > 900);
          last = m.end_ms || m.start_ms || 0;
        }
        if (m.type === 'session.closed' && !closed) on.gone();
      };
      return Promise.all([peer.createOffer().then(function (o) { return peer.setLocalDescription(o); }), token]).then(function (both) {
        if (closed) throw fail('left');
        late = setTimeout(function () { leave.abort(); }, 20000);
        return fetch(SERVER, { method: 'POST', signal: leave.signal, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sdp: peer.localDescription.sdp, language: language, check: both[1] }) });
      }).then(function (r) {
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw fail(j.error || 'failed'); });
        /* The first line is the answer; the rest comes only when it's over, so it's left open, not waited for */
        var reader = r.body.getReader(), words = new TextDecoder(), got = '';
        var next = function () {
          var end = got.indexOf('\n'), one;
          if (end >= 0) { one = got.slice(0, end); got = got.slice(end + 1); return Promise.resolve(JSON.parse(one)); }
          return reader.read().then(function (part) {
            if (part.done) throw fail('failed');
            got += words.decode(part.value, { stream: true });
            return next();
          });
        };
        return next().then(function (answer) { rest = next(); rest.catch(function () {}); return answer; });
      }).then(function (answer) {
        return peer.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
      }).then(function () { return Promise.all([heard, up]); });
    }).then(function (both) { clearTimeout(late); return { stream: both[0], close: close }; }, function (e) {
      clearTimeout(late);
      close();
      throw e.code ? e : fail('failed');
    });
    work.close = close;
    work.hangUp = function () {
      close(true);
      return Promise.race([rest || Promise.resolve(null), new Promise(function (ok) { setTimeout(ok, 9000); })])
        .catch(function () { return null; }).then(function (last) { leave.abort(); return last; });
    };
    return work;
  }

  /* MARK: One call */
  function start() {
    /* Made while the tap still counts, or an iPhone keeps it silent */
    var Sound = window.AudioContext || window.webkitAudioContext, sound = new Sound(), player = new Audio();
    sound.resume();
    player.autoplay = true;
    player.setAttribute('playsinline', '');
    var me = call = { live: false, t0: 0, over: false, words: '' };
    box.classList.add('is-on');
    section.classList.add('is-call');
    line.removeAttribute('lang');
    offer(false, false);
    ring.parentNode.style.setProperty('--left', 1);
    write(pretend ? 'Calling Rusty…' : 'Allow the microphone.', '', true);
    /* Said where it matters, while the browser asks */
    if (!pretend) under.innerHTML = 'We don’t keep your voice. <a href="privacy.html">Privacy</a>';
    button.focus({ preventScroll: true });

    var left = function () { if (document.hidden) finish(); };
    var clean = function () {
      if (me.over) return false;
      me.over = true; call = null;
      cancelAnimationFrame(me.raf);
      document.removeEventListener('visibilitychange', left);
      window.removeEventListener('pagehide', away);
      player.srcObject = null;
      sound.close();
      open(0);
      box.classList.remove('is-on', 'is-talking');
      return true;
    };
    var away = function () { if (clean()) work.close(); };
    var finish = me.finish = function () {
      var talked = me.live;
      if (!clean()) return;
      if (!talked) { work.close(); backToFlags(); return; }
      /* The server reads the call once more, which takes a second or two */
      write('', '');
      button.hidden = true;
      work.hangUp().then(function (last) {
        if (call) return;
        if (last && last.fix) putRight(last.fix);
        else invite('Want Rusty to call you?', 'In the app you get ten minutes a day. Free.');
      });
    };
    var stop = function (code) {
      if (!clean()) return;
      work.close();
      var words = SORRY[code] || (LAST[code] ? SORRY.full : SORRY.failed);
      if (LAST[code]) { invite(words[0], words[1], true); return; }
      line.removeAttribute('lang');
      write(words[0], words[1]);
      offer(false, true);
      again.textContent = 'Try again';
      tell(words[0] + ' ' + words[1]);
    };

    var work = (pretend || real)({
      words: function (text, fresh) {
        if (me.over) return;
        if (!me.words) line.lang = LANG[language];
        if (fresh || !me.words) { me.words = ''; text = text.replace(/^\s+/, ''); }
        me.words += text;
        /* Only what's being said now: the last two sentences */
        var parts = me.words.match(/[^.!?。！？]+[.!?。！？…]*\s*/g) || [me.words];
        write(parts.slice(-2).join('').trim(), '', true);
      },
      /* The line went by itself: after the first words that's simply the end */
      gone: function () { if (me.live) finish(); else stop('failed'); }
    }, sound);

    work.then(function (opened) {
      if (me.over) return;
      player.srcObject = opened.stream;
      player.play().catch(function () {});
      var ear = sound.createAnalyser(), wave = new Uint8Array(ear.fftSize = 1024), high = 0.06, jaw = 0, quiet = 0;
      sound.createMediaStreamSource(opened.stream).connect(ear);
      var since = performance.now();
      document.addEventListener('visibilitychange', left);
      window.addEventListener('pagehide', away);
      var tick = function (now) {
        ear.getByteTimeDomainData(wave);
        var sum = 0;
        for (var i = 0; i < wave.length; i++) { var v = (wave[i] - 128) / 128; sum += v * v; }
        var loud = Math.sqrt(sum / wave.length), talking = loud > 0.012;
        high = Math.max(high * 0.9995, loud);
        if (!still) { jaw += ((talking ? Math.pow(loud / high, 0.8) : 0) - jaw) * 0.4; open(jaw < 0.015 ? 0 : jaw); }
        if (talking) quiet = now;
        /* The 30 seconds are theirs: they start with Rusty's first sound */
        if (!me.live && (talking || now - since > 6000)) {
          me.live = true; me.t0 = now;
          box.classList.add('is-talking');
          if (!me.words) write('Rusty’s here.', '');
          tell('Rusty is talking to you. You have 30 seconds.');
        }
        if (me.live) {
          var t = (now - me.t0) / 1000, rest = Math.max(0, SECONDS - t);
          ring.parentNode.style.setProperty('--left', (rest / SECONDS).toFixed(4));
          /* The goodbye has been said, or the time is up and Rusty isn't in the middle of a word */
          if ((t > 18 && BYE.test(me.words) && now - quiet > 1600) || (rest <= 0 && (now - quiet > 350 || t > SECONDS + 2))) { finish(); return; }
        }
        me.raf = requestAnimationFrame(tick);
      };
      me.raf = requestAnimationFrame(tick);
    }, function (e) { if (e.code !== 'left') stop(e.code); });
  }

  button.addEventListener('click', function () { if (call) call.finish(); });
  again.addEventListener('click', backToFlags);

  /* MARK: Opening up, when there's a call to have */
  function appear() {
    check = window.RustyCheck && window.RustyCheck(box.querySelector('.try__check'), 'try');
    if (!check && !pretend) return;
    if (!pretend && !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return;
    section.querySelector('.langs__start').hidden = false;
    section.querySelector('.langs__go').addEventListener('click', function () {
      section.classList.add('is-pick');
      flags[0].focus({ preventScroll: true });
    });
    flags.forEach(function (f) {
      f.setAttribute('role', 'button');
      f.setAttribute('aria-label', 'Call Rusty in ' + f.getAttribute('data-language'));
      /* Before the waiting list's own listener (script.js), which hears the click further up */
      f.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (call) return;
        flag = f; language = f.getAttribute('data-language');
        start();
      });
      f.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); f.click(); } });
    });
    box.hidden = false;
    section.classList.add('is-try');
  }
  function ask() {
    fetch(SERVER).then(function (r) { return r.json(); }).then(function (j) { if (j.open) appear(); }).catch(function () {
      if (LIVE) return;
      var s = document.createElement('script');
      s.src = '_tools/pretend.js';
      s.onload = function () { pretend = window.RustyPretend; appear(); };
      document.head.appendChild(s);
    });
  }
  /* Asked once the page is there, well before anyone scrolls this far; it also wakes the server up */
  if (document.readyState === 'complete') ask(); else window.addEventListener('load', ask);
})();
