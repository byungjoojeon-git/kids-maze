/* 2. 미로 플레이 화면 (1단계: 임시 미로판) */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el, sayTimer = 0;
  var GUIDE = '토끼한테 가 보자!';

  function renderDots() {
    var round = M.store.data.round;
    var html = '';
    for (var i = 0; i < 5; i++) {
      if (i < round) html += '<span class="dot done">' + M.art.star() + '</span>';
      else if (i === round) html += '<span class="dot now"></span>';
      else html += '<span class="dot"></span>';
    }
    U.$('#play-dots', el).innerHTML = html;
  }

  function guide() {
    U.replayClass(U.$('#play-bubble', el), 'wiggle');
    M.sound.say(GUIDE);
  }

  M.screens.play = {
    id: 'screen-play',
    init: function (root) {
      U = M.util;
      el = root;
      U.onTap(U.$('#play-home', el), function () { M.app.show('start'); });
      U.onTap(U.$('#play-say', el), guide);
      U.onTap(U.$('#play-new', el), function () {
        // 2단계에서 새 미로 생성으로 교체
        U.replayClass(U.$('#board', el), 'shake');
      });
      // 임시: 토끼를 탭하면 도착한 것으로 친다 (2·3단계에서 실제 도착 판정으로 교체)
      U.onTap(U.$('#board-goal', el), function () { M.app.show('celebrate'); });
    },
    enter: function () {
      // 5판을 다 끝냈으면 새 묶음 시작
      if (M.store.data.round >= 5) M.store.update(function (d) { d.round = 0; });
      renderDots();
      U.$('#play-stars', el).textContent = '0';
      clearTimeout(sayTimer);
      sayTimer = setTimeout(guide, 500);
    },
    leave: function () {
      clearTimeout(sayTimer);
      M.sound.stop();
    }
  };
})();
