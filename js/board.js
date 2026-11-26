/* M.Board — 미로판 그리기.
 * 캔버스에 길(크림색)과 덤불 벽을 한 번 그려 두고, 캐릭터·도착 친구는 그 위의 DOM 층에 놓는다.
 * 크기 단위는 무대 좌표(px). 캔버스는 기기 해상도(devicePixelRatio × 무대 배율)에 맞춰 선명하게 그린다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

  var COLOR = {
    path: '#fff7e0', pathEdge: '#e9cf98',
    bush: '#6cc56f', bushDark: '#3f9a4c', bushLight: '#93dc8a',
    startMat: '#ffd6de', goalMat: '#fff0b3', goalRing: '#ffc93c'
  };
  var MIN_CELL = 60, MAX_CELL = 112;

  /**
   * area: 판을 놓을 영역 요소(무대 좌표 크기를 가진 요소)
   * 반환: { render(maze), cellCenter(x,y), cell, el }
   */
  M.Board = function (area) {
    var el = document.createElement('div');
    el.className = 'board';
    var canvas = document.createElement('canvas');
    canvas.className = 'board-canvas';
    var trail = document.createElement('canvas'); // 발자국 층
    trail.className = 'board-canvas';
    var layer = document.createElement('div');
    layer.className = 'board-layer';
    el.appendChild(canvas);
    el.appendChild(trail);
    el.appendChild(layer);
    area.innerHTML = '';
    area.appendChild(el);

    var api = { el: el, layer: layer, cell: 0, pad: 0, maze: null };
    var prints = []; // 발자국 기록 [{x,y,dir}] — 다시 그릴 때 사용
    var dprNow = 1;

    function layout(maze) {
      var aw = area.clientWidth, ah = area.clientHeight;
      // 벽 두께 t = 0.2c, 바깥 여백 pad = t/2 + 3, 아래 그림자 ≈ 0.05c
      var c = Math.floor(Math.min((aw - 6) / (maze.w + 0.2), (ah - 6) / (maze.h + 0.25)));
      c = Math.min(MAX_CELL, c);
      if (c < MIN_CELL) c = MIN_CELL; // 레이아웃은 12×12까지 60px가 들어가도록 잡혀 있다
      var t = Math.max(12, Math.round(c * 0.2));
      var pad = Math.ceil(t / 2) + 3;
      api.cell = c;
      api.wall = t;
      api.pad = pad;
      api.width = maze.w * c + pad * 2;
      api.height = maze.h * c + pad * 2 + Math.round(t * 0.25);
    }

    function draw(maze) {
      var c = api.cell, t = api.wall, pad = api.pad;
      var dpr = Math.min(3, (window.devicePixelRatio || 1) * (M.util.scale || 1));
      dprNow = dpr;
      [canvas, trail].forEach(function (cv) {
        cv.width = Math.round(api.width * dpr);
        cv.height = Math.round(api.height * dpr);
        cv.style.width = api.width + 'px';
        cv.style.height = api.height + 'px';
      });
      drawPrints();
      var ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, api.width, api.height);

      var W = maze.w * c, H = maze.h * c;
      // 1) 길 바탕
      ctx.fillStyle = COLOR.path;
      roundRect(ctx, pad, pad, W, H, t * 0.6);
      ctx.fill();

      // 2) 출발·도착 자리 표시
      mat(ctx, maze.start, COLOR.startMat, null);
      mat(ctx, maze.goal, COLOR.goalMat, COLOR.goalRing);

      // 3) 벽 선분 모으기 (각 칸의 위·왼쪽 + 마지막 줄의 아래·오른쪽)
      var segs = [];
      for (var y = 0; y < maze.h; y++) {
        for (var x = 0; x < maze.w; x++) {
          var px = pad + x * c, py = pad + y * c;
          if (maze.hasWall(x, y, M.maze.N)) segs.push([px, py, px + c, py]);
          if (maze.hasWall(x, y, M.maze.W)) segs.push([px, py, px, py + c]);
          if (x === maze.w - 1 && maze.hasWall(x, y, M.maze.E)) segs.push([px + c, py, px + c, py + c]);
          if (y === maze.h - 1 && maze.hasWall(x, y, M.maze.S)) segs.push([px, py + c, px + c, py + c]);
        }
      }

      // 4) 길 테두리(#e9cf98) → 덤불 그림자 → 덤불 → 잎 하이라이트
      ctx.lineCap = 'round';
      ctx.strokeStyle = COLOR.pathEdge;
      ctx.lineWidth = t + 6;
      segs.forEach(function (s) { line(ctx, s); });

      var r = M.maze.rng(maze.seed ^ 0x9e3779b9);
      var puffs = [];
      segs.forEach(function (s) {
        var len = Math.hypot(s[2] - s[0], s[3] - s[1]);
        var n = Math.max(1, Math.round(len / (t * 0.75)));
        for (var k = 0; k <= n; k++) {
          puffs.push({
            x: s[0] + ((s[2] - s[0]) * k) / n,
            y: s[1] + ((s[3] - s[1]) * k) / n,
            r: (t / 2) * (1 + r() * 0.22),
            leaf: r() < 0.35
          });
        }
      });
      ctx.fillStyle = COLOR.bushDark;
      puffs.forEach(function (p) { circle(ctx, p.x, p.y + t * 0.22, p.r); });
      ctx.fillStyle = COLOR.bush;
      puffs.forEach(function (p) { circle(ctx, p.x, p.y, p.r); });
      ctx.fillStyle = COLOR.bushLight;
      puffs.forEach(function (p) {
        if (p.leaf) circle(ctx, p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.32);
      });
    }

    function mat(ctx, cell, fill, ring) {
      var c = api.cell, pad = api.pad;
      var cx = pad + cell.x * c + c / 2, cy = pad + cell.y * c + c / 2;
      ctx.fillStyle = fill;
      circle(ctx, cx, cy + c * 0.12, c * 0.38);
      if (ring) {
        ctx.strokeStyle = ring;
        ctx.lineWidth = Math.max(3, c * 0.05);
        ctx.setLineDash([c * 0.08, c * 0.07]);
        ctx.beginPath();
        ctx.arc(cx, cy + c * 0.12, c * 0.38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    /* ----- 분홍 발자국 ----- */
    var ANGLE = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
    function drawPrint(ctx, p) {
      var c = api.cell, cc = api.cellCenter(p.x, p.y);
      ctx.save();
      ctx.translate(cc.x, cc.y + c * 0.04);
      ctx.rotate(ANGLE[p.dir] || 0);
      ctx.fillStyle = '#ffb3c0';
      // 왼발(조금 뒤) · 오른발(조금 앞): 발바닥 + 뒤꿈치
      [[-c * 0.11, c * 0.1], [c * 0.11, -c * 0.08]].forEach(function (o) {
        ctx.beginPath();
        ctx.ellipse(o[0], o[1] - c * 0.03, c * 0.075, c * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(o[0], o[1] + c * 0.1, c * 0.05, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
    function drawPrints() {
      var ctx = trail.getContext('2d');
      ctx.setTransform(dprNow, 0, 0, dprNow, 0, 0);
      ctx.clearRect(0, 0, api.width, api.height);
      prints.forEach(function (p) { drawPrint(ctx, p); });
    }
    /** 칸 (x,y)에 dir 방향 발자국을 남긴다. 이미 있으면 그대로 둔다. */
    api.addFootprint = function (x, y, dir) {
      for (var i = 0; i < prints.length; i++) if (prints[i].x === x && prints[i].y === y) return;
      var p = { x: x, y: y, dir: dir };
      prints.push(p);
      var ctx = trail.getContext('2d');
      ctx.setTransform(dprNow, 0, 0, dprNow, 0, 0);
      drawPrint(ctx, p);
    };
    api.clearFootprints = function () {
      prints = [];
      drawPrints();
    };

    /** 화면 좌표 → 판 안 좌표(px). */
    api.toBoard = function (clientX, clientY) {
      var r = el.getBoundingClientRect();
      var s = r.width / api.width || 1;
      return { x: (clientX - r.left) / s, y: (clientY - r.top) / s };
    };

    /** 칸 (x,y)의 가운데 좌표 (판 안의 px). */
    api.cellCenter = function (x, y) {
      return { x: api.pad + x * api.cell + api.cell / 2, y: api.pad + y * api.cell + api.cell / 2 };
    };

    /** 판 위에 요소를 칸 기준으로 놓는다. 발이 칸 아래쪽에 오도록 bottom 기준. */
    api.place = function (node, x, y, wRatio, hRatio) {
      var c = api.cell, p = api.cellCenter(x, y);
      var w = c * wRatio, h = c * hRatio;
      node.style.width = w + 'px';
      node.style.height = h + 'px';
      node.style.left = p.x - w / 2 + 'px';
      node.style.top = p.y + c * 0.36 - h + 'px';
    };

    api.render = function (maze) {
      api.maze = maze;
      prints = [];
      layout(maze);
      el.style.width = api.width + 'px';
      el.style.height = api.height + 'px';
      draw(maze);
    };

    /** 배율(창 크기)이 바뀌면 같은 미로를 다시 선명하게 그린다. */
    api.redraw = function () { if (api.maze) draw(api.maze); };

    return api;
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function line(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(s[0], s[1]);
    ctx.lineTo(s[2], s[3]);
    ctx.stroke();
  }
})();
