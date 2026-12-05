(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = matchMedia('(hover: none)').matches;
  var FPS = 30;
  function tc(sec) {
    sec = Math.max(0, sec);
    var f = Math.floor((sec % 1) * FPS), s = Math.floor(sec) % 60, m = Math.floor(sec / 60) % 60, h = Math.floor(sec / 3600);
    return [h, m, s, f].map(function (n) { return (n < 10 ? '0' : '') + n; }).join(':');
  }
  window.RR_tc = tc;

  // Escolha de fonte do nome (só no protótipo)
  try { if (localStorage.getItem('rr-name') === 'serif') document.documentElement.classList.add('serif-name'); } catch (e) {}
  document.querySelectorAll('[data-font]').forEach(function (b) {
    var sync = function () {
      var serif = document.documentElement.classList.contains('serif-name');
      document.querySelectorAll('[data-font]').forEach(function (x) { x.setAttribute('aria-pressed', (x.dataset.font === 'serif') === serif ? 'true' : 'false'); });
    };
    b.addEventListener('click', function () {
      document.documentElement.classList.toggle('serif-name', b.dataset.font === 'serif');
      try { localStorage.setItem('rr-name', b.dataset.font); } catch (e) {}
      sync();
    });
    sync();
  });

  // Régua: a página inteira é a timeline. Agulha e timecode seguem a rolagem.
  var ruler = document.querySelector('.ruler'), head = ruler && ruler.querySelector('.head');
  var barTc = document.querySelector('.bar-top .tc');
  var TOTAL = parseFloat(document.body.dataset.total || '90');
  if (ruler) {
    for (var i = 0; i <= 40; i++) {
      var n = document.createElement('span'); n.className = 'n';
      n.style.left = (i * 120) + 'px'; n.textContent = tc(i * TOTAL / 10).slice(3, 8);
      ruler.appendChild(n);
    }
  }
  function onScroll() {
    var max = document.documentElement.scrollHeight - innerHeight;
    var p = max > 0 ? scrollY / max : 0;
    if (head) head.style.setProperty('--x', (p * (ruler.clientWidth - 2)) + 'px');
    if (barTc) barTc.textContent = tc(p * TOTAL);
    var prog = document.querySelector('.progress');
    if (prog) prog.style.setProperty('--p', Math.round(p * 100) + '%');
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // Monitor: liga na tela azul (▶ PLAY) e passa para o reel
  var viewer = document.querySelector('.viewer');
  if (viewer && viewer.querySelector('.standby')) {
    var started = false;
    var go = function () { if (started) return; started = true; setTimeout(function () { viewer.classList.add('on'); }, reduce ? 1200 : 2200); };
    var mv = viewer.querySelector('video.main');
    if (mv.readyState >= 3) go(); else { mv.addEventListener('playing', go); mv.addEventListener('canplay', go); }
    setTimeout(go, 1500);
  }

  // Monitor: timecode real do vídeo
  if (viewer) {
    var main = viewer.querySelector('video.main'), alt = viewer.querySelector('video.alt');
    var vtc = viewer.querySelector('.v-tc'), vlabel = viewer.querySelector('.v-label');
    var baseLabel = vlabel ? vlabel.textContent : '';
    var cur = main;
    (function loop() { if (vtc && cur) vtc.textContent = tc(cur.currentTime); requestAnimationFrame(loop); })();

    // Passar o mouse num clipe da timeline mostra o projeto no monitor
    document.querySelectorAll('.clip[data-media]').forEach(function (c) {
      c.addEventListener('mouseenter', function () {
        if (touch) return;
        alt.src = 'media/' + c.dataset.media + '.mp4';
        alt.play().catch(function () {});
        viewer.classList.add('preview'); cur = alt;
        c.classList.add('on');
        if (vlabel) vlabel.textContent = c.dataset.title;
      });
      c.addEventListener('mouseleave', function () {
        viewer.classList.remove('preview'); alt.pause(); cur = main;
        c.classList.remove('on');
        if (vlabel) vlabel.textContent = baseLabel;
      });
      c.addEventListener('click', function () {
        if (c.dataset.href) { location.href = c.dataset.href; return; }
        var t = document.getElementById('p-' + c.dataset.media);
        if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      });
    });
  }

  // Bin: trecho em movimento ao passar o mouse (celular: quando aparece)
  var items = document.querySelectorAll('.item');
  function play(it) { var v = it.querySelector('video'); if (!v) return; if (!v.src) v.src = v.dataset.src; v.play().catch(function () {}); it.classList.add('playing'); }
  function stop(it) { var v = it.querySelector('video'); if (!v) return; v.pause(); it.classList.remove('playing'); }
  if (!reduce) {
    if (touch) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? play(e.target) : stop(e.target); }); }, { threshold: .6 });
      items.forEach(function (it) { io.observe(it); });
    } else {
      items.forEach(function (it) {
        it.addEventListener('mouseenter', function () { play(it); });
        it.addEventListener('mouseleave', function () { stop(it); });
      });
    }
  }
  items.forEach(function (it) { it.addEventListener('click', function () {
    if (it.dataset.href) location.href = it.dataset.href;
    else if (it.dataset.full && window.abrirVideo) window.abrirVideo(it.dataset.full, it.dataset.title);
  }); });

  // Pastas (filtros)
  var folders = document.querySelectorAll('.folders button');
  folders.forEach(function (b) {
    b.addEventListener('click', function () {
      folders.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      items.forEach(function (it) {
        var ok = b.dataset.f === 'todos' || (' ' + it.dataset.tags + ' ').indexOf(' ' + b.dataset.f + ' ') > -1;
        it.classList.toggle('hide', !ok);
      });
    });
  });

  // Lightbox
  var lb = document.querySelector('.lightbox');
  if (lb) {
    var lv = lb.querySelector('video'), lt = lb.querySelector('.lb-title');
    window.abrirVideo = function (src, title) {
      lv.src = src; if (lt) lt.textContent = title || '';
      lb.classList.add('open'); lv.play().catch(function () {});
    };
    document.querySelectorAll('[data-reel]').forEach(function (b) { b.addEventListener('click', function () { window.abrirVideo('media/reel.mp4', 'Showreel 2026'); }); });
    var close = function () { lb.classList.remove('open'); lv.pause(); lv.removeAttribute('src'); lv.load(); };
    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  // Página de projeto: marcadores pulam para o trecho do vídeo
  var pv = document.querySelector('.p-player video');
  if (pv) {
    var marks = document.querySelectorAll('.marker'), mini = document.querySelector('.mini'), ptc = document.querySelector('.p-player .v-tc');
    marks.forEach(function (m) {
      m.addEventListener('click', function () { pv.currentTime = parseFloat(m.dataset.t); pv.play().catch(function () {}); });
    });
    (function loop() {
      var d = pv.duration || parseFloat(document.body.dataset.total) || 1;
      if (mini) mini.style.setProperty('--p', (pv.currentTime / d * 100) + '%');
      if (ptc) ptc.textContent = tc(pv.currentTime);
      var on = null; marks.forEach(function (m) { if (pv.currentTime >= parseFloat(m.dataset.t)) on = m; });
      marks.forEach(function (m) { m.classList.toggle('on', m === on && pv.currentTime > 0); });
      requestAnimationFrame(loop);
    })();
  }
})();
