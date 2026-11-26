/* M.rig — 부위별 그림(PNG)을 맞춰 붙인 캐릭터와 상태별 애니메이션.
 *
 * 그림: assets/characters/ (원본은 assets/characters/src/, 자르기는 tools/cut-parts.ps1)
 * 좌표: 원본 전신 그림 기준 단위. 여자아이 1000×1500, 토끼 1000×1300.
 *       각 부위는 [left, top, width, height] 와 관절(돌리는 점, 부위 안의 위치)로 놓는다.
 *
 * 여자아이 상태 (requestAnimationFrame 상태 머신, el.dataset.state):
 *   idle  숨쉬기 — 몸이 살짝 커졌다 작아지고 머리·팔이 천천히 흔들린다
 *   walk  걷기 — 다리를 번갈아 들고, 팔·몸·치마가 흔들린다 (M.rig.set(el,'walk',ms) 동안 유지 후 idle)
 *   bump  부딪힘 — 찌그러졌다 통통 복귀 (끝나면 idle)
 *   cheer 만세 — 팔을 들고 흔들며 제자리 점프
 *   still 멈춤 (설정 화면 미리 보기)
 * 토끼: 귀가 살랑(기본), cheer일 때 귀를 들고 흔든다 (CSS 애니메이션). */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var DIR = 'assets/characters/';

  /* ---------- 여자아이 부위 배치 (전신 1000×1500 기준) ---------- */
  var G = { w: 1000, h: 1500 };
  var GIRL = {
    legL:  { src: 'girl-leg-l.png', box: [296, 1047, 170, 387], pivot: [97, 30] },
    legR:  { src: 'girl-leg-r.png', box: [526, 1047, 170, 387], pivot: [73, 30] },
    armL:  { src: 'girl-arm-l.png', pivotAt: [345, 815], size: [112, 314], pivot: [55, 45], rot: 29 },
    armR:  { src: 'girl-arm-r.png', pivotAt: [655, 815], size: [112, 314], pivot: [56, 45], rot: -29 },
    body:  { src: 'girl-body.png', box: [220, 688, 545, 560] },
    head:  { src: 'girl-head.png', box: [20, 93, 959, 642] },
    frame: { src: 'girl-photo-frame.png', box: [20, 93, 959, 642] },
    photo: { box: [227, 257, 540, 472] },
    // 소매: 몸통 그림을 한 번 더 겹쳐 소매 부분만 보이게 잘라(clip) 팔 위에 덮는다 → 팔을 들어도 어깨가 소매 속에 있다
    sleeveL: 'ellipse(14% 13.5% at 21.5% 17.5%)',
    sleeveR: 'ellipse(14% 13.5% at 81.5% 17.5%)'
  };
  var ORIGIN = { all: [500, 1432], upper: [500, 1150], head: [500, 700] };

  /* ---------- 토끼 부위 배치 (전신 1000×1300 기준) ---------- */
  var R = { w: 1000, h: 1300 };
  var RABBIT = {
    earL: { src: 'rabbit-ear-l.png', pivotAt: [292, 300], size: [290, 679], pivot: [250, 30] },
    earR: { src: 'rabbit-ear-r.png', pivotAt: [708, 300], size: [292, 678], pivot: [32, 30] },
    body: { src: 'rabbit-body.png', box: [183, 112, 622, 1076] }
  };

  function pct(v, total) { return (v / total * 100).toFixed(3) + '%'; }

  /** 부위 하나의 위치 스타일. box 또는 (pivotAt + size + pivot) */
  function placeStyle(p, W, H) {
    var x, y, w, h;
    if (p.box) { x = p.box[0]; y = p.box[1]; w = p.box[2]; h = p.box[3]; }
    else { w = p.size[0]; h = p.size[1]; x = p.pivotAt[0] - p.pivot[0]; y = p.pivotAt[1] - p.pivot[1]; }
    var s = 'left:' + pct(x, W) + ';top:' + pct(y, H) + ';width:' + pct(w, W) + ';height:' + pct(h, H) + ';';
    if (p.pivot) s += 'transform-origin:' + pct(p.pivot[0], w) + ' ' + pct(p.pivot[1], h) + ';';
    if (p.rot) s += 'transform:rotate(' + p.rot + 'deg);';
    return s;
  }
  function img(cls, p, W, H, src) {
    return '<img class="' + cls + '" src="' + (src || DIR + p.src) + '" alt="" draggable="false" style="' + placeStyle(p, W, H) + '">';
  }
  function layer(cls, origin, inner) {
    return '<div class="rig-layer ' + cls + '" style="transform-origin:' + pct(origin[0], G.w) + ' ' + pct(origin[1], G.h) + '">' + inner + '</div>';
  }
  function sleeve(cls, clip) {
    return '<img class="' + cls + '" src="' + bodySrc + '" alt="" draggable="false" style="' +
      placeStyle(GIRL.body, G.w, G.h) + '-webkit-clip-path:' + clip + ';clip-path:' + clip + '">';
  }
  function esc(s) { return String(s).replace(/"/g, '&quot;'); }

  /* ---------- 원피스 색 (부모 설정 dress) ----------
   * 원피스 그림의 하늘색 부분만 골라 색상(hue)을 바꾼다. 남색 테두리(어두움)·흰 물방울·목 살색은 그대로.
   * 바꾼 그림은 한 번 만들어 두고 다시 쓴다. */
  var DRESS = { blue: null, pink: { h: 342 }, yellow: { h: 46 }, purple: { h: 272 } };
  var bodySrc = DIR + GIRL.body.src, dressCache = {}, dressNow = 'blue';
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    function f(n) {
      var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    }
    return [f(0), f(8), f(4)];
  }
  function recolor(target) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () {
        try {
          var c = document.createElement('canvas');
          c.width = im.naturalWidth; c.height = im.naturalHeight;
          var x = c.getContext('2d');
          x.drawImage(im, 0, 0);
          var d = x.getImageData(0, 0, c.width, c.height), p = d.data;
          for (var i = 0; i < p.length; i += 4) {
            if (!p[i + 3]) continue;
            var hsl = rgb2hsl(p[i], p[i + 1], p[i + 2]);
            if (hsl[0] < 180 || hsl[0] > 235 || hsl[1] < 0.2 || hsl[2] < 0.42) continue; // 하늘색 원피스만
            var rgb = hsl2rgb(target.h, hsl[1], hsl[2]);
            p[i] = rgb[0]; p[i + 1] = rgb[1]; p[i + 2] = rgb[2];
          }
          x.putImageData(d, 0, 0);
          resolve(c.toDataURL('image/png'));
        } catch (e) { reject(e); }
      };
      im.onerror = reject;
      im.src = DIR + GIRL.body.src;
    });
  }
  function applyBody(src) {
    bodySrc = src;
    var list = document.querySelectorAll('.rig.girl .rg-body, .rig.girl .rg-sleeve');
    for (var i = 0; i < list.length; i++) list[i].src = src;
  }
  /** 원피스 색 바꾸기: 'blue' | 'pink' | 'yellow' | 'purple'. 이미 그려진 캐릭터도 바로 바뀐다. */
  function setDress(color) {
    dressNow = DRESS.hasOwnProperty(color) ? color : 'blue';
    if (!DRESS[dressNow]) { applyBody(DIR + GIRL.body.src); return Promise.resolve(); }
    if (dressCache[dressNow]) { applyBody(dressCache[dressNow]); return Promise.resolve(); }
    var want = dressNow;
    return recolor(DRESS[want]).then(function (url) {
      dressCache[want] = url;
      if (dressNow === want) applyBody(url);
    }, function () { /* 실패하면 원래 색 */ });
  }

  /** 여자아이 HTML. opts.pose: 'stand'|'cheer'|'still'|'walk'
   *  opts.photo: 얼굴 사진 URL. 안 주면 부모 설정의 아이 사진(있으면), null이면 기본 얼굴 */
  function girl(opts) {
    opts = opts || {};
    var state = opts.pose === 'cheer' ? 'cheer' : opts.pose === 'still' ? 'still' : 'idle';
    var photo = opts.photo !== undefined ? opts.photo : (M.media && M.media.url('photo'));
    var head = photo
      ? '<span class="rig-photo" style="' + placeStyle(GIRL.photo, G.w, G.h) + '"><img src="' + esc(photo) + '" alt="" draggable="false"></span>' +
        img('rg-frame', GIRL.frame, G.w, G.h)
      : img('rg-headimg', GIRL.head, G.w, G.h);
    return (
      '<div class="rig girl" data-state="' + state + '">' +
      layer('rg-all', ORIGIN.all,
        img('rg-leg-l', GIRL.legL, G.w, G.h) + img('rg-leg-r', GIRL.legR, G.w, G.h) +
        layer('rg-upper', ORIGIN.upper,
          img('rg-body', GIRL.body, G.w, G.h, bodySrc) +
          layer('rg-head', ORIGIN.head, head) +
          img('rg-arm-l', GIRL.armL, G.w, G.h) + img('rg-arm-r', GIRL.armR, G.w, G.h) +
          sleeve('rg-sleeve', GIRL.sleeveL) + sleeve('rg-sleeve', GIRL.sleeveR))) +
      '</div>'
    );
  }

  /** 토끼 HTML. opts.pose: 'sit'|'cheer' */
  function rabbit(opts) {
    opts = opts || {};
    return (
      '<div class="rig rabbit' + (opts.pose === 'cheer' ? ' cheer' : '') + '">' +
      img('rb-ear rb-ear-l', RABBIT.earL, R.w, R.h) + img('rb-ear rb-ear-r', RABBIT.earR, R.w, R.h) +
      img('rb-body', RABBIT.body, R.w, R.h) +
      '</div>'
    );
  }

  /* ---------- 여자아이 애니메이션 (상태 머신) ---------- */
  var info = typeof WeakMap === 'function' ? new WeakMap() : null;
  function st(el) {
    var s = info && info.get(el);
    if (!s) {
      s = {
        el: el, state: el.getAttribute('data-state') || 'idle', t0: performance.now(), until: 0,
        all: el.querySelector('.rg-all'), upper: el.querySelector('.rg-upper'), head: el.querySelector('.rg-head'),
        legL: el.querySelector('.rg-leg-l'), legR: el.querySelector('.rg-leg-r'),
        armL: el.querySelector('.rg-arm-l'), armR: el.querySelector('.rg-arm-r'),
        body: el.querySelector('.rg-body'), sleeves: el.querySelectorAll('.rg-sleeve')
      };
      if (info) info.set(el, s);
    }
    return s;
  }

  /** 상태 바꾸기. walk는 ms 동안 유지(계속 걸으면 이어서 연장, 걸음 박자는 끊기지 않음) */
  function set(el, state, ms) {
    var target = el && el.classList.contains('rig') ? el : el && el.querySelector('.rig.girl');
    if (!target) return;
    var s = st(target), now = performance.now();
    if (state === 'walk' && s.state === 'walk') { s.until = now + (ms || 260); return; }
    s.state = state;
    s.t0 = now;
    s.until = now + (ms || 260);
    target.setAttribute('data-state', state);
  }

  var TAU = Math.PI * 2;
  function tf(node, v) { if (node && node._tf !== v) { node.style.transform = v; node._tf = v; } }
  function rot(d) { return 'rotate(' + d.toFixed(2) + 'deg)'; }

  function toIdle(s, now) {
    s.state = 'idle';
    s.t0 = now;
    s.el.setAttribute('data-state', 'idle');
  }

  function pose(s, now) {
    var t = (now - s.t0) / 1000;
    var aL = 29, aR = -29, legL = 0, legR = 0, up = 0, hd = 0, sx = 1, sy = 1, ty = 0, skirt = 0;
    switch (s.state) {
      case 'walk': {
        if (now > s.until) { toIdle(s, now); break; }
        var p = TAU * t / 0.4;                // 한 걸음(0.2초)에 다리 하나
        var w = Math.sin(p);
        legL = -10 * Math.max(0, w);          // 다리 높이(%) 번갈아
        legR = -10 * Math.max(0, -w);
        aL = 29 + 12 * w; aR = -29 + 12 * w;  // 팔 흔들기
        up = 4 * w;                           // 몸 기우뚱
        hd = -3 * w;                          // 머리는 반대로
        skirt = 3 * Math.sin(p + 0.8);        // 치마 살랑
        break;
      }
      case 'bump': {
        var k = Math.min(1, t / 0.45);
        if (k >= 1) { toIdle(s, now); break; }
        var d = Math.sin(k * Math.PI * 2.4) * (1 - k);
        sx = 1 + 0.16 * d; sy = 1 - 0.18 * d;
        aL = 29 + 22 * (1 - k); aR = -29 - 22 * (1 - k);
        hd = 7 * Math.sin(k * Math.PI * 3) * (1 - k);
        break;
      }
      case 'cheer': {
        var q = (t % 0.7) / 0.7;               // 0.7초마다 점프
        var air = q < 0.15 ? 0 : Math.sin((q - 0.15) / 0.85 * Math.PI);
        ty = -11 * air;
        var land = q < 0.15 ? Math.sin(q / 0.15 * Math.PI) : 0;
        sx = 1 + 0.07 * land; sy = 1 - 0.08 * land + 0.03 * air;
        var wave = Math.sin(TAU * t / 0.5);
        aL = 140 + 10 * wave; aR = -140 + 10 * wave; // 만세 + 손 흔들기
        hd = 4 * Math.sin(TAU * t / 1.4);
        legL = -3 * air; legR = -3 * air;
        break;
      }
      case 'still':
        break;
      default: { // idle: 숨쉬기
        var b = Math.sin(TAU * t / 2.4);
        sy = 1 + 0.012 * b; sx = 1 - 0.006 * b;
        hd = 2 * Math.sin(TAU * t / 3.2);
        aL = 29 + 3 * b; aR = -29 - 3 * b;
      }
    }
    tf(s.all, 'translateY(' + ty.toFixed(2) + '%) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')');
    tf(s.upper, rot(up));
    tf(s.head, rot(hd));
    tf(s.legL, 'translateY(' + legL.toFixed(2) + '%)');
    tf(s.legR, 'translateY(' + legR.toFixed(2) + '%)');
    tf(s.armL, rot(aL));
    tf(s.armR, rot(aR));
    var sk = 'skewX(' + skirt.toFixed(2) + 'deg)';
    tf(s.body, sk);
    for (var i = 0; i < s.sleeves.length; i++) tf(s.sleeves[i], sk);
  }

  function tick(now) {
    requestAnimationFrame(tick);
    var list = document.querySelectorAll('.screen.active .rig.girl');
    for (var i = 0; i < list.length; i++) pose(st(list[i]), now);
  }
  requestAnimationFrame(tick);

  M.rig = { girl: girl, rabbit: rabbit, set: set, setDress: setDress, GIRL: GIRL, RABBIT: RABBIT };
})();
