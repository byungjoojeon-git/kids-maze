/* 2. 미로 플레이 화면
 * 2단계: 미로 생성과 그리기. 3단계에서 손가락 끌기 조작이 붙는다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el, board, player, goal, sayTimer = 0, arriveTimer = 0, arriving = false;
  var GUIDE = '토끼한테 가 보자!';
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

  function buildMaze(fresh) {
    var d = M.store.data;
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
    cheered = { mid: false, near: false };
    board.render(maze);
    // 도착 친구 + 주인공
    board.layer.innerHTML = '';
    goal = document.createElement('div');
    goal.className = 'board-goal hop';
    goal.innerHTML = M.art.rabbit();
    board.place(goal, maze.goal.x, maze.goal.y, 0.95, 1.24);
    board.layer.appendChild(goal);
    player.start(maze);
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

  /* 가는 길에 한두 번 응원: 정답 길의 절반을 넘었을 때, 도착 두 칸 전. 짧은 미로에서는 안 한다. */
  var cheered = { mid: false, near: false };
  function encourage(to) {
    var maze = M.maze.current, path = maze.path, n = path.length - 1;
    if (n < 8) return;
    var i = -1;
    for (var k = 0; k < path.length; k++) if (path[k].x === to.x && path[k].y === to.y) { i = k; break; }
    if (i < 0) return;
    if (!cheered.near && i === n - 2) {
      cheered.near = cheered.mid = true;
      M.sound.say('거의 다 왔어!', { key: 'cheer' });
    } else if (!cheered.mid && i >= Math.ceil(n / 2) && i < n - 2) {
      cheered.mid = true;
      M.sound.say(M.sound.cheerLine(), { key: 'cheer' });
    }
  }

  function guide() {
    U.replayClass(U.$('#play-bubble', el), 'wiggle');
    M.sound.say(GUIDE, { key: 'guide' });
  }

  M.screens.play = {
    id: 'screen-play',
    init: function (root) {
      U = M.util;
      el = root;
      var area = U.$('#board-area', el);
      board = M.Board(area);
      player = M.Player(board, area, {
        onStep: function (dir, to) {
          M.sound.sfx('step');
          encourage(to);
        },
        onBump: function () { M.sound.sfx('bump'); },
        onArrive: function (stats) {
          // 8단계 자동 난이도에서 쓸 기록
          M.lastResult = {
            size: M.maze.current.w, steps: stats.steps, optimal: stats.optimal,
            bumps: stats.bumps, ms: stats.ms
          };
          if (window.console) console.info('[arrive]', JSON.stringify(M.lastResult));
          M.sound.stop();
          M.sound.sfx('arrive');
          M.music.duck(1600);
          arriving = true;
          goal.classList.remove('hop');
          goal.classList.add('jump');
          goal.firstChild.classList.add('cheer'); // 토끼도 귀를 들고 만세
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
      buildMaze(params.fresh !== false);
      U.replayClass(board.el, 'pop-in');
      U.$('#play-stars', el).textContent = '0';
      clearTimeout(sayTimer);
      sayTimer = setTimeout(guide, 500);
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
