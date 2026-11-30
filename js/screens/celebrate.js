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

  /** 새 스티커 종류: 아직 없는 것 중에서 무작위 (다 모았으면 아무거나) */
  function pickSticker() {
    var have = {};
    M.store.data.stickers.forEach(function (s) { have[s.replace('*', '')] = 1; });
    var all = M.art.STICKERS;
    var fresh = all.filter(function (k) { return !have[k]; });
    var list = fresh.length ? fresh : all;
    return list[Math.floor(Math.random() * list.length)];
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
      var r = M.lastResult || {};
      var total = r.starsTotal || 0, got = r.stars || 0;
      var kind = pickSticker();
      var shiny = total > 0 && got >= total; // 별을 다 모으면 반짝 스티커
      var id = kind + (shiny ? '*' : '');
      M.store.update(function (d) {
        d.cleared += 1;
        d.round = Math.min(5, d.round + 1);
        d.stickers.push(id);
      });

      // 8-4 자동 난이도: 커질 때만 살짝 알려 줌 (작아질 때는 아이에게 표시하지 않음)
      var up = M.level.record(r, { fixed: !!M.screens.play.fixedSize }) > 0;
      var lv = U.$('#yay-level', el);
      lv.hidden = !up;
      if (up) U.replayClass(lv, 'pop');

      U.$('#sticker-label', el).textContent = shiny ? '반짝 스티커!' : '새 스티커!';
      U.$('#sticker-card', el).classList.toggle('shiny', shiny);
      var row = '';
      for (var i = 0; i < total; i++) {
        row += '<span style="animation-delay:' + (0.9 + i * 0.15).toFixed(2) + 's">' + M.art.star({ dim: i >= got }) + '</span>';
      }
      U.$('#yay-stars', el).innerHTML = row;

      U.$('#yay-title', el).textContent = praise();
      U.$('#yay-hero', el).innerHTML = M.art.hero({ pose: 'cheer' });
      U.$('.yay-rabbit', el).innerHTML = M.art.friend({ pose: 'cheer' }); // 도착 친구도 같이 기뻐함
      var box = U.$('#sticker-new', el);
      box.innerHTML = M.art.sticker({ kind: id });
      U.replayClass(box, 'pop');

      confetti.start();
      M.sound.sfx('fanfare');
      M.music.duck(2000); // 팡파레 동안 낮추고, 이어지는 칭찬 음성 동안은 자동으로 낮춤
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
