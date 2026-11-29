/* 2. 미로 플레이 화면
 * 2단계: 미로 생성과 그리기. 3단계에서 손가락 끌기 조작이 붙는다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el, board, player, goal, sayTimer = 0, arriveTimer = 0, arriving = false;
  var role = 'kid';         // 이 미로에서 걷는 쪽: kid(아이가 친구에게) | friend(친구가 아이에게)
  var stars = [];           // 이 미로의 별 [{x, y, el, got}]
  var got = 0;
  var LEVEL_SIZES = [6, 7, 8, 9, 10, 11, 12];

  /* 주소 뒤에 붙여 시험해 볼 수 있는 값: ?size=12&algo=kruskal&loops=0.1&seed=123&target=1 */
  var Q = (function () {
    var q = {};
    location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (_, k, v) { q[k] = decodeURIComponent(v); });
    return q;
  })();

  function mazeSize() {
    var d = M.store.data;
    if (Q.size) return Math.max(4, Math.min(12, parseInt(Q.size, 10) || 6));
    if (d.size.mode === 'manual') return Math.max(6, Math.min(12, d.size.manual | 0));
    return LEVEL_SIZES[Math.max(0, Math.min(LEVEL_SIZES.length - 1, d.level | 0))];
  }

  /** 이번 미로에서 누가 걷나 (부모 설정 who: kid | friend | mix=번갈아) */
  function whoNext() {
    var w = M.store.data.who;
    if (w === 'mix') return M.store.data.cleared % 2 ? 'friend' : 'kid';
    return w === 'friend' ? 'friend' : 'kid';
  }
  /** 도착점에서 기다리는 쪽 그림: 아이가 걸으면 친구, 친구가 걸으면 여자아이 */
  function goalArt() { return role === 'friend' ? M.art.hero({}) : M.art.friend(); }
  /** 말풍선·안내 음성 문구 */
  function guideText() { return role === 'friend' ? M.art.seekGuide() : M.art.friendGuide(); }

  /* ----- 별 ----- */
  function placeStars(maze) {
    stars = [];
    got = 0;
    var c = board.cell, s = c * 0.56;
    (maze.stars || []).forEach(function (p) {
      var n = document.createElement('div');
      n.className = 'board-star';
      n.innerHTML = M.art.star();
      var ctr = board.cellCenter(p.x, p.y);
      n.style.width = s + 'px';
      n.style.height = s + 'px';
      n.style.left = ctr.x - s / 2 + 'px';
      n.style.top = ctr.y - s / 2 + 'px';
      board.layer.appendChild(n);
      stars.push({ x: p.x, y: p.y, el: n, got: false });
    });
    renderStars(-1);
  }
  /** 오른쪽 별 카드: 모은 수 + 이 미로의 별 자리(모은 만큼 노랗게). fresh: 방금 모은 별 번호 */
  function renderStars(fresh) {
    U.$('#play-stars', el).textContent = String(got);
    var html = '';
    for (var i = 0; i < stars.length; i++) {
      html += '<span' + (i === fresh ? ' class="new"' : '') + '>' + M.art.star({ dim: i >= got }) + '</span>';
    }
    U.$('#play-slots', el).innerHTML = html;
  }
  function collect(cell) {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      if (s.got || s.x !== cell.x || s.y !== cell.y) continue;
      s.got = true;
      got++;
      s.el.classList.add('got');
      (function (n) { setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 600); })(s.el);
      M.sound.sfx('ding');
      M.store.update(function (d) { d.stars += 1; });
      renderStars(got - 1);
      U.replayClass(U.$('.star-card', el), 'pop');
    }
  }

  function buildMaze(fresh) {
    var d = M.store.data;
    // "한 번 더"(fresh=false)는 같은 미로를 같은 역할로
    if (fresh || !M.maze.current) role = whoNext();
    var seed = Q.seed ? parseInt(Q.seed, 10) >>> 0 : (fresh || !d.seed ? M.maze.newSeed() : d.seed);
    M.store.update(function (s) { s.seed = seed; });
    var size = mazeSize();
    var maze = M.maze.pick({
      w: size, h: size, seed: seed,
      algo: Q.algo || d.maze.algo,
      loops: Q.loops != null ? parseFloat(Q.loops) : d.maze.loops,
      target: Q.target != null ? parseFloat(Q.target) : 0.5
    });
    M.maze.current = maze;
    arriving = false;
    board.render(maze);
    // 별 + 도착점에서 기다리는 쪽 + 걷는 쪽
    board.layer.innerHTML = '';
    placeStars(maze);
    goal = document.createElement('div');
    goal.className = 'board-goal hop';
    goal.innerHTML = goalArt();
    board.place(goal, maze.goal.x, maze.goal.y, 0.95, 1.24);
    board.layer.appendChild(goal);
    player.start(maze, role);
    renderBubble();
    if (window.console) {
      console.info('[maze] ' + maze.w + 'x' + maze.h + ' ' + maze.algo + ' seed=' + maze.seed +
        ' path=' + maze.pathLength + ' deadEnds=' + maze.deadEnds + ' forks=' + maze.forks +
        ' score=' + maze.score + ' (후보 ' + maze.scoreRange.join('~') + ')');
    }
  }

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

  /** 말풍선: 찾아갈 쪽 그림 + 안내 문구 */
  function renderBubble() {
    var g = guideText();
    U.$('#play-bubble .bubble-friend', el).innerHTML = role === 'friend' ? M.art.hero({ pose: 'still' }) : M.art.friend();
    U.$('#play-bubble .bubble-text', el).innerHTML = g[0] + '<br>' + g[1];
  }

  function guide() {
    U.replayClass(U.$('#play-bubble', el), 'wiggle');
    // 녹음(엄마·아빠 목소리)은 "아이가 친구에게" 안내에만 맞춰져 있다
    M.sound.say(guideText().join(' '), { key: role === 'friend' ? 'seek' : 'guide' });
  }

  M.screens.play = {
    id: 'screen-play',
    init: function (root) {
      U = M.util;
      el = root;
      var area = U.$('#board-area', el);
      board = M.Board(area);
      player = M.Player(board, area, {
        onStep: function () {
          M.sound.sfx('step');
        },
        onBump: function () { M.sound.sfx('bump'); },
        onEnter: collect,
        onArrive: function (stats) {
          // 축하 화면(반짝 스티커)·자동 난이도에서 쓸 기록
          M.lastResult = {
            size: M.maze.current.w, steps: stats.steps, optimal: stats.optimal,
            bumps: stats.bumps, ms: stats.ms, stars: got, starsTotal: stars.length, who: role
          };
          if (window.console) console.info('[arrive]', JSON.stringify(M.lastResult));
          M.sound.stop();
          M.sound.sfx('arrive');
          arriving = true;
          goal.classList.remove('hop');
          goal.classList.add('jump');
          // 기다리던 쪽도 만세 (토끼는 귀를 들고, 여자아이는 팔을 들고)
          if (role === 'friend') M.rig.set(goal, 'cheer');
          else goal.firstChild.classList.add('cheer');
          clearTimeout(arriveTimer);
          arriveTimer = setTimeout(function () { M.app.show('celebrate'); }, 1100);
        }
      });
      M.player = player; // 콘솔에서 확인용
      U.onTap(U.$('#play-home', el), function () { M.app.show('start'); });
      U.onTap(U.$('#play-say', el), guide);
      U.onTap(U.$('#play-new', el), function () {
        if (arriving) return; // 도착 축하 중에는 무시
        buildMaze(true);
        M.sound.sfx('sparkle');
        U.replayClass(board.el, 'pop-in');
      });
      var t = 0;
      window.addEventListener('resize', function () {
        clearTimeout(t);
        t = setTimeout(function () { board.redraw(); }, 150);
      });
    },
    enter: function (params) {
      // 5판을 다 끝냈으면 새 묶음 시작
      if (M.store.data.round >= 5) M.store.update(function (d) { d.round = 0; });
      renderDots();
      var cur = M.maze.current, pc = player.cell;
      if (params.resume && cur && goal && !(pc.x === cur.goal.x && pc.y === cur.goal.y)) {
        // 부모 설정에서 돌아옴: 하던 미로·모은 별 그대로, 친구·주인공 그림만 새로
        goal.innerHTML = goalArt();
        player.resume();
        renderBubble();
        renderStars(-1);
      } else {
        buildMaze(params.fresh !== false);
      }
      U.replayClass(board.el, 'pop-in');
      clearTimeout(sayTimer);
      // 안내 음성은 "시작!"으로 들어온 첫 미로에서만 (다시 듣기 버튼으로는 언제든)
      if (params.guide) sayTimer = setTimeout(guide, 500);
    },
    leave: function () {
      clearTimeout(sayTimer);
      clearTimeout(arriveTimer);
      arriveTimer = 0;
      arriving = false;
      player.stop();
      M.sound.stop();
    }
  };
})();
