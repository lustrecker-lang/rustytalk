(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Theme: the head script already set data-theme. This keeps the toggle,
     the browser bar colour, and the saved choice in sync. */
  var toggle = document.querySelector('.theme-toggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#0f0d0b' : '#f6f2eb');
    if (toggle) toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
  function savedTheme() {
    try { return localStorage.getItem('theme'); } catch (e) { return null; }
  }

  applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      /* The new look opens in a circle from the switch; older browsers fade colours across. */
      if (!reduce && document.startViewTransition) {
        var box = toggle.getBoundingClientRect();
        root.style.setProperty('--tx', (box.left + box.width / 2) + 'px');
        root.style.setProperty('--ty', (box.top + box.height / 2) + 'px');
        root.classList.add('theme-wipe');
        var wipe = document.startViewTransition(function () { applyTheme(next); });
        wipe.finished.then(function () { root.classList.remove('theme-wipe'); });
        try { localStorage.setItem('theme', next); } catch (e) {}
        return;
      }
      if (!reduce) {
        root.classList.add('theme-fade');
        setTimeout(function () { root.classList.remove('theme-fade'); }, 600);
      }
      applyTheme(next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }
  /* Follow system changes until the visitor picks a theme themselves. */
  if (systemDark.addEventListener) {
    systemDark.addEventListener('change', function (e) {
      if (!savedTheme()) applyTheme(e.matches ? 'dark' : 'light');
    });
  }

  /* Stories carousel: arrows scroll one card; disabled at either end. */
  var track = document.getElementById('story-track');
  var arrows = document.querySelectorAll('.arrow');
  if (track) {
    var step = function () {
      var card = track.querySelector('.card');
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return card ? card.getBoundingClientRect().width + gap : track.clientWidth;
    };
    var updateArrows = function () {
      var max = track.scrollWidth - track.clientWidth - 1;
      arrows.forEach(function (a) {
        a.disabled = a.dataset.dir === '-1' ? track.scrollLeft <= 0 : track.scrollLeft >= max;
      });
    };
    arrows.forEach(function (a) {
      a.addEventListener('click', function () {
        track.scrollBy({ left: Number(a.dataset.dir) * step(), behavior: reduce ? 'auto' : 'smooth' });
      });
    });
    /* Page dots (phones): one per card, the nearest one lit. */
    var dotsBox = document.getElementById('story-dots');
    var cards = track.querySelectorAll('.card');
    var dots = [];
    if (dotsBox) {
      cards.forEach(function () { dots.push(dotsBox.appendChild(document.createElement('i'))); });
    }
    var updateDots = function () {
      if (!dots.length) return;
      var max = track.scrollWidth - track.clientWidth;
      var on = max > 0 && track.scrollLeft >= max - 2 ? dots.length - 1 : Math.round(track.scrollLeft / step());
      dots.forEach(function (d, i) { d.classList.toggle('is-on', i === on); });
    };
    var onTrack = function () { updateArrows(); updateDots(); };
    track.addEventListener('scroll', onTrack, { passive: true });
    window.addEventListener('resize', onTrack);
    onTrack();
  }

  /* Phones: the bar at the bottom shows once the page has covered the hero, and steps aside for the last button. (The hero stays put under the page, so its own button never counts as gone: scrolling decides.) */
  var dock = document.getElementById('dock');
  if (dock && 'IntersectionObserver' in window) {
    var seen = new Set();
    var dockLink = dock.querySelector('a');
    var dockUp = null;
    var setDock = function () {
      var up = seen.size === 0 && window.scrollY > window.innerHeight * 0.7;
      if (up === dockUp) return;
      dockUp = up;
      dock.classList.toggle('is-up', up);
      if (dockLink) dockLink.tabIndex = up ? 0 : -1;
    };
    var dio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target);
      });
      setDock();
    });
    document.querySelectorAll('#closing-cta').forEach(function (c) { dio.observe(c); });
    window.addEventListener('scroll', setDock, { passive: true });
  }

  /* Scroll effects, all in one frame loop:
     - hero: --p goes 0 → 1 over the first screen, so the photo blurs and dims as the page covers it;
     - zoom: --q grows the middle photo to full screen, --c brings in its words;
     - full-width photos drift a little slower than the page (--y). */
  var hero = document.getElementById('hero');
  var zoom = document.querySelector('.zoom');
  var stage = zoom && zoom.querySelector('.zoom__stage');
  var zgrid = zoom && zoom.querySelector('.zoom__grid');
  var slot = zoom && zoom.querySelector('.zoom__slot');
  var drifting = document.querySelectorAll('.payoff__media img, .closing__media img');
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* Where the middle slot sits inside the stage, from layout (not transforms). */
  function measureZoom() {
    if (!stage || !slot || !zgrid) return;
    var top = zgrid.offsetTop + slot.offsetTop;
    var left = zgrid.offsetLeft + slot.offsetLeft;
    zoom.style.setProperty('--t', top + 'px');
    zoom.style.setProperty('--l', left + 'px');
    zoom.style.setProperty('--r', (stage.clientWidth - left - slot.offsetWidth) + 'px');
    zoom.style.setProperty('--b', (stage.clientHeight - top - slot.offsetHeight) + 'px');
  }

  var ticking = false;
  var lastP = -1;
  function frame() {
    ticking = false;
    var vh = window.innerHeight;
    if (hero) {
      var p = clamp01(window.scrollY / vh);
      if (Math.abs(p - lastP) > 0.001) { hero.style.setProperty('--p', p.toFixed(3)); lastP = p; }
    }
    if (zoom) {
      var zr = zoom.getBoundingClientRect();
      if (zr.bottom > 0 && zr.top < vh) {
        var total = zr.height - vh;
        var raw = total > 0 ? clamp01(-zr.top / total) : 1;
        zoom.style.setProperty('--q', easeInOut(clamp01((raw - 0.08) / 0.58)).toFixed(4));
        zoom.style.setProperty('--c', clamp01((raw - 0.62) / 0.24).toFixed(3));
      }
    }
    drifting.forEach(function (img) {
      var r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      img.style.setProperty('--y', ((r.top + r.height / 2 - vh / 2) * -0.12).toFixed(1));
    });
  }
  function onScrollFx() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  if (!reduce) {
    measureZoom();
    window.addEventListener('scroll', onScrollFx, { passive: true });
    window.addEventListener('resize', function () { measureZoom(); onScrollFx(); });
    window.addEventListener('load', function () { measureZoom(); onScrollFx(); });
    frame();
  }

  /* Features: one item open at a time, its photo on the right. Moves on by itself every
     few seconds while on screen, until the visitor picks one. */
  var fItems = document.querySelectorAll('.fi');
  var fPics = document.querySelectorAll('.feats__media img, .feats__shot img');
  var fShot = document.querySelector('.feats__shot');
  if (fItems.length) {
    var fNow = 0, fTimer = null, fPicked = false, fSeen = false;
    var showFeat = function (i) {
      fNow = i;
      fItems.forEach(function (li, k) {
        li.classList.toggle('is-on', k === i);
        li.querySelector('.fi__head').setAttribute('aria-expanded', k === i ? 'true' : 'false');
      });
      var hasScreen = false;
      fPics.forEach(function (img) {
        var on = Number(img.getAttribute('data-i')) === i;
        img.classList.toggle('is-on', on);
        if (on && fShot && fShot.contains(img)) hasScreen = true;
      });
      if (fShot) fShot.classList.toggle('is-off', !hasScreen);
    };
    var stopFeat = function () { clearInterval(fTimer); fTimer = null; };
    var runFeat = function () {
      if (fTimer || fPicked || reduce || !fSeen) return;
      fTimer = setInterval(function () { showFeat((fNow + 1) % fItems.length); }, 5000);
    };
    fItems.forEach(function (li, i) {
      li.querySelector('.fi__head').addEventListener('click', function () { fPicked = true; stopFeat(); showFeat(i); });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        fSeen = entries[0].isIntersecting;
        if (fSeen) runFeat(); else stopFeat();
      }, { threshold: 0.4 }).observe(document.querySelector('.feats'));
    }
  }

  /* Headlines on the home page: wrap each word so it can rise out of its line (styles.css, ".split").
     The headline keeps its full text as a label for screen readers. */
  function splitHeadline(h) {
    var label = '';
    var n = 0;
    var last = null;   // the last wrapped piece
    var gap = true;    // was there a space since it?
    var wrap = function (node) {
      var outer = document.createElement('span');
      var inner = document.createElement('span');
      outer.className = 'w';
      inner.style.setProperty('--w', n++);
      inner.appendChild(node);
      outer.appendChild(inner);
      last = inner;
      gap = false;
      return outer;
    };
    Array.prototype.slice.call(h.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        label += node.nodeValue;
        var frag = document.createDocumentFragment();
        node.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); gap = true; }
          else if (!gap && last) last.appendChild(document.createTextNode(part)); // "Rusty" + "." stay together
          else frag.appendChild(wrap(document.createTextNode(part)));
        });
        h.replaceChild(frag, node);
      } else if (node.nodeType === 1 && node.nodeName === 'BR') {
        label += ' ';
        gap = true;
      } else if (node.nodeType === 1) {
        label += node.getAttribute('alt') || node.textContent || '';
        var mark = document.createComment('');
        h.replaceChild(mark, node);
        h.replaceChild(wrap(node), mark);
      }
    });
    h.setAttribute('aria-label', label.replace(/\s+/g, ' ').trim());
    h.classList.remove('reveal');
    h.classList.add('split');
  }
  if (!reduce && document.body.classList.contains('home')) {
    document.querySelectorAll('main h1, main h2').forEach(function (h) {
      if (!h.closest('.zoom')) splitHeadline(h);
    });
  }

  /* Scroll reveal: elements with .reveal fade up once. Children of [data-stagger] follow one by one. */
  var revealTargets = document.querySelectorAll('.reveal, .split, [data-stagger]');
  document.querySelectorAll('[data-stagger]').forEach(function (group) {
    Array.prototype.forEach.call(group.children, function (child, i) {
      child.style.setProperty('--i', i);
    });
  });
  function revealIn(el) {
    el.classList.add('is-in');
    if (el.classList.contains('reveal')) {
      /* Once the move finishes, drop the reveal styles so hover effects aren't delayed. */
      el.addEventListener('transitionend', function done(ev) {
        if (ev.target !== el || ev.propertyName !== 'transform') return;
        el.removeEventListener('transitionend', done);
        el.classList.remove('reveal', 'reveal--scale', 'is-in');
      });
    }
  }
  if (reduce || !('IntersectionObserver' in window)) {
    revealTargets.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          revealIn(e.target);
          rio.unobserve(e.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach(function (el) { rio.observe(el); });
  }

  /* Header: clear over the home page's photo, cream elsewhere; hides while scrolling down,
     comes back on the way up. The Menu button unrolls the menu over a blurred page. */
  var head = document.getElementById('site-head');
  if (head) {
    var isHome = document.body.classList.contains('home');
    var menuBtn = head.querySelector('.menu-btn');
    var menu = document.getElementById('menu');
    var scrim = head.querySelector('.menu-scrim');
    var lastY = window.scrollY;
    var headTick = false;
    var menuOpen = function () { return head.classList.contains('is-menu'); };
    var updateHead = function () {
      headTick = false;
      var y = window.scrollY;
      head.classList.toggle('is-clear', isHome && y < 40 && !menuOpen());
      if (!menuOpen()) {
        if (y < 140) head.classList.remove('is-hidden');
        else if (y > lastY + 4) head.classList.add('is-hidden');
        else if (y < lastY - 4) head.classList.remove('is-hidden');
      }
      lastY = y;
    };
    window.addEventListener('scroll', function () {
      if (!headTick) { headTick = true; requestAnimationFrame(updateHead); }
    }, { passive: true });
    updateHead();

    /* Underline the link of the part of the page you're in. */
    var spyLinks = {};
    head.querySelectorAll('.site-head__links a').forEach(function (a) {
      var id = (a.getAttribute('href') || '').split('#')[1];
      if (id && document.getElementById(id)) spyLinks[id] = a;
    });
    if (isHome && 'IntersectionObserver' in window) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (spyLinks[e.target.id]) spyLinks[e.target.id].classList.toggle('is-current', e.isIntersecting);
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      Object.keys(spyLinks).forEach(function (id) { spy.observe(document.getElementById(id)); });
    }

    if (menuBtn && menu) {
      menu.querySelectorAll('.menu__col li').forEach(function (li, i) { li.style.setProperty('--i', i); });
      var setMenu = function (open) {
        head.classList.toggle('is-menu', open);
        head.classList.remove('is-hidden');
        root.classList.toggle('menu-open', open);
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        menu.inert = !open;
        updateHead();
        if (open) {
          var first = menu.querySelector('a');
          if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 60);
        }
      };
      menuBtn.addEventListener('click', function () { setMenu(!menuOpen()); });
      if (scrim) scrim.addEventListener('click', function () { setMenu(false); });
      menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && menuOpen()) { setMenu(false); menuBtn.focus(); }
      });
    }
  }

  /* Photos: if a file doesn't load, show the plain tile instead of a broken image. */
  document.querySelectorAll('.photo img').forEach(function (img) {
    function missing() { img.parentElement.classList.add('is-missing'); }
    if (img.complete && img.naturalWidth === 0) missing();
    else img.addEventListener('error', missing);
  });

  /* The example call: a play button, once there is a recording (data-audio in how.html). While it plays,
     each line lights up at the second it starts (data-at). */
  var call = document.getElementById('call');
  var player = call && call.querySelector('.player');
  if (player && call.getAttribute('data-audio')) {
    var audio = new Audio();
    var playBtn = player.querySelector('.player__btn');
    var playLabel = player.querySelector('.player__label');
    var playTime = player.querySelector('.player__time');
    var bar = player.querySelector('.player__bar');
    var lines = call.querySelectorAll('.say');
    var clock = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
    var showCall = function () {
      var t = audio.currentTime;
      var left = audio.duration - t;
      if (isFinite(left)) { playTime.textContent = clock(left); bar.style.setProperty('--played', (t / audio.duration).toFixed(4)); }
      lines.forEach(function (li) { li.classList.toggle('is-said', t >= Number(li.getAttribute('data-at'))); });
    };
    var playing = function (on) {
      call.classList.toggle('is-playing', on);
      playLabel.textContent = on ? 'Listening' : audio.currentTime > 0 && !audio.ended ? 'Carry on' : 'Tap to listen';
      playBtn.setAttribute('aria-label', on ? 'Pause the call' : 'Listen to the call');
    };
    audio.preload = 'metadata';
    audio.addEventListener('loadedmetadata', function () { player.hidden = false; showCall(); });
    audio.addEventListener('timeupdate', showCall);
    audio.addEventListener('play', function () { call.classList.add('is-started'); showCall(); playing(true); });
    audio.addEventListener('pause', function () { playing(false); });
    audio.addEventListener('ended', function () { call.classList.remove('is-started'); audio.currentTime = 0; playLabel.textContent = 'Listen again'; });
    playBtn.addEventListener('click', function () { if (audio.paused) audio.play().catch(function () {}); else audio.pause(); });
    audio.src = call.getAttribute('data-audio');
  }

  /* The i in the pricing table: a tap opens it, a tap anywhere else or Escape closes it. */
  var tips = document.querySelectorAll('.tip');
  if (tips.length) {
    var openTip = function (which) {
      tips.forEach(function (t) {
        t.classList.toggle('is-open', t === which);
        t.querySelector('.tip__btn').setAttribute('aria-expanded', t === which ? 'true' : 'false');
      });
    };
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('.tip__btn');
      var tip = btn && btn.parentElement;
      openTip(tip && !tip.classList.contains('is-open') ? tip : null);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') openTip(null); });
  }
})();

/* The waiting list: a card that opens over whatever page you're on, from every link to #waitlist. Written here once,
   so the pages don't each carry a copy. A link can fill something in: data-language="other", data-phone="Android". */
(function () {
  var box = document.createElement('dialog');
  if (!box.showModal) { /* a very old browser: write to us instead */
    document.querySelectorAll('a[href="#waitlist"]').forEach(function (a) { a.href = 'mailto:support@rusty.talk?subject=Waiting%20list'; });
    return;
  }
  box.className = 'wl';
  box.setAttribute('aria-labelledby', 'wl-title');
  box.innerHTML =
    '<div class="wl__in">' +
      '<button class="wl__close" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' +
      '<div class="wl__head"><h2 id="wl-title" tabindex="-1">We open a few places at a time.</h2>' +
      '<p>Leave your email, and we’ll write when there’s one for you.</p></div>' +
      '<form class="form" data-lead="waitlist" novalidate>' +
        '<div class="form__body">' +
          '<label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" inputmode="email" maxlength="200" required placeholder="you@example.com"></label>' +
          '<div class="form__row">' +
            '<label class="field"><span>Language you want</span><span class="field__select"><select name="language" required>' +
              '<option value="Russian">Russian</option><option value="German">German</option><option value="Mandarin">Mandarin</option><option value="other">Another language</option>' +
            '</select></span></label>' +
            '<label class="field"><span>Your phone</span><span class="field__select"><select name="phone" required>' +
              '<option value="">Choose one</option><option value="iPhone">iPhone</option><option value="Android">Android</option>' +
            '</select></span></label>' +
          '</div>' +
          '<label class="field" data-other hidden><span>Which one?</span><input type="text" name="otherLanguage" maxlength="60" placeholder="Spanish, Arabic, Japanese…"></label>' +
          '<label class="form__hp" aria-hidden="true">Leave this empty<input type="text" name="hp" tabindex="-1" autocomplete="off"></label>' +
          '<div class="form__foot"><button class="btn" type="submit">Join the waiting list</button>' +
          '<p class="form__note">We’ll only use it to write to you about your place. <a href="privacy.html">Privacy policy</a></p></div>' +
          '<p class="form__error" role="alert" hidden></p>' +
        '</div>' +
        '<div class="form__done" tabindex="-1"><svg class="form__tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><h3>You’re on the list.</h3><p>We’ll write when there’s a place for you.</p></div>' +
      '</form>' +
    '</div>';
  document.body.appendChild(box);

  var root = document.documentElement;
  var form = box.querySelector('form');
  var closing = null;
  function open(link) {
    clearTimeout(closing);
    ['language', 'phone'].forEach(function (k) {
      var v = link && link.getAttribute('data-' + k);
      if (!v) return;
      form.elements[k].value = v;
      form.elements[k].dispatchEvent(new Event('change'));
    });
    if (!box.open) box.showModal();
    root.classList.add('menu-open'); /* the page behind stays still */
    /* With a mouse, straight into the email. On a phone the keyboard would jump up over the card, so it waits for a tap. */
    var first = window.matchMedia('(hover: hover) and (pointer: fine)').matches && !form.classList.contains('is-done') ? form.elements.email : box.querySelector('#wl-title');
    first.focus({ preventScroll: true });
    requestAnimationFrame(function () { box.classList.add('is-open'); });
  }
  function close() {
    box.classList.remove('is-open');
    root.classList.remove('menu-open');
    clearTimeout(closing);
    closing = setTimeout(function () { box.close(); }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href$="#waitlist"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    open(a);
  });
  box.querySelector('.wl__close').addEventListener('click', close);
  box.addEventListener('cancel', function (e) { if (e.target === box) { e.preventDefault(); close(); } });
  box.addEventListener('close', function () { box.classList.remove('is-open'); root.classList.remove('menu-open'); });
  /* A press that starts and ends outside the card closes it (selecting text and letting go outside doesn't). */
  var outside = false;
  box.addEventListener('pointerdown', function (e) { outside = e.target === box; });
  box.addEventListener('click', function (e) { if (outside && e.target === box) close(); });

  /* rusty.talk/#waitlist opens it too. */
  function fromAddress() {
    if (location.hash !== '#waitlist') return;
    history.replaceState(null, '', location.pathname + location.search);
    open();
  }
  window.addEventListener('hashchange', fromAddress);
  if (document.readyState === 'complete') fromAddress(); else window.addEventListener('load', fromAddress);
})();

/* Forms that send us something (the waiting list, an affiliate application, a message): posted to the
   server, which keeps them for us to read. Nothing is sent until the visitor presses the button. */
(function () {
  var ENDPOINT = 'https://europe-west1-acquired-app.cloudfunctions.net/lead';
  /* Cloudflare Turnstile keeps robots out. This is the public key; the secret one is on the server. On localhost
     it's Cloudflare's own test key, which always says yes. */
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var SITE_KEY = LOCAL ? '1x00000000000000000000BB' : '0x4AAAAAAGsQnla4k2AIkXPq';
  var forms = document.querySelectorAll('form[data-lead]');
  if (!forms.length || !window.fetch || !window.FormData) return;
  var SORRY = {
    email: 'That email doesn’t look right. Could you check it?',
    missing: 'Please fill in the fields that aren’t marked optional.',
    limit: 'That’s a lot from one place today. Please write to support@rusty.talk instead.',
    check: 'We couldn’t check that you’re a person. Please try again, or write to support@rusty.talk.'
  };
  var FAILED = 'That didn’t go through. Please try again, or write to support@rusty.talk.';

  /* Where the visitor came from, if the link said so (utm_source and friends). */
  function campaign() {
    var out = {};
    try {
      new URLSearchParams(location.search).forEach(function (v, k) {
        var m = /^utm_(source|medium|campaign)$/.exec(k);
        if (m && v) out[m[1]] = v.slice(0, 100);
      });
    } catch (e) {}
    return out;
  }

  /* Turnstile is fetched when someone starts filling in a form, so a visit that only reads never loads it. */
  var turnstile;
  function loadTurnstile() {
    if (!turnstile) {
      turnstile = new Promise(function (ok, no) {
        var s = document.createElement('script');
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        s.async = true;
        s.onload = function () { if (window.turnstile) ok(window.turnstile); else no(new Error('check')); };
        s.onerror = function () { turnstile = null; s.remove(); no(new Error('check')); };
        document.head.appendChild(s);
      });
      turnstile.catch(function () {});
    }
    return turnstile;
  }

  /* One token per send: they work once. Nearly everyone is checked without seeing anything; when Cloudflare isn't
     sure it shows a box to tick, and then we wait for them. */
  function checker(form) {
    var box = document.createElement('div');
    box.className = 'form__check';
    form.querySelector('.form__foot').before(box);
    var id = null;
    var waiting = null;
    var tell = function () {};
    function settle(token) {
      if (!waiting) return;
      clearTimeout(waiting.timer);
      var w = waiting;
      waiting = null;
      if (token) w.ok(token); else w.no(new Error('check'));
    }
    /* onAsk(true) when the box shows and they have to tick it, onAsk(false) once they have. */
    return function (onAsk) {
      tell = onAsk;
      return loadTurnstile().then(function (t) {
        return new Promise(function (ok, no) {
          waiting = { ok: ok, no: no, timer: setTimeout(function () { settle(''); }, 15000) };
          if (id === null) {
            id = t.render(box, {
              sitekey: SITE_KEY,
              action: form.getAttribute('data-lead'),
              execution: 'execute',
              appearance: 'interaction-only',
              'response-field': false,
              theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
              callback: settle,
              'error-callback': function () { settle(''); return true; },
              'timeout-callback': function () { settle(''); },
              'before-interactive-callback': function () { if (waiting) clearTimeout(waiting.timer); box.classList.add('is-asking'); tell(true); },
              'after-interactive-callback': function () { box.classList.remove('is-asking'); tell(false); }
            });
          } else {
            t.reset(id);
          }
          t.execute(id);
        });
      });
    };
  }

  forms.forEach(function (form) {
    var error = form.querySelector('.form__error');
    var getToken = checker(form);
    form.addEventListener('input', loadTurnstile, { once: true });
    var done = form.querySelector('.form__done');
    /* "Another language" opens a field to name it. */
    var pick = form.querySelector('select[name="language"]');
    var other = form.querySelector('[data-other]');
    if (pick && other) {
      var sync = function () { other.hidden = pick.value !== 'other'; };
      pick.addEventListener('change', sync);
      sync();
    }
    /* On a phone we can guess which one it is; they can still change it. */
    var phone = form.querySelector('select[name="phone"]');
    if (phone) phone.value = /Android/i.test(navigator.userAgent) ? 'Android' : /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'iPhone' : '';
    /* What the button says while it works; '' puts its own words back. It keeps its width, so nothing jumps. */
    var button = form.querySelector('button[type="submit"]');
    var words = button.innerHTML;
    function busy(text) {
      if (!text) {
        button.innerHTML = words;
        button.style.minWidth = '';
        button.removeAttribute('aria-busy');
        return;
      }
      if (!button.style.minWidth) button.style.minWidth = button.offsetWidth + 'px';
      button.setAttribute('aria-busy', 'true');
      button.innerHTML = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span role="status"></span>';
      button.lastChild.textContent = text;
    }
    function fail(code) {
      error.textContent = SORRY[code] || FAILED;
      error.hidden = false;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.classList.contains('is-sending')) return;
      error.hidden = true;
      var lead = { kind: form.getAttribute('data-lead'), page: location.pathname, referrer: (document.referrer || '').slice(0, 300), campaign: campaign(), locale: navigator.language || '', fields: {} };
      new FormData(form).forEach(function (v, k) {
        v = String(v).trim();
        if (k === 'name' || k === 'email' || k === 'message' || k === 'hp') lead[k] = v;
        else if (v) lead.fields[k] = v;
      });
      if (other && other.hidden) delete lead.fields.otherLanguage;
      var missing = Array.prototype.some.call(form.querySelectorAll('[required]'), function (el) { return !el.closest('[hidden]') && !el.value.trim(); });
      if (missing) { fail('missing'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email || '')) { fail('email'); return; }
      form.classList.add('is-sending');
      busy('Sending…');
      getToken(function (asking) { busy(asking ? 'Tick the box above' : 'Sending…'); })
        .then(function (token) {
          lead.check = token;
          return fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) });
        })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok || !j.ok) throw new Error(j.error || 'failed');
          });
        })
        .then(function () {
          form.classList.add('is-done');
          if (phone && phone.value === 'Android') done.querySelector('p').textContent = 'Rusty is only on iPhone for now. If that changes, we’ll write to you.';
          if (done) done.focus({ preventScroll: true });
        })
        .catch(function (err) { fail(err && err.message); })
        .then(function () { form.classList.remove('is-sending'); busy(''); });
    });
  });
})();

/* People cards (the team, the language experts): the plus opens a person's story over their photo, one at a time. */
(function () {
  var cards = document.querySelectorAll('.person');
  function set(card, open) {
    card.classList.toggle('is-open', open);
    card.querySelector('.person__more').setAttribute('aria-expanded', open ? 'true' : 'false');
    card.querySelector('.person__bio').inert = !open;
  }
  cards.forEach(function (card) {
    /* The name and the line lead the story too, so they're written once in the page and copied here. */
    var bio = card.querySelector('.person__bio');
    var name = document.createElement('h3');
    name.textContent = card.querySelector('.person__name').textContent;
    var line = document.createElement('p');
    line.className = 'person__line';
    line.textContent = card.querySelector('.person__line').textContent;
    bio.insertBefore(line, bio.firstChild);
    bio.insertBefore(name, line);
    card.querySelector('.person__more').addEventListener('click', function () {
      var open = !card.classList.contains('is-open');
      cards.forEach(function (other) { set(other, other === card && open); });
    });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && card.classList.contains('is-open')) {
        set(card, false);
        card.querySelector('.person__more').focus();
      }
    });
  });
})();

/* How Rusty adapts: pick one, and its example and the phone change with it. */
(function () {
  var pick = document.querySelector('.pick');
  if (!pick) return;
  function show() {
    var on = pick.querySelector('input:checked');
    pick.style.setProperty('--at', Array.prototype.indexOf.call(pick.querySelectorAll('input'), on));
    document.querySelectorAll('#knows [data-trait]').forEach(function (s) { s.classList.toggle('is-on', s.getAttribute('data-trait') === on.value); });
  }
  pick.addEventListener('change', show);
  show(); /* a browser going back keeps what was picked */
})();

/* Works with how you already learn: pick an app, and see the two together. Arrow keys move between them. */
(function () {
  var tabs = document.querySelectorAll('.pairing [role="tab"]');
  if (!tabs.length) return;
  /* The week, drawn from the days: the app on top, Rusty underneath. */
  document.querySelectorAll('.week').forEach(function (week) {
    var app = week.getAttribute('data-app').split(','), rusty = week.getAttribute('data-rusty').split(',');
    var n = 0;
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach(function (letter, day) {
      var col = document.createElement('div');
      var name = document.createElement('b');
      name.textContent = letter;
      col.appendChild(name);
      [[app, week.getAttribute('data-icon')], [rusty, 'art/touch-icon.png']].forEach(function (row) {
        var there = row[0].indexOf(String(day)) >= 0;
        var cell = document.createElement(there ? 'img' : 'i');
        if (there) { cell.src = row[1]; cell.alt = ''; cell.width = cell.height = 120; cell.style.setProperty('--n', n++); }
        col.appendChild(cell);
      });
      week.appendChild(col);
    });
  });
  function pick(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).classList.toggle('is-on', on);
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pick(t); });
    t.addEventListener('keydown', function (e) {
      var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      pick(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
})();

/* Ten minutes a day: the photo melts into the next place, and the words say which one. Only while it's on screen. */
(function () {
  var pics = document.querySelectorAll('.ten .closing__media img');
  var words = document.querySelectorAll('.ten__where span');
  if (pics.length < 2 || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var now = 0, timer = null;
  function next() {
    var to = (now + 1) % pics.length;
    if (!pics[to].complete || !pics[to].naturalWidth) return; /* not here yet: stay a little longer */
    pics.forEach(function (p, i) { p.classList.toggle('was-on', i === now); p.classList.toggle('is-on', i === to); });
    words.forEach(function (w, i) { w.classList.toggle('is-on', i === to); });
    now = to;
  }
  new IntersectionObserver(function (entries) {
    clearInterval(timer);
    if (entries[0].isIntersecting) {
      pics.forEach(function (p) { p.loading = 'eager'; });
      timer = setInterval(next, 5600);
    }
  }, { threshold: 0.25 }).observe(document.querySelector('.ten'));
})();

/* The flags: their own drawings, with every point of them moved by one slow wave, so they stay flat and sharp.
   They start still and move only while on screen. When they first arrive, each says hello once, one after another. */
(function () {
  var list = document.querySelector('.langs__grid');
  if (!list || !window.fetch || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var flags = [], seen = false, raf = 0, last = 0;

  var load = function (box, n) {
    fetch(box.getAttribute('data-flag')).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (text) {
      /* names inside a drawing (its clip shapes) get a number, so two drawings never share one */
      text = text.replace(/\bid="([^"]+)"/g, 'id="f' + n + '-$1"').replace(/url\(#([^)]+)\)/g, 'url(#f' + n + '-$1)');
      var svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
      if (svg.nodeName !== 'svg') return;
      var view = svg.getAttribute('viewBox').split(/[ ,]+/).map(Number);
      var paths = [].map.call(svg.querySelectorAll('path'), function (p) {
        return { el: null, parts: p.getAttribute('d').match(/[a-z]|-?\d*\.?\d+/gi).map(function (v) { return isNaN(v) ? v : Number(v); }) };
      });
      svg.setAttribute('aria-hidden', 'true');
      svg = document.importNode(svg, true);
      [].forEach.call(svg.querySelectorAll('path'), function (p, i) { paths[i].el = p; });
      box.replaceChildren(svg);
      var flag = { paths: paths, x: view[0], w: view[2], size: 0, want: 1, at: n * 0.9 };
      var link = box.closest('.lang');
      link.addEventListener('pointerenter', function () { flag.want = 1.9; });
      link.addEventListener('pointerleave', function () { flag.want = 1; });
      flags.push(flag);
    }).catch(function () {}); /* the still picture stays */
  };

  var draw = function (now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    flags.forEach(function (f) {
      f.size += (f.want - f.size) * Math.min(1, dt * 2.2);
      f.at += dt * (0.95 + 0.35 * f.size);
      f.paths.forEach(function (p) {
        var out = '', x = null;
        p.parts.forEach(function (v) {
          if (typeof v === 'string') { out += v; return; }
          if (x === null) { x = v; return; }
          /* held at the pole on the left, freer towards the right */
          var u = (x - f.x) / f.w, reach = f.size * f.w * 0.021 * (0.25 + u);
          out += (x + Math.cos(u * 6.6 - f.at) * reach * 0.22).toFixed(1) + ' ' + (v + Math.sin(u * 6.6 - f.at) * reach).toFixed(1) + ' ';
          x = null;
        });
        p.el.setAttribute('d', out);
      });
    });
    raf = requestAnimationFrame(draw);
  };

  new IntersectionObserver(function (entries) {
    var on = entries[entries.length - 1].isIntersecting;
    if (on && !seen) { seen = true; [].forEach.call(list.querySelectorAll('[data-flag]'), load); }
    cancelAnimationFrame(raf);
    if (on) { last = performance.now(); raf = requestAnimationFrame(draw); }
  }, { rootMargin: '80px' }).observe(list);

  var hello = new IntersectionObserver(function (entries) {
    if (!entries[entries.length - 1].isIntersecting) return;
    hello.disconnect();
    list.querySelectorAll('.lang').forEach(function (l, i) {
      setTimeout(function () { l.classList.add('is-hello'); }, 1300 + i * 750);
      setTimeout(function () { l.classList.remove('is-hello'); }, 3300 + i * 750);
    });
  }, { threshold: 0.7 });
  hello.observe(list);
})();

/* Who it's for: slide along the scale, tap a level or use the arrow keys. The green fills up to the knob and the big
   letters roll with it. The first time it's seen it walks from A1 to B2 by itself, until somebody touches it. */
(function () {
  var dial = document.querySelector('.gauge__dial');
  if (!dial) return;
  var svg = dial.querySelector('svg'), knob = dial.querySelector('.gauge__knob'), fill = dial.querySelector('.gauge__fill');
  var roll = dial.querySelector('.gauge__roll'), inputs = dial.querySelectorAll('input'), says = document.querySelectorAll('.say-at');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STEP = 180 / 7, FROM = 149.75, TO = 55.96; /* degrees: one level, and where the green starts and ends */
  var at = 0, want = 1, raf = 0, last = 0, held = false, timer = 0;

  var draw = function () {
    var deg = 180 - (at + 0.5) * STEP, rad = deg * Math.PI / 180;
    knob.setAttribute('cx', (300 + 240 * Math.cos(rad)).toFixed(2));
    knob.setAttribute('cy', (300 - 240 * Math.sin(rad)).toFixed(2));
    var full = Math.max(0, Math.min(1, (FROM - deg) / (FROM - TO)));
    fill.style.strokeDashoffset = (100 - full * 100).toFixed(2);
    fill.style.opacity = full > 0 ? 1 : 0;
    roll.style.transform = 'translateY(' + (-at / 7 * 100).toFixed(3) + '%)';
  };
  var tick = function (now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    at += (want - at) * (1 - Math.exp(-dt * (held ? 18 : 5.5)));
    if (Math.abs(want - at) < 0.001) { at = want; raf = 0; } else raf = requestAnimationFrame(tick);
    draw();
  };
  var go = function (to) {
    want = to;
    if (still) { at = to; draw(); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  };
  var pick = function (k) {
    inputs[k].checked = true;
    var level = String(Math.min(k, 5)); /* C1 and C2 say the same */
    says.forEach(function (s) { s.classList.toggle('is-on', s.getAttribute('data-level') === level); });
  };
  var stop = function () { clearTimeout(timer); timer = -1; };

  dial.addEventListener('change', function (e) { stop(); var k = Number(e.target.value); pick(k); go(k); });

  /* Sliding: where the finger is around the circle */
  var where = function (e) {
    var b = svg.getBoundingClientRect(), s = 660 / b.width;
    var x = (e.clientX - b.left) * s - 330, y = 324 - (e.clientY - b.top) * s;
    var deg = Math.atan2(Math.max(y, 0), x) * 180 / Math.PI;
    return { k: Math.max(0, Math.min(6, (180 - deg) / STEP - 0.5)), r: Math.sqrt(x * x + y * y) };
  };
  svg.addEventListener('pointerdown', function (e) {
    var w = where(e);
    if (w.r < 190 || w.r > 290) return;
    stop(); held = true; dial.classList.add('is-held');
    try { svg.setPointerCapture(e.pointerId); } catch (x) {}
    pick(Math.round(w.k)); go(w.k);
  });
  svg.addEventListener('pointermove', function (e) { if (held) { var w = where(e); pick(Math.round(w.k)); go(w.k); } });
  ['pointerup', 'pointercancel'].forEach(function (n) {
    svg.addEventListener(n, function () { if (!held) return; held = false; dial.classList.remove('is-held'); go(Math.round(want)); });
  });

  if (still || !('IntersectionObserver' in window)) { at = 1; draw(); return; }
  draw();
  var io = new IntersectionObserver(function (entries) {
    if (!entries[entries.length - 1].isIntersecting) return;
    io.disconnect();
    if (timer) return;
    var walk = function (k) { pick(k); go(k); if (k < 4) timer = setTimeout(walk, k === 3 ? 3800 : 3000, k + 1); };
    timer = setTimeout(walk, 500, 1);
  }, { threshold: 0.6 });
  io.observe(dial);
})();
