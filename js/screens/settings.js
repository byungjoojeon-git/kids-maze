/* 4. 부모 설정 화면 (1단계: 이름만 동작) */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el, input, back = 'start';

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
      // 어떤 목소리로 말하는지 (고음질 목소리를 받았는지 확인용)
      U.$('#set-foot', el).textContent += ' · 목소리: ' + (M.sound.voiceName || '기본');
    },
    leave: function () { input.blur(); }
  };
})();
