/* 4. 부모 설정 화면 (1단계: 이름만 동작) */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el, input, back = 'start', diagTimer = 0;

  /* 버전과 소리 상태 (문제가 생겼을 때 부모님이 보고 알려 줄 수 있게) */
  function diag() {
    var s = M.sound.status();
    U.$('#set-diag', el).textContent =
      '버전 ' + M.VERSION + ' · 오디오 ' + s.ctx + (s.rate ? ' ' + s.rate + 'Hz' : '') +
      ' · 무음모드 대비 ' + s.session + ' · 음악 ' + M.music.status + ' · 목소리 ' + s.voice;
  }

  function preview() {
    var call = U.callName(input.value);
    U.$('#set-name-preview', el).textContent = call ? call + ', 해냈어!' : '해냈어!';
  }

  M.screens.settings = {
    id: 'screen-settings',
    init: function (root) {
      U = M.util;
      el = root;
      input = U.$('#set-name', el);
      input.addEventListener('input', function () {
        preview();
        var v = input.value.trim();
        M.store.update(function (d) { d.name = v; });
      });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
      U.onTap(U.$('#set-close', el), function () {
        input.blur();
        M.app.show(back);
      });
    },
    enter: function (params) {
      back = (params && params.from) || 'start';
      input.value = M.store.data.name;
      preview();
      U.$('#set-foot', el).textContent = M.store.persistent
        ? '설정은 이 기기에 저장돼요.'
        : '지금은 저장이 안 돼요(사생활 보호 모드 등). 앱을 닫으면 설정이 사라져요.';
      diag();
      clearInterval(diagTimer);
      diagTimer = setInterval(diag, 1000);
    },
    leave: function () {
      input.blur();
      clearInterval(diagTimer);
    }
  };
})();
