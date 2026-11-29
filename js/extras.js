/* M.Extras — 8-3 놀이 규칙 (부모 설정 "규칙" 탭에서 켜고 끈다)
 *   열쇠와 문: 정답 길에 잠긴 나무 문. 막다른 길 끝의 열쇠를 주우면 문 앞에서 저절로 열린다.
 *   무당벌레: 정답 길의 곧은 칸을 덤불에서 덤불로 천천히 건넌다. 건너는 동안만 그 칸이 막힌다.
 *            주인공이 그 칸에 있으면 덤불에서 기다린다 → 갇히는 일이 없다.
 *   별 다 모으기: 별을 다 모을 때까지 도착점 친구가 비눗방울 안에 있다(닿아도 도착 아님). 다 모으면 톡 터진다.
 * 실패·벌칙 없음: 막히면 벽처럼 "뽁" + 살짝 흔들림, 가끔 안내 말. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

  var HINT_GAP = 6000;              // 같은 안내 말은 6초에 한 번까지
  var WAIT_MS = 2000, CROSS_MS = 2400, PEEK = 0.6; // 무당벌레: 덤불에서 기다림 / 건너는 시간 / 칸 가운데에서 덤불까지(칸 비율)

  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  /**
   * hooks: { say(text), sfx(name), keyCard(null|false|true), wiggleStars() }
   */
  M.Extras = function (board, hooks) {
    var maze = null, player = null, rules = {};
    var st = {}, els = {}, raf = 0, lastHint = {}, lastWiggle = {};

    function rm(n, ms) { setTimeout(function () { if (n && n.parentNode) n.parentNode.removeChild(n); }, ms || 0); }
    /** 가운데 (x,y)에 w×h 요소 */
    function box(x, y, w, h, cls, html) {
      var n = document.createElement('div');
      n.className = cls;
      n.innerHTML = html;
      n.style.width = w + 'px';
      n.style.height = h + 'px';
      n.style.left = x - w / 2 + 'px';
      n.style.top = y - h / 2 + 'px';
      board.layer.appendChild(n);
      return n;
    }
    function hint(kind, text) {
      var now = performance.now();
      if (lastHint[kind] && now - lastHint[kind] < HINT_GAP) return;
      lastHint[kind] = now;
      if (text) hooks.say(text);
    }
    function wiggle(n, kind) {
      var now = performance.now();
      if (!n || (lastWiggle[kind] && now - lastWiggle[kind] < 600)) return;
      lastWiggle[kind] = now;
      M.util.replayClass(n, 'wiggle');
    }
    function same(a, b) { return a && b && a.x === b.x && a.y === b.y; }

    /* ----- 무당벌레 ----- */
    function bugPos(off) {
      var mv = st.mover, c = board.cell;
      var dx = mv.axis === 'h' ? off * c : 0, dy = mv.axis === 'v' ? off * c : 0;
      els.bug.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      var mv = st.mover;
      if (!mv) return;
      if (mv.phase === 'wait') {
        // 기다린 뒤, 그 칸이 비어 있을 때만 건너기 시작
        if (now - mv.t0 < mv.dur || player.busy(mv.x, mv.y)) return;
        mv.phase = 'cross';
        mv.t0 = now;
        els.bug.classList.add('walking');
        // 가로로 건너면 가는 쪽을 보게
        if (mv.axis === 'h') els.bug.querySelector('.bug-flip').style.transform = 'scaleX(' + (mv.side < 0 ? 1 : -1) + ')';
      }
      var t = Math.min(1, (now - mv.t0) / CROSS_MS);
      bugPos(mv.side * PEEK * (1 - 2 * ease(t)));
      if (t >= 1) {
        mv.side = -mv.side;
        mv.phase = 'wait';
        mv.t0 = now;
        mv.dur = WAIT_MS;
        els.bug.classList.remove('walking');
      }
    }
    function run() {
      cancelAnimationFrame(raf);
      if (st.mover) raf = requestAnimationFrame(tick);
    }

    /* ----- 문·열쇠·비눗방울 ----- */
    function openDoor() {
      st.door = true;
      els.door.classList.add('open');
      rm(els.door, 650);
      els.door = null;
      hooks.sfx('sparkle');
    }
    function unlockGoal() {
      st.locked = false;
      els.lock.classList.add('pop');
      rm(els.lock, 600);
      els.lock = null;
      setTimeout(function () { hooks.sfx('sparkle'); }, 250);
      hooks.say('별을 다 모았어!');
    }

    var api = {
      /** 새 미로: 규칙에 맞게 문·열쇠·무당벌레·비눗방울을 놓는다. board.layer를 비운 뒤, 주인공을 세우기 전에 부른다 */
      setup: function (m, r, p) {
        cancelAnimationFrame(raf);
        maze = m;
        player = p;
        rules = r || {};
        lastHint = {};
        lastWiggle = {};
        els = {};
        st = { key: false, door: false, locked: false, mover: null };
        var c = board.cell;
        if (rules.key && m.door && m.key) {
          var a = board.cellCenter(m.door.x, m.door.y), b = board.cellCenter(m.door.x2, m.door.y2);
          var v = m.door.y === m.door.y2; // 좌우로 지나가는 길 → 세로로 선 문
          els.door = box((a.x + b.x) / 2, (a.y + b.y) / 2, v ? c * 0.4 : c * 0.9, v ? c * 0.9 : c * 0.4, 'board-door', M.art.door(v ? 'v' : 'h'));
          var kc = board.cellCenter(m.key.x, m.key.y);
          els.key = box(kc.x, kc.y, c * 0.62, c * 0.62, 'board-key', M.art.key());
        }
        hooks.keyCard(els.door ? false : null);
        if (rules.mover && m.mover) {
          var mc = board.cellCenter(m.mover.x, m.mover.y), s = c * 0.6;
          els.bug = box(mc.x, mc.y, s, s, 'board-bug', '<div class="bug-wig"><div class="bug-flip">' + M.art.ladybug() + '</div></div>');
          st.mover = { x: m.mover.x, y: m.mover.y, axis: m.mover.axis, side: -1, phase: 'wait', t0: performance.now(), dur: WAIT_MS };
          bugPos(-PEEK);
        }
        if (rules.stars && (m.stars || []).length) {
          st.locked = true;
          var g = board.cellCenter(m.goal.x, m.goal.y), bs = c * 1.16;
          // 도착 친구 그림(board.place 0.95×1.24, 발이 칸 아래쪽)의 가운데에 맞춤
          els.lock = box(g.x, g.y + c * 0.36 - c * 0.62, bs, bs, 'board-lock',
            M.art.bubble() + '<span class="lock-badge">' + M.art.star() + '<b>' + m.stars.length + '</b></span>');
        }
        run();
      },
      /** 주인공이 (from)→(to)로 가도 되는지. 막히면 false (player가 벽처럼 "뽁") */
      gate: function (from, to) {
        var d = maze && maze.door;
        if (els.door && d && (same(from, { x: d.x, y: d.y }) && same(to, { x: d.x2, y: d.y2 }) ||
                              same(from, { x: d.x2, y: d.y2 }) && same(to, { x: d.x, y: d.y }))) {
          if (st.key) { openDoor(); return true; }
          wiggle(els.door, 'door');
          hooks.keyCard(false, true);
          hint('door', '열쇠를 찾아 볼까?');
          return false;
        }
        var mv = st.mover;
        if (mv && mv.phase === 'cross' && same(to, mv)) {
          wiggle(els.bug.firstChild, 'bug');
          return false;
        }
        return true;
      },
      /** 주인공이 칸에 들어섰을 때 (별 줍기 다음) */
      enter: function (cell) {
        if (els.key && same(cell, maze.key)) {
          st.key = true;
          els.key.classList.add('got');
          rm(els.key, 700);
          els.key = null;
          hooks.sfx('sparkle');
          hooks.keyCard(true);
          hooks.say('열쇠 찾았다!');
        }
        if (st.locked && same(cell, maze.goal)) {
          wiggle(els.lock, 'lock');
          hooks.wiggleStars();
          hint('lock', '별을 다 모아 볼까?');
        }
      },
      /** 별을 주웠을 때: 남은 별 수를 비눗방울에 표시, 다 모으면 터뜨림 */
      stars: function (got, total) {
        if (!st.locked) return;
        if (got >= total) { unlockGoal(); return; }
        var b = els.lock.querySelector('.lock-badge b');
        if (b) b.textContent = String(total - got);
        wiggle(els.lock, 'lock');
      },
      canArrive: function () { return !st.locked; },
      /** 이 판에 켜진 규칙 (기록·난이도 계산용) */
      get active() { return { key: !!(rules.key && maze && maze.door), mover: !!st.mover || !!(rules.mover && maze && maze.mover), stars: !!rules.stars }; },
      get state() { return st; },
      stop: function () { cancelAnimationFrame(raf); },
      /** 설정 화면에서 돌아옴: 무당벌레는 기다리기부터 다시 */
      resume: function () {
        var mv = st.mover;
        if (mv && mv.phase === 'cross') { mv.phase = 'wait'; bugPos(mv.side * PEEK); els.bug.classList.remove('walking'); }
        if (mv) mv.t0 = performance.now();
        run();
      }
    };
    return api;
  };
})();
