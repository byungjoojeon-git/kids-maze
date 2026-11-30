/* M.app — 화면 전환, 무대 배율, 제스처 차단. 마지막에 불러온다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var U = M.util;
  var current = null;
  var screens = {};

  /* ----- 확대·스크롤·선택·길게 누르기 메뉴 막기 ----- */
  function guardGestures() {
    var opts = { passive: false };
    document.addEventListener('touchmove', function (e) {
      if (!e.target.closest || !e.target.closest('.scroll-y')) e.preventDefault();
    }, opts);
    // 핀치 확대 (iOS Safari)
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
      document.addEventListener(t, function (e) { e.preventDefault(); }, opts);
    });
    // 두 손가락 이상 터치
    document.addEventListener('touchstart', function (e) {
      if (e.touches.length > 1) e.preventDefault();
    }, opts);
    // 두 번 탭 확대
    var lastEnd = 0;
    document.addEventListener('touchend', function (e) {
      var now = Date.now();
      var isField = e.target.closest && e.target.closest('input, textarea');
      if (!isField && now - lastEnd < 350) e.preventDefault();
      lastEnd = now;
    }, opts);
    document.addEventListener('dblclick', function (e) { e.preventDefault(); }, opts);
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('selectstart', function (e) {
      if (!e.target.closest || !e.target.closest('input, textarea')) e.preventDefault();
    });
    document.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  /* ----- 배율과 세로 화면 안내 ----- */
  function onResize() {
    U.fitStage();
    // 앱을 막 열었을 때·돌렸을 때 안전 영역 값이 늦게 잡히는 일이 있어 조금 뒤 한 번 더 맞춘다
    clearTimeout(onResize.t);
    onResize.t = setTimeout(U.fitStage, 400);
    var typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    var portrait = window.innerHeight > window.innerWidth * 1.1;
    document.body.classList.toggle('portrait', portrait && !typing);
  }

  /* ----- 화면 전환 ----- */
  function show(name, params) {
    var next = screens[name];
    if (!next) return;
    if (current && current !== next) {
      if (current.leave) current.leave();
      current.el.classList.remove('active');
    }
    var prev = current;
    current = next;
    if (next.enter) next.enter(params || {}, prev && prev.name);
    next.el.classList.add('active');
  }

  /* ----- 부모 설정 톱니바퀴: 2초 길게 누르기 ----- */
  function wireGears() {
    var gears = document.querySelectorAll('[data-gear]');
    Array.prototype.forEach.call(gears, function (g) {
      var hintTimer = 0;
      U.onLongPress(g, 2000, function () {
        g.classList.remove('hint');
        show('settings', { from: current ? current.name : 'start' });
      }, function () {
        // 짧게 누르면 부모에게만 보이는 작은 안내
        g.classList.add('hint');
        clearTimeout(hintTimer);
        hintTimer = setTimeout(function () { g.classList.remove('hint'); }, 1800);
      });
    });
  }

  function init() {
    guardGestures();
    U.fillArt(document);
    Object.keys(M.screens).forEach(function (name) {
      var s = M.screens[name];
      s.name = name;
      s.el = document.getElementById(s.id);
      if (s.init) s.init(s.el);
      screens[name] = s;
    });
    wireGears();
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 300); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    document.addEventListener('focusout', function () { setTimeout(onResize, 100); });
    window.addEventListener('pageshow', onResize); // 홈 화면 앱으로 다시 돌아왔을 때
    document.addEventListener('visibilitychange', function () { if (!document.hidden) onResize(); });
    registerOffline();
    // 저장해 둔 원피스 색, 사진(IndexedDB에서 읽는 데 조금 걸림)을 반영
    M.rig.setDress(M.store.data.dress);
    M.media.ready.then(function () { U.fillArt(document); });
    show('start');
  }

  /* ----- 오프라인 실행 (서비스 워커) -----
   * 배포(https)에서만 켠다. 로컬 개발 서버에서는 ?sw=1 을 붙였을 때만 켠다(옛 파일이 보이는 혼란 방지). */
  function registerOffline() {
    if (!('serviceWorker' in navigator)) return;
    var isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (location.protocol !== 'https:' && !(isLocal && /[?&]sw=1/.test(location.search))) return;
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  M.app = {
    show: show,
    get current() { return current && current.name; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
