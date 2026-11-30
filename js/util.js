/* M.util — 공용 도우미 */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

  var STAGE_W = 1180, STAGE_H = 820;
  var scale = 1;
  var box = { x: 0, y: 0, w: STAGE_W, h: STAGE_H }; // 무대가 들어갈 화면 영역(안전 영역)
  // 상태 표시줄 아래로 더 비워 둘 여백(px). 아이패드는 상태 표시줄 밑이 흐리게 덮여서
  // 홈 버튼·진행 점·톱니바퀴 윗부분이 가려진다.
  var TOP_EXTRA = 16;

  var probe = null;
  /** env(safe-area-inset-*) 값을 읽는다. 지원하지 않으면 0. */
  function insets() {
    if (!probe) {
      probe = document.createElement('div');
      probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
        'padding-top:env(safe-area-inset-top,0px);padding-right:env(safe-area-inset-right,0px);' +
        'padding-bottom:env(safe-area-inset-bottom,0px);padding-left:env(safe-area-inset-left,0px)';
      document.body.appendChild(probe);
    }
    var cs = getComputedStyle(probe);
    return {
      t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0,
      b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0
    };
  }

  /** 화면 크기에 맞춰 무대 배율(--s)과 위치(--cx, --cy)를 정한다.
   *  배경은 화면 끝까지, 무대(버튼·미로판)는 상태 표시줄 아래 안전 영역 안에. */
  // 홈 화면 앱으로 열었는지. 이때는 상태 표시줄(시간·배터리)이 화면 위에 겹쳐 그려진다.
  function standalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
  }
  // 상태 표시줄 높이. 아이패드에 따라 env(safe-area-inset-top)이 0으로 나오거나 늦게 잡혀서
  // 홈 화면 앱이면 최소 24px은 비운다.
  var STATUS_MIN = 24;

  function fitStage() {
    var w = window.innerWidth, h = window.innerHeight, i = insets();
    var bar = standalone() ? Math.max(i.t, STATUS_MIN) : i.t;
    var top = bar > 0 ? bar + TOP_EXTRA : 0;
    box = { x: i.l, y: top, w: Math.max(1, w - i.l - i.r), h: Math.max(1, h - top) };
    scale = Math.min(box.w / STAGE_W, box.h / STAGE_H);
    var root = document.documentElement.style;
    root.setProperty('--s', String(scale));
    root.setProperty('--cx', (box.x + box.w / 2) + 'px');
    root.setProperty('--cy', (box.y + box.h / 2) + 'px');
    return scale;
  }

  /** 화면 좌표(clientX/Y) → 무대 좌표(1180×820). */
  function toStage(clientX, clientY) {
    return {
      x: (clientX - (box.x + (box.w - STAGE_W * scale) / 2)) / scale,
      y: (clientY - (box.y + (box.h - STAGE_H * scale) / 2)) / scale
    };
  }

  /** 한글 마지막 글자에 받침이 있는지. 한글이 아니면 false. */
  function hasBatchim(word) {
    if (!word) return false;
    var code = word.trim().slice(-1).charCodeAt(0);
    if (code < 0xac00 || code > 0xd7a3) return false;
    return (code - 0xac00) % 28 !== 0;
  }

  /** 부를 때 쓰는 이름: 서윤 → 서윤아, 지우 → 지우야. 이름이 없으면 ''. */
  function callName(name) {
    name = (name || '').trim();
    if (!name) return '';
    return name + (hasBatchim(name) ? '아' : '야');
  }
  /** 문장 속 이름: 서윤 → 서윤이, 지우 → 지우 ("서윤이 찾으러 가자!") */
  function nameI(name) {
    name = (name || '').trim();
    return name + (hasBatchim(name) ? '이' : '');
  }

  /** 누르는 느낌이 나는 탭. click 대신 pointer 이벤트로 바로 반응한다. */
  function onTap(el, fn) {
    var activeId = null;
    el.addEventListener('pointerdown', function (e) {
      if (activeId !== null) return;
      activeId = e.pointerId;
      el.classList.add('pressed');
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    el.addEventListener('pointerup', function (e) {
      if (e.pointerId !== activeId) return;
      activeId = null;
      el.classList.remove('pressed');
      var r = el.getBoundingClientRect();
      var pad = 12; // 손가락이 살짝 벗어나도 인정
      if (e.clientX >= r.left - pad && e.clientX <= r.right + pad &&
          e.clientY >= r.top - pad && e.clientY <= r.bottom + pad) {
        if (M.sound) M.sound.sfx('tap');
        fn(e);
      }
    });
    el.addEventListener('pointercancel', function (e) {
      if (e.pointerId !== activeId) return;
      activeId = null;
      el.classList.remove('pressed');
    });
  }

  /** 길게 누르기. ms 동안 누르고 있으면 fn, 일찍 떼면 onShort. 누르는 동안 .holding 클래스. */
  function onLongPress(el, ms, fn, onShort) {
    var timer = null, activeId = null;
    function clear() {
      if (timer) clearTimeout(timer);
      timer = null;
      activeId = null;
      el.classList.remove('holding');
    }
    el.addEventListener('pointerdown', function (e) {
      if (activeId !== null) return;
      activeId = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      el.style.setProperty('--hold-ms', ms + 'ms');
      el.classList.add('holding');
      timer = setTimeout(function () { clear(); fn(); }, ms);
    });
    el.addEventListener('pointerup', function (e) {
      if (e.pointerId !== activeId) return;
      var early = !!timer;
      clear();
      if (early && onShort) onShort();
    });
    el.addEventListener('pointercancel', function (e) {
      if (e.pointerId === activeId) clear();
    });
  }

  /** [data-art="이름"] 요소에 M.art 그림을 채운다. data-art-opts는 JSON. */
  function fillArt(root) {
    var nodes = (root || document).querySelectorAll('[data-art]');
    Array.prototype.forEach.call(nodes, function (n) {
      var name = n.getAttribute('data-art');
      var opts = {};
      try { opts = JSON.parse(n.getAttribute('data-art-opts') || '{}'); } catch (_) {}
      if (M.art[name]) n.innerHTML = M.art[name](opts);
    });
  }

  function $(sel, root) { return (root || document).querySelector(sel); }

  /** 요소에 애니메이션 클래스를 한 번 다시 붙인다(흔들기 등). */
  function replayClass(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  M.util = {
    STAGE_W: STAGE_W, STAGE_H: STAGE_H,
    fitStage: fitStage, toStage: toStage,
    get scale() { return scale; },
    hasBatchim: hasBatchim, callName: callName, nameI: nameI,
    onTap: onTap, onLongPress: onLongPress,
    fillArt: fillArt, $: $, replayClass: replayClass
  };
})();
