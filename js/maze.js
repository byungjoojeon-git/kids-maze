/* M.maze — 미로 생성과 분석 (그리기와 분리된 순수 로직).
 *
 * 칸마다 벽을 비트로 저장한다: N=1, E=2, S=4, W=8 (비트가 켜져 있으면 벽이 있음).
 * 생성: 랜덤 Prim(기본) 또는 Kruskal — 둘 다 갈림길과 짧은 막다른 길이 많다.
 * 순환로: loops 비율만큼 벽을 더 뚫는다(선택).
 * 도착점: 출발점에서 BFS로 가장 먼 칸.
 * 난이도 점수: 정답 경로 길이 + 1.5 × 막다른 길 개수. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

  var N = 1, E = 2, S = 4, W = 8;
  var DIRS = [
    { bit: N, dx: 0, dy: -1, opp: S, name: 'up' },
    { bit: E, dx: 1, dy: 0, opp: W, name: 'right' },
    { bit: S, dx: 0, dy: 1, opp: N, name: 'down' },
    { bit: W, dx: -1, dy: 0, opp: E, name: 'left' }
  ];

  /** 같은 seed면 같은 미로가 나오는 난수 (mulberry32). */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function Grid(w, h) {
    this.w = w;
    this.h = h;
    this.walls = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) this.walls[i] = N | E | S | W;
  }
  Grid.prototype.inside = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; };
  Grid.prototype.idx = function (x, y) { return y * this.w + x; };
  Grid.prototype.carve = function (x, y, d) {
    this.walls[this.idx(x, y)] &= ~d.bit;
    this.walls[this.idx(x + d.dx, y + d.dy)] &= ~d.opp;
  };
  Grid.prototype.hasWall = function (x, y, bit) { return (this.walls[this.idx(x, y)] & bit) !== 0; };
  /** (x,y)에서 dir('up'|'right'|'down'|'left' 또는 DIRS 항목) 쪽으로 갈 수 있는지. */
  Grid.prototype.canMove = function (x, y, dir) {
    var d = typeof dir === 'string' ? DIR_BY_NAME[dir] : dir;
    if (!d || !this.inside(x, y) || !this.inside(x + d.dx, y + d.dy)) return false;
    return !this.hasWall(x, y, d.bit);
  };
  Grid.prototype.openCount = function (x, y) {
    var w = this.walls[this.idx(x, y)], n = 0;
    for (var i = 0; i < 4; i++) if (!(w & DIRS[i].bit)) n++;
    return n;
  };
  var DIR_BY_NAME = {};
  DIRS.forEach(function (d) { DIR_BY_NAME[d.name] = d; });

  /* ----- 랜덤 Prim: 연결된 영역 옆의 칸을 하나씩 무작위로 붙인다 ----- */
  function prim(g, r, sx, sy) {
    var inMaze = new Uint8Array(g.w * g.h);
    var frontier = [];
    var inFrontier = new Uint8Array(g.w * g.h);
    function add(x, y) {
      inMaze[g.idx(x, y)] = 1;
      DIRS.forEach(function (d) {
        var nx = x + d.dx, ny = y + d.dy;
        if (g.inside(nx, ny) && !inMaze[g.idx(nx, ny)] && !inFrontier[g.idx(nx, ny)]) {
          inFrontier[g.idx(nx, ny)] = 1;
          frontier.push([nx, ny]);
        }
      });
    }
    add(sx, sy);
    while (frontier.length) {
      var k = Math.floor(r() * frontier.length);
      var cell = frontier[k];
      frontier[k] = frontier[frontier.length - 1];
      frontier.pop();
      var x = cell[0], y = cell[1];
      var links = DIRS.filter(function (d) {
        var nx = x + d.dx, ny = y + d.dy;
        return g.inside(nx, ny) && inMaze[g.idx(nx, ny)];
      });
      g.carve(x, y, links[Math.floor(r() * links.length)]);
      add(x, y);
    }
  }

  /* ----- 랜덤 Kruskal: 벽을 섞어 두고, 서로 다른 무리를 잇는 벽만 허문다 ----- */
  function kruskal(g, r) {
    var parent = new Int32Array(g.w * g.h);
    for (var i = 0; i < parent.length; i++) parent[i] = i;
    function find(a) {
      while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
      return a;
    }
    var edges = [];
    for (var y = 0; y < g.h; y++) {
      for (var x = 0; x < g.w; x++) {
        if (x < g.w - 1) edges.push([x, y, DIRS[1]]);
        if (y < g.h - 1) edges.push([x, y, DIRS[2]]);
      }
    }
    shuffle(edges, r).forEach(function (e) {
      var a = find(g.idx(e[0], e[1])), b = find(g.idx(e[0] + e[2].dx, e[1] + e[2].dy));
      if (a !== b) { parent[a] = b; g.carve(e[0], e[1], e[2]); }
    });
  }

  /* ----- 깊이 우선(DFS): 한 방향으로 길게 파고들다 막히면 되돌아온다 → 구불구불 긴 길, 갈림길 적음 ----- */
  function dfs(g, r, sx, sy) {
    var seen = new Uint8Array(g.w * g.h);
    var stack = [[sx, sy]];
    seen[g.idx(sx, sy)] = 1;
    while (stack.length) {
      var top = stack[stack.length - 1], x = top[0], y = top[1];
      var next = DIRS.filter(function (d) {
        var nx = x + d.dx, ny = y + d.dy;
        return g.inside(nx, ny) && !seen[g.idx(nx, ny)];
      });
      if (!next.length) { stack.pop(); continue; }
      var d = next[Math.floor(r() * next.length)];
      g.carve(x, y, d);
      seen[g.idx(x + d.dx, y + d.dy)] = 1;
      stack.push([x + d.dx, y + d.dy]);
    }
  }

  /* ----- 순환로: 남아 있는 안쪽 벽 중 일부를 더 허문다 ----- */
  function addLoops(g, r, ratio) {
    if (!ratio) return 0;
    var walls = [];
    for (var y = 0; y < g.h; y++) {
      for (var x = 0; x < g.w; x++) {
        if (x < g.w - 1 && g.hasWall(x, y, E)) walls.push([x, y, DIRS[1]]);
        if (y < g.h - 1 && g.hasWall(x, y, S)) walls.push([x, y, DIRS[2]]);
      }
    }
    var count = Math.min(walls.length, Math.round(g.w * g.h * ratio));
    shuffle(walls, r).slice(0, count).forEach(function (e) { g.carve(e[0], e[1], e[2]); });
    return count;
  }

  /** BFS: 각 칸까지 걸음 수와 이전 칸. block: 막을 통로 하나 {x, y, x2, y2} (문 자리 시험용) */
  function bfs(g, sx, sy, block) {
    var dist = new Int32Array(g.w * g.h).fill(-1);
    var prev = new Int32Array(g.w * g.h).fill(-1);
    var q = [g.idx(sx, sy)];
    dist[q[0]] = 0;
    for (var head = 0; head < q.length; head++) {
      var i = q[head], x = i % g.w, y = (i / g.w) | 0;
      for (var k = 0; k < 4; k++) {
        var d = DIRS[k];
        if (!g.canMove(x, y, d)) continue;
        var j = g.idx(x + d.dx, y + d.dy);
        if (dist[j] !== -1) continue;
        if (block && crosses(block, x, y, x + d.dx, y + d.dy)) continue;
        dist[j] = dist[i] + 1;
        prev[j] = i;
        q.push(j);
      }
    }
    return { dist: dist, prev: prev };
  }
  /** 칸 (ax,ay)→(bx,by) 이동이 통로 e({x,y,x2,y2})를 지나는지 (방향 무관) */
  function crosses(e, ax, ay, bx, by) {
    return (ax === e.x && ay === e.y && bx === e.x2 && by === e.y2) ||
      (ax === e.x2 && ay === e.y2 && bx === e.x && by === e.y);
  }

  /** 출발점 기준으로 도착점·정답 경로·막다른 길·점수를 채운다. */
  function analyze(g) {
    var b = bfs(g, g.start.x, g.start.y);
    // 도착점: 걸어서 가장 먼 칸 근처(최대의 80% 이상) 중에서 화면에서도 가장 먼 칸.
    // (구불구불한 미로는 걸어서 가장 먼 칸이 출발점 바로 옆 벽 너머일 때가 있어, 아이가 헷갈리지 않게)
    var max = 0;
    for (var i = 0; i < b.dist.length; i++) if (b.dist[i] > max) max = b.dist[i];
    var far = -1, farKey = -1;
    for (i = 0; i < b.dist.length; i++) {
      if (b.dist[i] < max * 0.8) continue;
      var key = (Math.abs(i % g.w - g.start.x) + Math.abs(((i / g.w) | 0) - g.start.y)) * 10000 + b.dist[i];
      if (key > farKey) { farKey = key; far = i; }
    }
    g.goal = { x: far % g.w, y: (far / g.w) | 0 };
    g.dist = b.dist;

    var path = [];
    for (var c = far; c !== -1; c = b.prev[c]) path.push({ x: c % g.w, y: (c / g.w) | 0 });
    g.path = path.reverse();

    var dead = 0, forks = 0;
    for (var y = 0; y < g.h; y++) {
      for (var x = 0; x < g.w; x++) {
        var isEnd = (x === g.start.x && y === g.start.y) || (x === g.goal.x && y === g.goal.y);
        var open = g.openCount(x, y);
        if (open === 1 && !isEnd) dead++;
        if (open >= 3) forks++;
      }
    }
    g.deadEnds = dead;
    g.forks = forks;
    g.pathLength = g.path.length - 1; // 걸음 수
    g.score = Math.round((g.pathLength + 1.5 * dead) * 10) / 10;
    return g;
  }

  /**
   * 미로 하나 만들기.
   * opts: { w, h, seed, algo: 'prim'(짧은 길·갈림길 많음)|'kruskal'(중간)|'dfs'(긴 길·갈림길 적음), loops: 0~0.3, start: {x,y} }
   */
  function generate(opts) {
    var w = Math.max(2, opts.w | 0), h = Math.max(2, (opts.h || opts.w) | 0);
    var seed = (opts.seed >>> 0) || 1;
    var r = rng(seed);
    var g = new Grid(w, h);
    g.seed = seed;
    g.algo = opts.algo === 'kruskal' || opts.algo === 'dfs' ? opts.algo : 'prim';
    g.start = opts.start || { x: 0, y: 0 };
    if (g.algo === 'kruskal') kruskal(g, r);
    else if (g.algo === 'dfs') dfs(g, r, g.start.x, g.start.y);
    else prim(g, r, g.start.x, g.start.y);
    g.loopsAdded = addLoops(g, r, opts.loops || 0);
    analyze(g);
    placeStars(g, rng(seed ^ 0x5bd1e995));
    placeExtras(g, rng(seed ^ 0x27d4eb2f));
    return g;
  }

  /** 8-3 규칙용 자리 (쓸지는 플레이 화면이 정한다. 항상 계산해 두어 seed가 같으면 같은 자리)
   *  g.door  {x, y, x2, y2, dir}: 정답 길 55~70% 쯤의 통로. 가능하면 이 문을 지나야만 도착점에 갈 수 있는 곳
   *  g.key   {x, y}: 문을 지나지 않고 갈 수 있는 막다른 길 끝(없으면 문 앞 정답 길 위). 별·출발점 옆 제외
   *  g.mover {x, y, axis}: 정답 길의 곧은 칸(양옆이 덤불). 무당벌레가 덤불에서 나와 길을 가로질러 건넌다
   *          axis 'v' = 위아래로 건넘(길이 가로), 'h' = 좌우로 건넘(길이 세로) */
  function placeExtras(g, r) {
    var P = g.path, L = P.length - 1;
    g.door = g.key = g.mover = null;
    function k(c) { return c.x + ',' + c.y; }
    var star = {}, onP = {};
    (g.stars || []).forEach(function (s) { star[k(s)] = 1; });
    P.forEach(function (c, i) { onP[k(c)] = i + 1; });
    var goalI = g.idx(g.goal.x, g.goal.y);

    // 1) 문과 열쇠
    if (L >= 6) {
      var cand = [];
      for (var i = Math.max(2, Math.round(L * 0.45)); i <= Math.min(L - 2, Math.round(L * 0.75)); i++) cand.push(i);
      cand.sort(function (a, b) { return Math.abs(a - 0.6 * L) - Math.abs(b - 0.6 * L); });
      for (var pass = 0; pass < 2 && !g.door; pass++) {
        for (var ci = 0; ci < cand.length && !g.door; ci++) {
          var a = P[cand[ci]], b = P[cand[ci] + 1];
          var e = { x: a.x, y: a.y, x2: b.x, y2: b.y };
          var dist = bfs(g, g.start.x, g.start.y, e).dist;
          if (pass === 0 && dist[goalI] !== -1) continue; // 돌아가는 길로 문을 피할 수 있으면 다음 후보
          var ends = [];
          for (var y = 0; y < g.h; y++) {
            for (var x = 0; x < g.w; x++) {
              var di = dist[g.idx(x, y)];
              if (di < 3 || star[x + ',' + y] || onP[x + ',' + y] || g.openCount(x, y) !== 1) continue;
              ends.push({ x: x, y: y });
            }
          }
          var key = ends.length ? ends[Math.floor(r() * ends.length)] : null;
          if (!key) { // 막다른 길이 없으면 문 앞 정답 길 위(가운데쯤)
            for (var j = Math.round(cand[ci] / 2); j >= 2 && !key; j--) if (!star[k(P[j])]) key = P[j];
          }
          if (!key) continue;
          var dd = DIRS.filter(function (q) { return q.dx === b.x - a.x && q.dy === b.y - a.y; })[0];
          e.dir = dd.name;
          g.door = e;
          g.key = { x: key.x, y: key.y };
        }
      }
    }

    // 2) 무당벌레가 건너는 칸
    var want = g.door ? 0.35 : 0.5, best = null, bestD = 1e9;
    for (var m = 3; m <= L - 2; m++) {
      var c = P[m], p = P[m - 1], n = P[m + 1];
      if (star[k(c)] || g.openCount(c.x, c.y) !== 2) continue;
      if (g.key && g.key.x === c.x && g.key.y === c.y) continue;
      if (g.door && ((c.x === g.door.x && c.y === g.door.y) || (c.x === g.door.x2 && c.y === g.door.y2))) continue;
      var axis = p.y === n.y ? 'v' : p.x === n.x ? 'h' : null; // 곧은 칸만
      if (!axis) continue;
      var dm = Math.abs(m - want * L) + r() * 0.5;
      if (dm < bestD) { bestD = dm; best = { x: c.x, y: c.y, axis: axis }; }
    }
    g.mover = best;
  }

  /** 열쇠와 문 규칙을 쓰는 판에서 부른다: 돌아가는 길로 문을 피해 갈 수 있으면, 피해 가는 통로를 덤불로 막아
   *  "문을 지나야만 도착점에 갈 수 있게" 만든다. 모든 칸은 그대로 갈 수 있다.
   *  방법: 모든 칸을 가장 가까운 정답 길 칸에 묶고(정답 길 칸에서 동시에 BFS), 문 앞쪽 묶음과 뒤쪽 묶음 사이의
   *  통로 중 문이 아닌 것을 막는다. 각 묶음은 BFS 나무로 이어져 있어 안쪽은 끊기지 않는다.
   *  열쇠가 문 뒤쪽 묶음에 있었으면 앞쪽 막다른 길로 옮긴다. 같은 미로면 늘 같은 결과. 돌려주는 값: 막은 통로 수 */
  function sealDoor(g) {
    var d = g.door;
    if (!d || g.sealed) return 0;
    g.sealed = true;
    var goalI = g.idx(g.goal.x, g.goal.y);
    if (bfs(g, g.start.x, g.start.y, d).dist[goalI] === -1) return 0; // 이미 문을 지나야만 감
    var P = g.path, di = -1;
    for (var i = 0; i + 1 < P.length; i++) {
      if (P[i].x === d.x && P[i].y === d.y && P[i + 1].x === d.x2 && P[i + 1].y === d.y2) { di = i; break; }
    }
    if (di < 0) return 0;
    var lab = new Int32Array(g.w * g.h).fill(-1), q = [];
    P.forEach(function (c, k) { var j = g.idx(c.x, c.y); lab[j] = k; q.push(j); });
    for (var head = 0; head < q.length; head++) {
      var a = q[head], ax = a % g.w, ay = (a / g.w) | 0;
      for (var t = 0; t < 4; t++) {
        var dd = DIRS[t];
        if (!g.canMove(ax, ay, dd)) continue;
        var b = g.idx(ax + dd.dx, ay + dd.dy);
        if (lab[b] !== -1) continue;
        lab[b] = lab[a];
        q.push(b);
      }
    }
    var closed = 0;
    for (var y = 0; y < g.h; y++) {
      for (var x = 0; x < g.w; x++) {
        for (t = 1; t <= 2; t++) { // 오른쪽·아래 통로만 보면 모든 통로를 한 번씩 본다
          var e = DIRS[t];
          if (!g.canMove(x, y, e) || crosses(d, x, y, x + e.dx, y + e.dy)) continue;
          var s1 = lab[g.idx(x, y)] <= di, s2 = lab[g.idx(x + e.dx, y + e.dy)] <= di;
          if (s1 === s2) continue;
          g.walls[g.idx(x, y)] |= e.bit;
          g.walls[g.idx(x + e.dx, y + e.dy)] |= e.opp;
          closed++;
        }
      }
    }
    // 열쇠는 문을 지나지 않고 갈 수 있어야 한다
    var dist = bfs(g, g.start.x, g.start.y, d).dist;
    if (g.key && dist[g.idx(g.key.x, g.key.y)] === -1) {
      var star = {}, onP = {}, ends = [];
      (g.stars || []).forEach(function (s) { star[s.x + ',' + s.y] = 1; });
      P.forEach(function (c) { onP[c.x + ',' + c.y] = 1; });
      for (y = 0; y < g.h; y++) {
        for (x = 0; x < g.w; x++) {
          var dv = dist[g.idx(x, y)];
          if (dv < 3 || star[x + ',' + y] || onP[x + ',' + y] || g.openCount(x, y) !== 1) continue;
          ends.push({ x: x, y: y });
        }
      }
      var key = ends.length ? ends[Math.floor(rng(g.seed ^ 0x9e3779b9)() * ends.length)] : null;
      for (var j = Math.round(di / 2); j >= 2 && !key; j--) if (!star[P[j].x + ',' + P[j].y]) key = P[j];
      g.key = key ? { x: key.x, y: key.y } : { x: P[1].x, y: P[1].y };
    }
    return closed;
  }

  /** 길 위의 별: 크기의 절반쯤(6×6 → 3개, 12×12 → 6개).
   *  절반은 정답 길에 고르게(따라가면 자연스럽게 모임), 나머지는 막다른 길 끝(둘러보면 찾음).
   *  출발점 바로 옆·도착점에는 두지 않고, 별끼리는 붙지 않게 한다. */
  function placeStars(g, r) {
    var n = Math.max(2, Math.round(g.w / 2));
    var stars = [];
    function key(c) { return c.x + ',' + c.y; }
    var taken = {};
    function ok(c) {
      if (taken[key(c)]) return false;
      if (c.x === g.goal.x && c.y === g.goal.y) return false;
      if (g.dist[g.idx(c.x, c.y)] < 2) return false; // 출발점과 그 옆 칸
      for (var i = 0; i < stars.length; i++) {
        if (Math.abs(stars[i].x - c.x) + Math.abs(stars[i].y - c.y) < 2) return false;
      }
      return true;
    }
    function add(c) { stars.push({ x: c.x, y: c.y }); taken[key(c)] = 1; }

    // 1) 정답 길 위에 고르게
    var onPath = Math.ceil(n / 2), P = g.path;
    for (var k = 1; k <= onPath; k++) {
      var at = Math.round((k * (P.length - 1)) / (onPath + 1));
      for (var t = 0; t < P.length; t++) { // 자리가 안 되면 가까운 칸으로
        var j = at + (t % 2 ? -(t + 1) / 2 : t / 2);
        if (j > 0 && j < P.length - 1 && ok(P[j])) { add(P[j]); break; }
      }
    }
    // 2) 막다른 길 끝 (정답 길 밖)
    var onP = {};
    P.forEach(function (c) { onP[key(c)] = 1; });
    var ends = [];
    for (var y = 0; y < g.h; y++) {
      for (var x = 0; x < g.w; x++) {
        if (g.openCount(x, y) === 1 && !onP[x + ',' + y]) ends.push({ x: x, y: y });
      }
    }
    shuffle(ends, r);
    for (var e = 0; e < ends.length && stars.length < n; e++) if (ok(ends[e])) add(ends[e]);
    // 3) 그래도 모자라면 아무 길 칸
    for (var i = 0; i < g.w * g.h * 3 && stars.length < n; i++) {
      var c = { x: Math.floor(r() * g.w), y: Math.floor(r() * g.h) };
      if (ok(c)) add(c);
    }
    g.stars = stars;
  }

  /**
   * 같은 크기로 여러 개를 만들어 보고 목표 난이도에 맞는 것을 고른다.
   * opts.target: 0(가장 쉬운 후보) ~ 1(가장 어려운 후보), 기본 0.5.
   * 같은 seed면 항상 같은 결과.
   */
  function pick(opts) {
    var tries = opts.tries || 7;
    var base = (opts.seed >>> 0) || 1;
    var list = [];
    for (var i = 0; i < tries; i++) {
      var o = Object.assign({}, opts, { seed: (base + i * 2654435761) >>> 0 || 1 });
      list.push(generate(o));
    }
    list.sort(function (a, b) { return a.score - b.score; });
    var t = opts.target == null ? 0.5 : Math.max(0, Math.min(1, opts.target));
    var chosen = list[Math.round(t * (list.length - 1))];
    chosen.seed = base; // "한 번 더"는 base seed로 다시 만들면 같은 미로가 나온다
    chosen.scoreRange = [list[0].score, list[list.length - 1].score];
    return chosen;
  }

  function newSeed() {
    return ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
  }

  M.maze = {
    N: N, E: E, S: S, W: W, DIRS: DIRS,
    rng: rng, generate: generate, pick: pick, newSeed: newSeed, sealDoor: sealDoor,
    /** 칸 (x,y)에서 각 칸까지 걸음 수 (Int32Array, 갈 수 없으면 -1) */
    distances: function (g, x, y) { return bfs(g, x, y).dist; }
  };
})();
