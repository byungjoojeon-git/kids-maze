/* M.store — 안전한 저장소.
 * localStorage가 막혀 있거나(사생활 보호 모드, 용량 초과) 실패해도
 * 메모리에 든 값으로 앱은 계속 동작한다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var KEY = 'kidsMaze.v1';

  function defaults() {
    return {
      name: '',                 // 아이 이름 (기기에만 저장)
      dress: 'blue',            // 원피스 색: blue | pink | yellow | purple
      friend: 'rabbit',         // 도착 친구: rabbit | bear | cake | mom | dad(엄마·아빠 사진)
      who: 'kid',               // 누가 찾아가나: kid(아이가 친구에게) | friend(친구가 아이에게) | mix(번갈아)
      stickers: [],             // 모은 스티커 id 목록 (끝에 '*'가 붙으면 별을 다 모아 받은 반짝 스티커)
      stars: 0,                 // 지금까지 모은 별 수
      round: 0,                 // 지금 묶음(5판)에서 끝낸 판 수 0~5
      cleared: 0,               // 지금까지 끝낸 미로 수
      level: 0,                 // 자동 난이도 단계 0~6 → 6×6 ~ 12×12
      streak: 0,                // 자동 난이도: 연달아 빨리 끝낸 판 수 (3이 되면 단계 올림)
      seed: 0,                  // 지금 미로의 seed ("한 번 더"는 같은 미로)
      maze: { algo: 'prim', loops: 0 },  // 모양: prim(짧은 길·갈림길 많음) | kruskal(중간) | dfs(긴 길·갈림길 적음), 돌아가는 길 비율 0~0.3
      sound: { voice: true, sfx: true, bgm: true },
      size: { mode: 'auto', manual: 6 },
      control: { sens: 'normal' },       // 손가락 감도: easy(잘 따라옴) | normal | careful(신중하게)
      // 놀이 규칙(8-3): stars 별을 다 모아야 도착 off|on, key 열쇠와 문 / mover 길을 건너는 무당벌레 auto(크기 따라)|on|off
      rules: { stars: 'off', key: 'auto', mover: 'auto' }
    };
  }

  // b의 값을 a의 구조에 맞춰 덮어쓴다(모르는 키·타입이 다른 값은 무시).
  function merge(a, b) {
    if (!b || typeof b !== 'object') return a;
    Object.keys(a).forEach(function (k) {
      if (!(k in b)) return;
      var av = a[k], bv = b[k];
      if (av && typeof av === 'object' && !Array.isArray(av)) merge(av, bv);
      else if (Array.isArray(av)) { if (Array.isArray(bv)) a[k] = bv.slice(); }
      else if (typeof bv === typeof av) a[k] = bv;
    });
    return a;
  }

  var persistent = true;
  var data = defaults();
  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) merge(data, JSON.parse(raw));
  } catch (e) {
    persistent = false;
  }

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(data));
      persistent = true;
    } catch (e) {
      persistent = false;
    }
  }

  M.store = {
    get data() { return data; },
    get persistent() { return persistent; },
    /** fn(data)로 값을 바꾸고 저장한다. */
    update: function (fn) {
      try { fn(data); } finally { save(); }
      return data;
    },
    /** 모두 처음으로 (이름·설정 포함) */
    reset: function () { data = defaults(); save(); },
    /** 스티커·진행 기록만 처음으로 (이름·사진·설정은 그대로) */
    resetProgress: function () {
      var d = defaults();
      ['stickers', 'stars', 'round', 'cleared', 'level', 'streak', 'seed'].forEach(function (k) { data[k] = d[k]; });
      save();
    }
  };
})();
