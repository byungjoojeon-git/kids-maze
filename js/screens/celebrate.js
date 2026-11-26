/* 3. 도착 축하 화면 */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el, confetti, sayTimer = 0;

  function praise() {
    var call = U.callName(M.store.data.name);
    return call ? call + ', 해냈어!' : '해냈어!';
  }

  M.screens.celebrate = {
    id: 'screen-celebrate',
    init: function (root) {
      U = M.util;
      el = root;
      confetti = M.Confetti(U.$('#confetti', el));
      U.onTap(U.$('#yay-again', el), function () { M.app.show('play', { fresh: false }); });
      U.onTap(U.$('#yay-next', el), function () { M.app.show('play', { fresh: true }); });
      window.addEventListener('resize', function () { if (el.classList.contains('active')) confetti.resize(); });
    },
    enter: function () {
      // 임시 보상: 스티커를 순서대로 하나씩 (8단계에서 실제 규칙으로 교체)
      var kinds = M.art.STICKERS;
      var kind = kinds[M.store.data.cleared % kinds.length];
      M.store.update(function (d) {
        d.cleared += 1;
        d.round = Math.min(5, d.round + 1);
        d.stickers.push(kind);
      });

      U.$('#yay-title', el).textContent = praise();
      U.$('#yay-hero', el).innerHTML = M.art.hero({ pose: 'cheer' });
      U.$('.yay-rabbit', el).innerHTML = M.art.friend({ pose: 'cheer' }); // 도착 친구도 같이 기뻐함
      var box = U.$('#sticker-new', el);
      box.innerHTML = M.art.sticker({ kind: kind });
      U.replayClass(box, 'pop');

      confetti.start();
      M.sound.sfx('fanfare');
      clearTimeout(sayTimer);
      // 팡파레가 울린 뒤 칭찬 (녹음이 있으면 엄마·아빠 목소리)
      sayTimer = setTimeout(function () { M.sound.say(M.sound.praiseLine(), { key: 'praise' }); }, 1000);
    },
    leave: function () {
      clearTimeout(sayTimer);
      confetti.stop();
      M.sound.stop();
    }
  };
})();
