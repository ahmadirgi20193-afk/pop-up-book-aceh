/* ==========================================================
   Ayo Mengenal Seni dan Budaya Aceh! — Buku Pop-up Digital
   Logika: sampul membuka (video 1), membalik halaman (video 2–6),
   halaman diam = frame akhir video, navigasi tombol/keyboard/usap.
   ========================================================== */
(function () {
  'use strict';

  /* ---------- Data halaman ---------- */
  var PAGES = [
    { title: 'Sampul Depan',                        img: 'assets/img/gambar1.jpg' },
    { title: 'Tarian Tradisional Aceh',             img: 'assets/img/gambar2.jpg' },
    { title: 'Musik Tradisional Aceh',              img: 'assets/img/gambar3.jpg' },
    { title: 'Pakaian Adat Aceh',                   img: 'assets/img/gambar4.jpg' },
    { title: 'Rumah Adat Aceh',                     img: 'assets/img/gambar5.jpg' },
    { title: 'Permainan Tradisional Aceh',          img: 'assets/img/gambar6.jpg' },
    { title: 'Kuis Mini: Yuk, Uji Pengetahuanmu!',  img: 'assets/img/gambar7.jpg' }
  ];
  // Klip i (0-based) = animasi dari halaman i ke halaman i+1.
  var CLIPS = [
    'assets/video/video1.mp4', // 1 -> 2 : sampul membuka
    'assets/video/video2.mp4', // 2 -> 3
    'assets/video/video3.mp4', // 3 -> 4
    'assets/video/video4.mp4', // 4 -> 5
    'assets/video/video5.mp4', // 5 -> 6
    'assets/video/video6.mp4'  // 6 -> 7
  ];
  var LAST = PAGES.length - 1;

  /* ---------- Elemen ---------- */
  function $(id) { return document.getElementById(id); }
  var body = document.body, main = $('main'), holder = $('holder'), book = $('book'), stage = $('stage');
  var imgA = $('imgA'), imgB = $('imgB'), hint = $('hint');
  var btnPrev = $('btnPrev'), btnNext = $('btnNext'), capNext = $('capNext');
  var btnSound = $('btnSound'), btnFull = $('btnFull');
  var pageNow = $('pageNow'), pageTotal = $('pageTotal'), pageTitle = $('pageTitle');

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Status ---------- */
  var page = 0;          // indeks halaman aktif (0..6)
  var busy = false;      // true selama animasi berjalan
  var muted = false;
  var front = imgA;      // <img> yang sedang tampil

  pageTotal.textContent = String(PAGES.length);

  /* ---------- Siapkan gambar & video ---------- */
  PAGES.forEach(function (p) { var im = new Image(); im.src = p.img; }); // pra-muat semua gambar

  imgA.src = PAGES[0].img;

  var videos = CLIPS.map(function (src, i) {
    var v = document.createElement('video');
    v.className = 'clip';
    v.src = src;
    v.preload = i === 0 ? 'auto' : 'metadata';
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.disablePictureInPicture = true;
    v.setAttribute('aria-hidden', 'true');
    stage.insertBefore(v, hint);
    return v;
  });

  function warm(clipIndex) { // muat klip berikutnya lebih awal
    var v = videos[clipIndex];
    if (v && v.preload !== 'auto') { v.preload = 'auto'; try { v.load(); } catch (e) {} }
  }

  /* ---------- Ukuran panggung (16:9, selalu muat di layar) ---------- */
  function fit() {
    var cs = getComputedStyle(holder);
    var aw = holder.clientWidth  - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var ah = holder.clientHeight - parseFloat(cs.paddingTop)  - parseFloat(cs.paddingBottom);
    var pad = parseFloat(getComputedStyle(book).paddingLeft) || 0;
    var sw = Math.min(aw - pad * 2, (ah - pad * 2) * 16 / 9);
    sw = Math.max(sw, 120);
    var sh = sw * 9 / 16;
    book.style.width  = Math.round(sw + pad * 2) + 'px';
    book.style.height = Math.round(sh + pad * 2) + 'px';
    stage.style.setProperty('--u', (sw / 100).toFixed(3) + 'px');
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 250); });
  if (window.ResizeObserver) new ResizeObserver(fit).observe(holder);

  /* ---------- Tampilan (judul, indikator, tombol) ---------- */
  var lastTitle = '';
  function render() {
    pageNow.textContent = String(page + 1);
    if (lastTitle !== PAGES[page].title) {
      pageTitle.textContent = PAGES[page].title;
      lastTitle = PAGES[page].title;
      if (!reduceMotion) {
        pageTitle.classList.remove('swap'); void pageTitle.offsetWidth; pageTitle.classList.add('swap');
      }
    }

    var isCover = page === 0, isLast = page === LAST;
    body.classList.toggle('is-cover', isCover);
    body.classList.toggle('is-busy', busy);
    hint.classList.toggle('gone', !isCover || busy);

    btnPrev.setAttribute('aria-disabled', String(isCover));
    btnPrev.tabIndex = isCover ? -1 : 0;

    btnNext.classList.toggle('restart', isLast);
    if (isLast) {
      btnNext.setAttribute('aria-label', 'Ulangi buku dari sampul depan');
      btnNext.title = 'Ulangi dari awal (Home)';
      capNext.textContent = 'Ulangi';
    } else if (isCover) {
      btnNext.setAttribute('aria-label', 'Buka buku');
      btnNext.title = 'Buka buku (→)';
      capNext.textContent = 'Buka Buku';
    } else {
      btnNext.setAttribute('aria-label', 'Balik ke halaman berikutnya');
      btnNext.title = 'Halaman berikutnya (→)';
      capNext.textContent = 'Lanjut';
    }
  }

  /* ---------- Maju: putar video lalu tampilkan halaman diam ---------- */
  function next() {
    if (busy || page >= LAST) return;

    var clip = page;               // video ke-(page+1)
    var v = videos[clip];
    busy = true;
    render();

    v.muted = muted;
    v.volume = 1;
    try { v.currentTime = 0; } catch (e) {}

    var finished = false, watchdog = 0;

    function done() {
      if (finished) return;
      finished = true;
      clearTimeout(watchdog);
      v.removeEventListener('ended', done);
      v.removeEventListener('error', done);
      land(clip + 1, v);
    }
    v.addEventListener('ended', done);
    v.addEventListener('error', done);
    watchdog = setTimeout(done, ((isFinite(v.duration) && v.duration) || 10) * 1000 + 3000);

    // tampilkan video hanya setelah benar-benar mulai bergerak (tanpa kedip)
    var onPlaying = function () {
      v.removeEventListener('playing', onPlaying);
      requestAnimationFrame(function () { if (!finished) v.classList.add('on'); });
    };
    v.addEventListener('playing', onPlaying);

    var p = v.play();
    if (p && p.catch) {
      p.catch(function () {
        // Peramban menolak memutar dengan suara -> coba tanpa suara
        if (!v.muted) { setMuted(true); var q = v.play(); if (q && q.catch) q.catch(done); }
        else done();
      });
    }
  }

  // Video selesai: gambar diam (frame akhir) muncul tepat di bawah video, lalu video disembunyikan.
  function land(idx, v) {
    page = idx;
    var incoming = front === imgA ? imgB : imgA;
    var outgoing = front;
    incoming.src = PAGES[idx].img;

    var swap = function () {
      incoming.classList.remove('pre-l', 'pre-r', 'out-l', 'out-r');
      outgoing.classList.remove('out-l', 'out-r');
      incoming.classList.add('instant', 'on');
      outgoing.classList.add('instant');
      outgoing.classList.remove('on');
      front = incoming;

      requestAnimationFrame(function () {
        v.classList.remove('on');
        try { v.pause(); } catch (e) {}
        void incoming.offsetWidth;
        incoming.classList.remove('instant');
        outgoing.classList.remove('instant');
        busy = false;
        render();
        warm(idx);             // siapkan klip berikutnya
        warm(idx + 1);
      });
    };

    if (incoming.decode) incoming.decode().then(swap, swap); else swap();
  }

  /* ---------- Mundur / ulang: pergantian halus antar gambar diam ---------- */
  function fadeTo(idx, dir) { // dir < 0 : mundur
    if (busy) return;
    busy = true;
    page = idx;
    render();

    var incoming = front === imgA ? imgB : imgA;
    var outgoing = front;
    incoming.src = PAGES[idx].img;

    var go = function () {
      incoming.classList.add('instant');
      incoming.classList.remove('on', 'out-l', 'out-r');
      incoming.classList.remove('pre-l', 'pre-r');
      incoming.classList.add(dir < 0 ? 'pre-l' : 'pre-r');
      void incoming.offsetWidth;
      incoming.classList.remove('instant', 'pre-l', 'pre-r');
      incoming.classList.add('on');

      outgoing.classList.remove('on');
      outgoing.classList.add(dir < 0 ? 'out-r' : 'out-l');
      front = incoming;

      setTimeout(function () {
        outgoing.classList.add('instant');
        outgoing.classList.remove('out-l', 'out-r');
        void outgoing.offsetWidth;
        outgoing.classList.remove('instant');
        busy = false;
        render();
        warm(idx);
      }, reduceMotion ? 50 : 700);
    };

    if (incoming.decode) incoming.decode().then(go, go); else go();
  }

  function prev()    { if (!busy && page > 0)    fadeTo(page - 1, -1); }
  function restart() { if (!busy && page === LAST) fadeTo(0, -1); }
  function forward() { if (page === LAST) restart(); else next(); }

  /* ---------- Suara ---------- */
  function setMuted(m) {
    muted = m;
    videos.forEach(function (v) { v.muted = m; });
    btnSound.setAttribute('aria-pressed', String(m));
    btnSound.setAttribute('aria-label', m ? 'Nyalakan suara' : 'Matikan suara');
  }
  btnSound.addEventListener('click', function () { setMuted(!muted); });

  /* ---------- Layar penuh ---------- */
  var root = document.documentElement;
  var reqFS = root.requestFullscreen || root.webkitRequestFullscreen;
  var exitFS = document.exitFullscreen || document.webkitExitFullscreen;
  function inFS() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

  if (!reqFS) {
    btnFull.hidden = true; // mis. iPhone: layar penuh elemen tidak didukung
  } else {
    btnFull.addEventListener('click', function () {
      try {
        if (inFS()) exitFS.call(document);
        else { var r = reqFS.call(root); if (r && r.catch) r.catch(function () {}); }
      } catch (e) {}
    });
    var onFS = function () {
      body.classList.toggle('is-fs', inFS());
      btnFull.setAttribute('aria-label', inFS() ? 'Keluar dari layar penuh' : 'Layar penuh');
      setTimeout(fit, 100);
    };
    document.addEventListener('fullscreenchange', onFS);
    document.addEventListener('webkitfullscreenchange', onFS);
  }

  /* ---------- Tombol ---------- */
  btnNext.addEventListener('click', forward);
  btnPrev.addEventListener('click', prev);

  /* ---------- Keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var onButton = e.target && e.target.closest && e.target.closest('button');
    switch (e.key) {
      case 'ArrowRight': case 'PageDown':
        e.preventDefault(); if (page < LAST) next(); break;
      case 'ArrowLeft': case 'PageUp':
        e.preventDefault(); prev(); break;
      case ' ': case 'Spacebar': case 'Enter':
        if (onButton) return;          // biarkan tombol bekerja sendiri
        e.preventDefault(); forward(); break;
      case 'Home':
        e.preventDefault(); if (page === LAST) restart(); break;
      case 'f': case 'F':
        if (reqFS) { e.preventDefault(); btnFull.click(); } break;
      case 'm': case 'M':
        setMuted(!muted); break;
    }
  });

  /* ---------- Usapan layar & ketuk sampul ---------- */
  var sx = 0, sy = 0, st = 0, tracking = false, startedOnBook = false;
  main.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) { tracking = false; return; }
    tracking = true; sx = e.clientX; sy = e.clientY; st = Date.now();
    startedOnBook = !!e.target.closest('.book');
  });
  main.addEventListener('pointerup', function (e) {
    if (!tracking) return;
    tracking = false;
    var dx = e.clientX - sx, dy = e.clientY - sy, dt = Date.now() - st;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.25 && dt < 900) {
      if (dx < 0) { if (page < LAST) next(); } // usap ke kiri  -> halaman berikutnya
      else prev();                             // usap ke kanan -> halaman sebelumnya
    } else if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && startedOnBook && page === 0) {
      next();                                  // ketuk sampul -> buka buku
    }
  });
  main.addEventListener('pointercancel', function () { tracking = false; });

  // Ketuk / Enter pada tulisan "Ketuk untuk membuka buku" juga membuka buku
  hint.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); next(); } });

  /* ---------- Efek miring halus (hanya mouse) ---------- */
  if (!reduceMotion) {
    var raf = 0;
    main.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var r = main.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        book.style.setProperty('--ry', (x * 3).toFixed(2) + 'deg');
        book.style.setProperty('--rx', (-y * 2.2).toFixed(2) + 'deg');
      });
    });
    main.addEventListener('pointerleave', function () {
      book.style.setProperty('--ry', '0deg'); book.style.setProperty('--rx', '0deg');
    });
  }

  /* ---------- Mulai ---------- */
  fit();
  render();
  warm(0);
  // pastikan ukuran benar setelah font/tata letak stabil
  requestAnimationFrame(fit);
  window.addEventListener('load', fit);
})();
