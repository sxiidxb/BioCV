/* =====================================================================
   Sai Satvik Ponugupati — Portfolio interactions
   Vanilla JS: print/PDF export, mobile nav, scroll-spy, photo lightbox,
   copy-email, back-to-top, highlight player + soundtrack playlist.
   ===================================================================== */
(function () {
  'use strict';

  var PRINT_TITLE = 'Sai Satvik Ponugupati - Goalkeeper CV - FC Madenat (UAE)';
  var EMAIL = 'sai.satvikp0910@gmail.com';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* The highlight soundtrack playlist.  "Match Theme" is the player's own
     cut; the other four are high-energy sports beds built from it with the
     tools/build_playlist.py pipeline. */
  var PLAYLIST = [
    { id: 'cold', title: 'Cold — Twofaced (Slowed)', tag: 'Slowed + looped cut', src: 'assets/audio/cold-theme.mp3', length: '10:34' },
    { id: 'night', title: 'Cold — Night Match', tag: '100 BPM dark sub', src: 'assets/audio/night-match.mp3', length: '1:32' },
    { id: 'goal', title: 'Cold — Goal Moment', tag: 'Climax + impacts', src: 'assets/audio/goal-moment.mp3', length: '0:40' },
    { id: 'surge', title: 'Cold — Stadium Surge', tag: '128 BPM anthem', src: 'assets/audio/stadium-surge.mp3', length: '1:30' },
    { id: 'break', title: 'Cold — Fast Break', tag: '170 BPM drum & bass', src: 'assets/audio/fast-break.mp3', length: '1:26' }
  ];

  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- 1. Print / Save as PDF ---------- */
  function initPrint() {
    $$('[data-print-cv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var originalTitle = document.title;
        document.title = PRINT_TITLE;

        var restore = function () {
          document.title = originalTitle;
          window.removeEventListener('afterprint', restore);
        };
        window.addEventListener('afterprint', restore);
        window.print();
        window.setTimeout(restore, 1200);
      });
    });
  }

  /* ---------- 2. Mobile navigation ---------- */
  function initNav() {
    var toggle = $('#navToggle');
    var nav = $('#nav');
    if (!toggle || !nav) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      nav.classList.toggle('is-open', open);
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    $$('.nav__link', nav).forEach(function (link) {
      link.addEventListener('click', function () { setOpen(false); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    document.addEventListener('click', function (e) {
      if (toggle.getAttribute('aria-expanded') !== 'true') return;
      if (!nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) setOpen(false);
    });
  }

  /* ---------- 3. Scroll spy (active nav link) ---------- */
  function initScrollSpy() {
    var links = $$('.nav__link');
    if (!links.length || !('IntersectionObserver' in window)) return;

    var sections = links
      .map(function (link) {
        var id = link.getAttribute('href');
        if (!id || id.charAt(0) !== '#') return null;
        var el = document.querySelector(id);
        return el ? { link: link, el: el } : null;
      })
      .filter(Boolean);

    if (!sections.length) return;

    var setActive = function (id) {
      links.forEach(function (link) {
        link.classList.toggle('is-active', link.getAttribute('href') === id);
      });
    };

    var observer = new IntersectionObserver(
      function (entries) {
        var visible = entries
          .filter(function (entry) { return entry.isIntersecting; })
          .sort(function (a, b) { return b.intersectionRatio - a.intersectionRatio; })[0];
        if (visible) setActive('#' + visible.target.id);
      },
      { rootMargin: '-40% 0px -55% 0px', threshold: [0, 0.1, 0.4] }
    );

    sections.forEach(function (item) { observer.observe(item.el); });
  }

  /* ---------- 4. Match highlights: match picker + category tabs ---------- */
  function initHighlights() {
    var matches = $$('.match');
    var cats = $$('.cat');
    var groups = $$('.clips');
    if (!groups.length) return;

    var activeMatch = matches.length ? matches[0].getAttribute('data-match') : null;
    var activeCat = cats.length ? cats[0].getAttribute('data-cat') : null;

    function apply() {
      groups.forEach(function (group) {
        var matchOk = !activeMatch || group.getAttribute('data-match') === activeMatch;
        var catOk = !activeCat || group.getAttribute('data-cat') === activeCat;
        group.hidden = !(matchOk && catOk);
      });
    }

    matches.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeMatch = btn.getAttribute('data-match');
        matches.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        apply();
      });
    });

    cats.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCat = btn.getAttribute('data-cat');
        cats.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        apply();
      });
    });
  }

  /* ---------- 5. Soundtrack engine (playlist + fades + now playing bar) --- */
  function initSoundtrack() {
    var audio = $('#soundtrack');
    var bar = $('#nowBar');
    var trackEl = $('#nowTrack');
    var tagEl = $('#nowTag');
    var listEl = $('#nowPlaylist');
    var listBtn = $('#nowListBtn');
    var nowToggle = $('#nowToggle');
    var playBtn = $('#nowPlay');
    var playIcon = $('#nowPlayIcon');
    var prevBtn = $('#nowPrev');
    var nextBtn = $('#nowNext');
    var startBtn = $('#startSound');
    if (!audio) return null;

    var VOLUME = 0.12;                        // deliberately quiet under the clips
    var FADE_IN = 2800;                       // slow fade in at the start
    var FADE_BACK = 1200;                     // coming back after a pause
    var FADE_OUT = 2000;
    var SWAP = 700;
    var GRACE = 10000;                        // music keeps running between clips
    /* the fades are audio level ramps, not animation, so they are kept
       deliberately slow even when the OS asks for reduced motion */

    var index = 0;
    var enabled = false;
    var muted = false;
    var everStarted = false;
    var playing = false;
    var frame = null;
    var tickTimer = null;
    var restTimer = null;
    var listeners = [];

    audio.volume = 0;

    function notify() {
      var state = { enabled: enabled, playing: playing };
      listeners.forEach(function (fn) { fn(state); });
    }

    function nowMs() {
      return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
    }

    function setVolume(v) {
      try {
        audio.volume = Math.min(1, Math.max(0, v));
      } catch (err) {
        /* a non-finite value would throw - never let it kill the fade */
      }
    }

    /* linear volume ramp.  The clock is read inside the step, never from the
       animation frame timestamp: a frame timestamp can sit a few ms behind
       performance.now(), which would produce a negative volume and throw. */
    function ramp(to, ms, done) {
      if (frame) { window.cancelAnimationFrame(frame); frame = null; }
      if (tickTimer) { window.clearInterval(tickTimer); tickTimer = null; }

      var from = audio.volume;
      var start = nowMs();
      var finished = false;

      function finish() {
        if (finished) return;
        finished = true;
        if (frame) { window.cancelAnimationFrame(frame); frame = null; }
        if (tickTimer) { window.clearInterval(tickTimer); tickTimer = null; }
        setVolume(to);
        if (done) done();
      }

      function step() {
        if (finished) return;
        var t = Math.min(1, Math.max(0, (nowMs() - start) / ms));
        setVolume(from + (to - from) * t);
        if (t >= 1) finish();
      }

      if (ms <= 0) { setVolume(to); if (done) done(); return; }

      function loop() {
        if (finished) return;
        step();
        if (!finished) frame = window.requestAnimationFrame(loop);
      }
      frame = window.requestAnimationFrame(loop);
      // backstop: the fade still completes if frames are throttled
      tickTimer = window.setInterval(step, 120);
    }

    /* the mp3s are lazy-loaded, so the first play() can lose the race with
       buffering - retry once the media is ready before giving up */
    function tryPlay(attempts, onOk, onFail) {
      var p;
      try {
        p = audio.play();
      } catch (err) {
        if (onFail) onFail();
        return;
      }
      if (!p || !p.then) { if (onOk) onOk(); return; }
      p.then(function () {
        if (onOk) onOk();
      }, function () {
        if (attempts <= 0) { if (onFail) onFail(); return; }
        if (audio.readyState >= 2) {
          tryPlay(attempts - 1, onOk, onFail);
        } else {
          audio.addEventListener('canplay', function () {
            tryPlay(attempts - 1, onOk, onFail);
          }, { once: true });
          window.setTimeout(function () { tryPlay(attempts - 1, onOk, onFail); }, 1200);
        }
      });
    }

    function showBar(visible) {
      if (!bar) return;
      bar.hidden = !visible;
      document.body.classList.toggle('has-nowbar', !!visible);
    }

    function setList(open) {
      if (!listEl) return;
      listEl.hidden = !open;
      if (listBtn) listBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (nowToggle) nowToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function renderList() {
      if (!listEl) return;
      listEl.innerHTML = '';
      PLAYLIST.forEach(function (t, i) {
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nowbar__item' + (i === index ? ' is-current' : '');
        btn.innerHTML =
          '<span class="nowbar__item-no">' + pad2(i + 1) + '</span>' +
          '<span><span class="nowbar__item-title">' + t.title + '</span>' +
          '<span class="nowbar__item-tag">' + t.tag + '</span></span>' +
          '<span class="nowbar__item-len">' + t.length + '</span>';
        btn.addEventListener('click', function () { selectTrack(i); });
        li.appendChild(btn);
        listEl.appendChild(li);
      });
    }

    function render() {
      var t = PLAYLIST[index];
      if (trackEl) trackEl.textContent = t.title;
      if (tagEl) tagEl.textContent = t.tag;
      if (playBtn) {
        playBtn.setAttribute('aria-label', playing ? 'Pause soundtrack' : 'Play soundtrack');
        playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      }
      if (playIcon) {
        playIcon.innerHTML = playing ? '&#10073;&#10073;' : '&#9654;';
      }
      if (startBtn) {
        startBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
        var icon = $('.head-actions__icon', startBtn);
        if (icon) icon.innerHTML = playing ? '&#10073;&#10073;' : '&#9654;';
      }
      renderList();
      notify();
    }

    function loadTrack(i, reset) {
      index = (i + PLAYLIST.length) % PLAYLIST.length;
      var t = PLAYLIST[index];
      if (audio.getAttribute('src') !== t.src) {
        audio.setAttribute('src', t.src);
        audio.load();
        audio.currentTime = 0;
      } else if (reset !== false) {
        try { audio.currentTime = 0; } catch (err) { /* not seekable yet */ }
      }
    }

    function start(fadeMs) {
      var t = PLAYLIST[index];
      if (audio.getAttribute('src') !== t.src) {
        audio.setAttribute('src', t.src);
        audio.load();
      }
      tryPlay(2, function () {
        playing = true;
        ramp(VOLUME, fadeMs == null ? FADE_IN : fadeMs);
        render();
      }, function () {
        playing = false;
        render();
      });
    }

    function halt(fadeMs) {
      ramp(0, fadeMs == null ? FADE_OUT : fadeMs, function () {
        audio.pause();
        playing = false;
        render();
      });
    }

    function cancelRest() {
      if (restTimer) { window.clearTimeout(restTimer); restTimer = null; }
    }

    function selectTrack(i) {
      var wasPlaying = playing || enabled;
      ramp(0, SWAP, function () {
        audio.pause();
        playing = false;
        loadTrack(i, true);
        if (wasPlaying) start(FADE_IN);
        else render();
      });
    }

    /* public actions ---------------------------------------------------- */
    function engage() {
      enabled = true;
      muted = false;
      showBar(true);
      var fade = everStarted ? FADE_BACK : FADE_IN;
      everStarted = true;
      cancelRest();
      if (playing) ramp(VOLUME, fade);
      else start(fade);
      render();
    }

    /* the user turned the sound off - it stays off until they turn it on */
    function mute() {
      muted = true;
      cancelRest();
      halt(FADE_OUT);
      render();
    }

    /* a clip started: the music keeps running under the whole reel */
    function resume() {
      cancelRest();
      if (!enabled) { engage(); return; }
      if (muted) return;
      showBar(true);
      if (!playing) start(FADE_BACK);
      render();
    }

    /* the clip finished - keep the music going for a while in case the
       user moves on to the next one */
    function rest(delay) {
      cancelRest();
      restTimer = window.setTimeout(function () {
        restTimer = null;
        halt(FADE_OUT);
      }, delay == null ? GRACE : delay);
    }

    /* the highlights are over - fade away now */
    function restNow() {
      cancelRest();
      halt(FADE_OUT);
    }

    function toggle() {
      if (playing) mute();
      else engage();
    }

    /* wiring ------------------------------------------------------------ */
    if (startBtn) {
      startBtn.addEventListener('click', function () {
        if (playing) mute();
        else engage();
      });
    }
    if (playBtn) playBtn.addEventListener('click', toggle);
    if (prevBtn) prevBtn.addEventListener('click', function () { selectTrack(index - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { selectTrack(index + 1); });
    if (listBtn) listBtn.addEventListener('click', function () { setList(listEl.hidden); });
    if (nowToggle) nowToggle.addEventListener('click', function () { setList(listEl.hidden); });

    document.addEventListener('click', function (e) {
      if (!listEl || listEl.hidden) return;
      if (listEl.contains(e.target) || (listBtn && listBtn.contains(e.target)) ||
          (nowToggle && nowToggle.contains(e.target))) return;
      setList(false);
    });

    audio.addEventListener('ended', function () {
      if (!enabled) return;
      selectTrack(index + 1);
    });

    render();
    showBar(false);

    return {
      engage: engage,
      mute: mute,
      resume: resume,
      rest: rest,
      restNow: restNow,
      isEnabled: function () { return enabled && !muted; },
      isPlaying: function () { return playing; },
      onChange: function (fn) {
        listeners.push(fn);
        fn({ enabled: enabled && !muted, playing: playing });
      }
    };
  }

  /* ---------- 6. Video player ---------- */
  function initPlayer(sound) {
    var player = $('#player');
    var video = $('#playerVideo');
    var title = $('#playerTitle');
    var counter = $('#playerCounter');
    var soundBtn = $('#soundToggle');
    var prevBtn = $('#playerPrev');
    var nextBtn = $('#playerNext');
    var triggers = $$('.clip, .fullmatch__btn');
    if (!player || !video || !triggers.length) return;

    var lastFocus = null;
    var queue = [];
    var index = 0;

    /* clips of the active category, with the full match reel at the end */
    function buildQueue() {
      var items = [];
      $$('.clips').forEach(function (group) {
        if (group.hidden) return;
        $$('.clip', group).forEach(function (clip) { items.push(clip); });
      });
      var full = $('.fullmatch__btn');
      if (full) items.push(full);
      return items;
    }

    function captionFor(item) {
      var caption = item.getAttribute('data-caption') || 'Match highlight';
      var duration = parseFloat(item.getAttribute('data-duration') || '0');
      var mins = Math.floor(duration / 60);
      var secs = Math.floor(duration % 60);
      return caption + (duration ? '  ·  ' + mins + ':' + pad2(secs) : '');
    }

    function load(item, i) {
      index = i;
      video.src = item.getAttribute('data-video');
      var poster = item.getAttribute('data-poster');
      if (poster) video.poster = poster;
      if (title) title.textContent = captionFor(item);
      if (counter) counter.textContent = (i + 1) + ' / ' + queue.length;
      video.play().catch(function () { /* autoplay may be blocked; controls remain */ });
    }

    function open(item) {
      queue = buildQueue();
      var i = queue.indexOf(item);
      if (i < 0) { queue = [item]; i = 0; }
      load(item, i);
      player.hidden = false;
      document.body.style.overflow = 'hidden';
      lastFocus = document.activeElement;
      if (sound) sound.resume();
    }

    function step(delta) {
      if (!queue.length) return;
      var i = (index + delta + queue.length) % queue.length;
      load(queue[i], i);
      if (sound) sound.resume();
    }

    function close() {
      video.pause();
      video.removeAttribute('src');
      video.load();
      player.hidden = true;
      document.body.style.overflow = '';
      if (sound) sound.restNow();
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    triggers.forEach(function (btn) {
      btn.addEventListener('click', function () { open(btn); });
    });

    var closeBtn = $('.player__close', player);
    if (closeBtn) closeBtn.addEventListener('click', close);
    if (prevBtn) prevBtn.addEventListener('click', function () { step(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { step(1); });

    player.addEventListener('click', function (e) {
      if (e.target === player) close();
    });

    document.addEventListener('keydown', function (e) {
      if (player.hidden) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
    });

    /* the soundtrack runs until the footage is over */
    video.addEventListener('ended', function () {
      if (!sound) return;
      var last = index >= queue.length - 1;
      if (last) sound.restNow();
      else sound.rest();
    });
    video.addEventListener('play', function () {
      if (sound) sound.resume();
    });

    if (soundBtn && sound) {
      soundBtn.addEventListener('click', function () {
        if (sound.isEnabled() && sound.isPlaying()) sound.mute();
        else sound.engage();
      });
      sound.onChange(function (state) {
        soundBtn.setAttribute('aria-pressed', state.enabled ? 'true' : 'false');
        soundBtn.textContent = state.enabled ? 'Soundtrack on' : 'Soundtrack off';
      });
    }
  }

  /* ---------- 7. Photo lightbox ---------- */
  function initLightbox() {
    var box = $('#lightbox');
    var img = $('#lightboxImg');
    var caption = $('#lightboxCaption');
    if (!box || !img) return;

    var lastFocus = null;

    function open(src, text, alt) {
      img.src = src;
      img.alt = alt || '';
      if (caption) caption.textContent = text || '';
      box.hidden = false;
      document.body.style.overflow = 'hidden';
      lastFocus = document.activeElement;
      var close = $('.lightbox__close', box);
      if (close) close.focus();
    }

    function close() {
      box.hidden = true;
      document.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    $$('.shot__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var thumb = $('img', btn);
        open(
          btn.getAttribute('data-full') || (thumb && thumb.src),
          btn.getAttribute('data-caption') || '',
          thumb ? thumb.alt : ''
        );
      });
    });

    var closeBtn = $('.lightbox__close', box);
    if (closeBtn) closeBtn.addEventListener('click', close);

    box.addEventListener('click', function (e) {
      if (e.target === box) close();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !box.hidden) close();
    });
  }

  /* ---------- 8. Copy email ---------- */
  function initCopyEmail() {
    var btn = $('#copyEmail');
    if (!btn) return;

    function fallbackCopy() {
      try {
        var field = document.createElement('textarea');
        field.value = EMAIL;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(field);
        return ok;
      } catch (err) {
        return false;
      }
    }

    function done() {
      btn.textContent = 'Copied';
      showToast('Email copied to clipboard');
      window.setTimeout(function () { btn.textContent = 'Copy'; }, 1800);
    }

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(EMAIL).then(done, function () {
          if (fallbackCopy()) done();
          else showToast('Copy failed — ' + EMAIL);
        });
      } else if (fallbackCopy()) {
        done();
      } else {
        showToast('Copy failed — ' + EMAIL);
      }
    });
  }

  /* ---------- 9. Back to top ---------- */
  function initToTop() {
    var btn = $('#toTop');
    if (!btn) return;

    var onScroll = function () {
      btn.classList.toggle('is-visible', window.scrollY > 600);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- 10. Toast ---------- */
  var toastTimer = null;
  function showToast(message) {
    var toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2400);
  }

  /* ---------- 11. Footer year ---------- */
  function initYear() {
    var el = $('#year');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  /* ---------- boot ---------- */
  function init() {
    initPrint();
    initNav();
    initScrollSpy();
    initHighlights();
    var sound = initSoundtrack();
    initPlayer(sound);
    initLightbox();
    initCopyEmail();
    initToTop();
    initYear();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
