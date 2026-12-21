/* The phone in "One teacher. Many ways to keep talking." (index.html, .feats__shot): three screens of the app, alive.
   script.js says which one is on (RustyPhones.show), and how long each stays: the call needs the longest.
   - The call: Rusty's mouth talks in turns with you (mouth.js draws it), the clock runs, and the word Rusty gave you
     comes up under the name. The turns follow the old example call (call.js): a question, your answer, "Pilze!".
   - Rusty calls you: the phone buzzes softly, then rests (styles.css, "buzz").
   - Activity: the page pushes in, the days with a call fill up one after another, the last calls slide in, the level
     fills like a liquid.
   Only moves while on screen; with reduced motion everything stands still in its finished state. */
(function () {
  var phone = document.querySelector('.feats__shot');
  if (!phone) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var screens = phone.querySelectorAll('.scr');
  var now = 0, seen = false;

  /* The call. Seconds into one round of the conversation; it starts again after LOOP. */
  var call = phone.querySelector('.scr--call');
  var word = call.querySelector('.cl__word'), clock = call.querySelector('.cl__time');
  var LOOP = 15.2;
  var RUSTY = [[0.4, 2.7], [6.9, 9.7], [11.9, 13.6]];   /* when Rusty talks; in between, you do */
  var WORDS = [[0, 'none'], [7.1, ''], [12.2, 'next']];  /* nothing yet, then "Pilze", then "lecker" */
  var open = window.RustyMouth ? window.RustyMouth.draw(call.querySelector('.cl__mouth svg')) : function () {};
  var raf = 0, start = 0, last = 0, mouth = 0, said = 94, wordAt = -1;

  /* How open the mouth wants to be: syllables, louder and softer, closing at the ends of a sentence */
  var talking = function (t) {
    for (var k = 0; k < RUSTY.length; k++) {
      var a = RUSTY[k][0], b = RUSTY[k][1];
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
    var t = ((ms - start) / 1000) % LOOP;
    mouth += (talking(t) - mouth) * 0.45;
    open(mouth);
    showWord(t);
    var s = said + Math.floor((ms - start) / 1000);
    if (s !== last) { last = s; clock.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
    raf = requestAnimationFrame(tick);
  };
  var callStop = function () { cancelAnimationFrame(raf); raf = 0; };
  var callGo = function () {
    callStop();
    if (reduce) { open(0.4); return; }
    start = performance.now(); wordAt = -1;
    raf = requestAnimationFrame(tick);
  };

  /* Activity: each day with a call fills a little after the one before */
  var act = phone.querySelector('.scr--act');
  act.querySelectorAll('.ac__days li:not(.is-gap)').forEach(function (li, i) { li.style.setProperty('--d', (0.55 + i * 0.07).toFixed(2) + 's'); });
  act.querySelectorAll('.ac__calls li').forEach(function (li, i) { li.style.setProperty('--d', (1.9 + i * 0.12).toFixed(2) + 's'); });
  var actGo = function () {
    if (reduce) return;
    act.classList.add('is-from');
    void act.offsetWidth;
    act.classList.remove('is-from');
  };

  /* One screen at a time; the new one pushes the old one out. Others go back to the right without being seen. */
  var place = function (s, cls) {
    s.style.transition = 'none';
    s.classList.remove('is-on', 'was-on');
    void s.offsetWidth;
    s.style.transition = '';
    if (cls) s.classList.add(cls);
  };
  var buzz = 0;
  var play = function () {
    clearTimeout(buzz);
    phone.classList.remove('is-ringing');
    if (now === 0 && seen) callGo(); else callStop();
    if (!seen || reduce) return;
    if (now === 1) buzz = setTimeout(function () { phone.classList.add('is-ringing'); }, 650);
    if (now === 2) actGo();
  };
  var show = function (i) {
    if (i === now) return;
    screens.forEach(function (s, k) {
      if (k === now) { s.classList.remove('is-on'); s.classList.add('was-on'); }
      else if (k === i) { place(s); s.classList.add('is-on'); }
      else place(s);
    });
    now = i;
    play();
  };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      var on = entries[entries.length - 1].isIntersecting;
      if (on === seen) return;
      seen = on;
      if (seen) play(); else { callStop(); clearTimeout(buzz); phone.classList.remove('is-ringing'); }
    }, { threshold: 0.3 }).observe(phone);
  }
  if (reduce) open(0.4);

  window.RustyPhones = { show: show };
})();
