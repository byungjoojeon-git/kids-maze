/* 1. 시작 화면 */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el;

  function renderTitle() {
    var name = (M.store.data.name || '').trim();
    U.$('#start-title', el).textContent = name ? name + '의 미로 탐험' : '미로 탐험';
  }

  function renderStickers() {
    var tray = U.$('#sticker-tray', el);
    var list = M.store.data.stickers.slice(-5);
    var html = '';
    for (var i = 0; i < 5; i++) {
      html += list[i]
        ? '<span>' + M.art.sticker({ kind: list[i] }) + '</span>'
        : '<span>' + M.art.stickerSlot() + '</span>';
    }
    tray.innerHTML = html;
    // 스티커가 5개보다 많으면 개수 배지
    var total = M.store.data.stickers.length;
    if (total > 5) tray.insertAdjacentHTML('beforeend', '<span class="tray-more">+' + (total - 5) + '</span>');
  }

  M.screens.start = {
    id: 'screen-start',
    init: function (root) {
      U = M.util;
      el = root;
      U.onTap(U.$('#start-btn', el), function () {
        M.sound.unlock(); // iOS: 사용자 동작 안에서 소리 허용 받기
        M.music.start();  // 배경 음악은 이 버튼을 누를 때 시작 (iOS 정책)
        M.app.show('play', { fresh: true, guide: true });
      });
    },
    enter: function () {
      renderTitle();
      renderStickers();
    }
  };
})();
