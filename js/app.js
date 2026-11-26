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
    show('start');
  }

  M.app = {
    show: show,
    get current() { return current && current.name; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
