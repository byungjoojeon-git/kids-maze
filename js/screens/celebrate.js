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
      var box = U.$('#sticker-new', el);
      box.innerHTML = M.art.sticker({ kind: kind });
      U.replayClass(box, 'pop');

      confetti.start();
      clearTimeout(sayTimer);
      sayTimer = setTimeout(function () { M.sound.say(praise()); }, 350);
    },
    leave: function () {
      clearTimeout(sayTimer);
      confetti.stop();
      M.sound.stop();
    }
  };
})();
