/* 2. 미로 플레이 화면
 * 2단계: 미로 생성과 그리기. 3단계에서 손가락 끌기 조작이 붙는다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el, board, hero, goal, sayTimer = 0;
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
    board.render(maze);
    // 주인공과 도착 친구 놓기 (4단계에서 캔버스 애니메이션 캐릭터로 교체)
    board.layer.innerHTML = '';
    goal = document.createElement('div');
    goal.className = 'board-goal hop';
    goal.innerHTML = M.art.rabbit();
    board.place(goal, maze.goal.x, maze.goal.y, 0.95, 1.24);
    hero = document.createElement('div');
    hero.className = 'board-hero';
    hero.innerHTML = M.art.hero({ photo: null });
    board.place(hero, maze.start.x, maze.start.y, 0.9, 1.35);
    board.layer.appendChild(goal);
    board.layer.appendChild(hero);
    // 임시: 토끼를 탭하면 도착한 것으로 친다 (3단계에서 실제 도착 판정으로 교체)
    U.onTap(goal, function () { M.app.show('celebrate'); });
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

  function guide() {
    U.replayClass(U.$('#play-bubble', el), 'wiggle');
    M.sound.say(GUIDE);
  }

  M.screens.play = {
    id: 'screen-play',
    init: function (root) {
      U = M.util;
      el = root;
      board = M.Board(U.$('#board-area', el));
      U.onTap(U.$('#play-home', el), function () { M.app.show('start'); });
      U.onTap(U.$('#play-say', el), guide);
      U.onTap(U.$('#play-new', el), function () {
        buildMaze(true);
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
      M.sound.stop();
    }
  };
})();
