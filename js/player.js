/* M.Player — 주인공 이동과 손가락 조작.
 *
 * 조작: 판(또는 그 주변)을 손가락으로 누르고 있으면 주인공이 손가락 쪽으로 한 칸씩 따라간다.
 *   - 손가락이 지금 칸 가운데에서 많이 벗어난 축으로 먼저 가 보고, 막혀 있으면 다른 축으로 가 본다(관대한 판정).
 *   - 둘 다 막혔으면 멈추고 살짝 찌그러진다(bump). 실패·벌칙 없음.
 *   - 짧게 탭하면 탭한 쪽으로 한 칸 간다.
 * 이동: 칸 사이를 STEP_MS 동안 ease로 미끄러지듯 이동, 이동 중엔 통통 튄다. 왼쪽으로 가면 좌우 반전.
 * 발자국: 떠나는 칸에 분홍 발자국을 남긴다.
 * 캐릭터 자세(걷기·부딪힘·만세)는 M.rig 상태 머신이 맡는다(js/rig.js). */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

  var STEP_MS = 200;
  // 손가락 감도 (부모 설정 control.sens). 값은 칸 크기에 대한 비율.
  //   go  : 손가락이 이만큼 벗어나면 그쪽으로 간다
  //   side: 막혔을 때 다른 축을 시도하는 최소 거리
  //   push: 이만큼 밀고 있는데 못 가면 부딪힘 표시
  var SENS = {
    easy:    { go: 0.32, side: 0.16, push: 0.5 },   // 잘 따라와요
    normal:  { go: 0.42, side: 0.22, push: 0.55 },  // 보통 (3단계에서 맞춘 값)
    careful: { go: 0.55, side: 0.3, push: 0.65 }    // 신중하게 (손가락이 많이 움직여야 감)
  };
  var T_TAP = 0.28; // 짧은 탭은 조금 덜 벗어나도 인정
  function th() {
    var c = M.store && M.store.data.control;
    return SENS[c && c.sens] || SENS.normal;
  }
  var BUMP_GAP = 600; // 부딪힘 표시 최소 간격(ms)

  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  /**
   * board: M.Board, surface: 터치를 받을 요소(판 영역), opts: { onStep, onBump, onArrive }
   */
  M.Player = function (board, surface, opts) {
    opts = opts || {};
    var maze = null;
    var cell = { x: 0, y: 0 };
    var facing = 1;
    var anim = null;     // { from, to, dir, t0 }
    var locked = true;
    var raf = 0;
    var finger = null;   // { id, x, y, t0, steps }
    var lastBump = 0;
    var stats = null;
    var role = 'kid';    // kid: 여자아이가 걷는다 / friend: 친구(토끼·엄마 아빠 사진 등)가 걷는다
    var actT = 0;

    // 요소 구조: el(위치) > flip(좌우 반전) > squash > 부위별 캐릭터(.rig.girl)
    var el = document.createElement('div');
    el.className = 'board-hero';
    var flip = document.createElement('div');
    flip.className = 'hero-flip';
    var squash = document.createElement('div');
    squash.className = 'hero-squash';
    flip.appendChild(squash);
    el.appendChild(flip);

    function size() {
      var c = board.cell;
      return { w: c * 0.9, h: c * 1.35 };
    }

    function render(fx, fy, hop) {
      var s = size();
      el.style.width = s.w + 'px';
      el.style.height = s.h + 'px';
      el.style.transform = 'translate(' + (fx - s.w / 2).toFixed(1) + 'px,' + (fy - s.h - (hop || 0)).toFixed(1) + 'px)';
      flip.style.transform = 'scaleX(' + facing + ')';
    }
    function foot(x, y) {
      var p = board.cellCenter(x, y);
      return { x: p.x, y: p.y + board.cell * 0.36 };
    }
    /** 걷는 캐릭터 그림: 여자아이 또는 지금 친구 */
    function actorArt() {
      return role === 'friend' ? M.art.friend() : M.art.hero({}); // 아이 사진이 있으면 그 얼굴
    }
    /** 자세 바꾸기. 여자아이는 M.rig 상태 머신, 친구는 CSS(data-act)로 통통 걷기·찌그러짐·만세 */
    function act(state, ms) {
      M.rig.set(squash, state, ms);
      if (role !== 'friend') return;
      clearTimeout(actT);
      squash.setAttribute('data-act', state);
      if (state === 'cheer') {
        var r = squash.querySelector('.rig');
        if (r) r.classList.add('cheer');
        return;
      }
      actT = setTimeout(function () { squash.removeAttribute('data-act'); }, state === 'walk' ? ms : 450);
    }
    function place() {
      var f = foot(cell.x, cell.y);
      render(f.x, f.y, 0);
    }

    /* ----- 한 칸 이동 ----- */
    function tryStep(dir) {
      if (anim || locked || !maze.canMove(cell.x, cell.y, dir)) return false;
      var d = M.maze.DIRS.filter(function (k) { return k.name === dir; })[0];
      var to = { x: cell.x + d.dx, y: cell.y + d.dy };
      // 8-3 규칙: 잠긴 문·길을 건너는 무당벌레는 벽처럼 막는다 (열쇠가 있으면 gate가 문을 열고 통과시킴)
      if (opts.gate && !opts.gate({ x: cell.x, y: cell.y }, to, dir)) return false;
      if (d.dx) facing = d.dx;
      board.addFootprint(cell.x, cell.y, dir);
      anim = { from: { x: cell.x, y: cell.y }, to: to, dir: dir, t0: performance.now() };
      stats.steps++;
      if (finger) finger.steps++;
      act('walk', STEP_MS + 90);
      dust(cell.x, cell.y, d.dx);
      if (opts.onStep) opts.onStep(dir, to);
      return true;
    }

    /** 발밑 먼지: 떠나는 칸의 발 위치에 작은 구름 세 개가 퍼지며 사라진다 */
    function dust(x, y, dx) {
      var f = foot(x, y), c = board.cell;
      var puff = document.createElement('div');
      puff.className = 'dust';
      puff.style.left = f.x + 'px';
      puff.style.top = f.y + 'px';
      puff.style.setProperty('--d', (c * 0.13).toFixed(1) + 'px');
      puff.style.setProperty('--back', (-(dx || 0) * c * 0.12).toFixed(1) + 'px');
      puff.innerHTML = '<i></i><i></i><i></i>';
      board.layer.appendChild(puff);
      setTimeout(function () { if (puff.parentNode) puff.parentNode.removeChild(puff); }, 520);
    }

    function bump(dir) {
      var now = performance.now();
      if (now - lastBump < BUMP_GAP) return;
      lastBump = now;
      stats.bumps++;
      act('bump');
      if (opts.onBump) opts.onBump(dir);
    }

    /** 손가락(판 좌표) 쪽으로 갈 방향을 정해 한 칸 시도. 결과: 'moved' | 'blocked' | 'near' */
    function steerToward(px, py, allowBump, goAt) {
      var T = th(), GO = goAt || T.go, SIDE = T.side, PUSH = T.push;
      var c = board.cell, ctr = board.cellCenter(cell.x, cell.y);
      var dx = px - ctr.x, dy = py - ctr.y;
      var ax = Math.abs(dx), ay = Math.abs(dy);
      var hDir = dx > 0 ? 'right' : 'left', vDir = dy > 0 ? 'down' : 'up';
      var first = ax >= ay ? hDir : vDir, second = ax >= ay ? vDir : hDir;
      var big = Math.max(ax, ay), small = Math.min(ax, ay);
      if (big < c * GO) return 'near';
      if (tryStep(first) || (small >= c * SIDE && tryStep(second))) {
        if (finger) finger.bumped = null;
        return 'moved';
      }
      // 같은 쪽으로 계속 밀고 있으면 한 번만 부딪힘 표시
      if (allowBump && big >= c * PUSH && !anim && (!finger || finger.bumped !== first)) {
        if (finger) finger.bumped = first;
        bump(first);
      }
      return 'blocked';
    }

    /* ----- 애니메이션 루프 ----- */
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (anim) {
        var k = Math.min(1, (now - anim.t0) / STEP_MS);
        var e = ease(k);
        var a = foot(anim.from.x, anim.from.y), b = foot(anim.to.x, anim.to.y);
        render(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, Math.sin(Math.PI * k) * board.cell * 0.12);
        if (k < 1) return;
        cell = anim.to;
        anim = null;
        place();
        if (opts.onEnter) opts.onEnter(cell);
        // 도착점이 잠겨 있으면(별을 다 모아야 열림) 그냥 서 있는다
        if (cell.x === maze.goal.x && cell.y === maze.goal.y && (!opts.canArrive || opts.canArrive())) {
          arrive();
          return;
        }
      }
      if (finger && !locked) steerToward(finger.x, finger.y, true);
    }

    function arrive() {
      locked = true;
      finger = null;
      stats.ms = Math.round(performance.now() - stats.t0);
      stats.optimal = maze.pathLength;
      board.addFootprint(cell.x, cell.y, 'up');
      act('cheer');
      if (opts.onArrive) opts.onArrive(stats);
    }

    /* ----- 손가락 입력 ----- */
    surface.addEventListener('pointerdown', function (e) {
      if (finger || locked) return;
      try { surface.setPointerCapture(e.pointerId); } catch (_) {}
      var p = board.toBoard(e.clientX, e.clientY);
      finger = { id: e.pointerId, x: p.x, y: p.y, t0: performance.now(), steps: 0 };
    });
    surface.addEventListener('pointermove', function (e) {
      if (!finger || e.pointerId !== finger.id) return;
      var p = board.toBoard(e.clientX, e.clientY);
      finger.x = p.x;
      finger.y = p.y;
    });
    function release(e) {
      if (!finger || e.pointerId !== finger.id) return;
      var f = finger;
      finger = null;
      // 짧은 탭인데 아직 한 칸도 안 움직였다면: 탭한 쪽으로 한 칸 (조금 덜 벗어나도 인정)
      if (!locked && f.steps === 0 && performance.now() - f.t0 < 400 && !anim) {
        var c = board.cell, ctr = board.cellCenter(cell.x, cell.y);
        var dx = f.x - ctr.x, dy = f.y - ctr.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) >= c * 0.28) {
          steerToward(f.x, f.y, true, T_TAP);
        }
      }
    }
    surface.addEventListener('pointerup', release);
    surface.addEventListener('pointercancel', release);

    /* ----- 키보드(컴퓨터에서 시험용): 화살표 ----- */
    var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    document.addEventListener('keydown', function (e) {
      if (locked || !KEYS[e.key]) return;
      e.preventDefault();
      if (!tryStep(KEYS[e.key])) bump(KEYS[e.key]);
    });

    return {
      el: el,
      /** 새 미로에서 출발점에 세운다. who: 'kid'(여자아이가 걷기, 기본) | 'friend'(친구가 걷기) */
      start: function (m, who) {
        maze = m;
        role = who === 'friend' ? 'friend' : 'kid';
        cell = { x: m.start.x, y: m.start.y };
        facing = 1;
        anim = null;
        finger = null;
        clearTimeout(actT);
        squash.className = 'hero-squash';
        squash.removeAttribute('data-act');
        squash.innerHTML = actorArt();
        board.clearFootprints();
        board.layer.appendChild(el);
        stats = { steps: 0, bumps: 0, t0: performance.now(), ms: 0, optimal: m.pathLength };
        place();
        locked = false;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      },
      /** 설정 화면에서 돌아왔을 때: 그 자리에서 이어서 (사진·원피스가 바뀌었을 수 있어 그림만 새로) */
      resume: function () {
        if (!maze) return;
        anim = null;
        finger = null;
        squash.removeAttribute('data-act');
        squash.innerHTML = actorArt();
        place();
        locked = false;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      },
      stop: function () {
        locked = true;
        finger = null;
        cancelAnimationFrame(raf);
      },
      /** 창 크기가 바뀌어 칸 크기가 달라졌을 때 */
      relayout: function () { if (maze && !anim) place(); },
      get cell() { return { x: cell.x, y: cell.y }; },
      /** 칸 (x,y)에 주인공이 있거나 그 칸을 드나드는 중인지 (무당벌레가 기다릴 때 씀) */
      busy: function (x, y) {
        function at(c) { return c && c.x === x && c.y === y; }
        return at(cell) || (anim && (at(anim.from) || at(anim.to)));
      },
      get role() { return role; },
      get stats() { return stats; },
      tryStep: tryStep
    };
  };
})();
