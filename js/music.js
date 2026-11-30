/* M.music — 배경 음악과 덕킹.
 *
 * 음원: assets/audio/bgm-waltz.m4a — 직접 작곡한 밝은 왈츠(사장조, 3/4, 120BPM, 40마디 = 정확히 60초).
 *   피아노 멜로디 + 하프 펼침화음 + 아코디언 조금. FluidR3 GM 사운드폰트(MIT)로 연주.
 *   만드는 도구: tools/make-bgm.py (`python3 tools/make-bgm.py 출력폴더 harp`).
 * 반복: Howler.js 스프라이트 [0, 60초, loop] → Web Audio의 loopStart/loopEnd로 이음새 없이 반복.
 * 시작: iOS 정책상 "시작!" 버튼을 누를 때 M.music.start().
 * 덕킹: 음성이 나오는 동안(M.sound.on('speech')) 그리고 M.music.duck(ms) 동안 음량을 낮춘다.
 * 설정: M.store.data.sound.bgm 이 false면 멈춘다(M.music.refresh()).
 * 무음 모드: Web Audio는 아이패드 무음 모드를 따른다(부모님 결정 — 우회하지 않는다).
 * 앱이 가려지면 sound.js가 오디오 컨텍스트를 멈추므로 음악도 함께 멈췄다가 돌아오면 이어진다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

  var FILE = 'assets/audio/bgm-waltz.m4a';
  var LOOP_MS = 60000;      // 40마디 × 3박 × 0.5초
  var VOL = 0.3;            // 평소 음량
  var DUCK = 0.09;          // 목소리·팡파레 때 음량
  var FADE_IN = 1500;       // 처음 켤 때 서서히(ms)

  var howl = null, id = null, wanted = false;
  var duckUntil = 0, duckTimer = 0, stopTimer = 0;

  function enabled() {
    var d = M.store && M.store.data;
    return !d || !d.sound || d.sound.bgm !== false;
  }
  function target() {
    return (M.sound.speaking || Date.now() < duckUntil) ? DUCK : VOL;
  }
  function apply(fast) {
    if (!howl || id == null) return;
    howl.fade(howl.volume(id), target(), fast ? 200 : 600, id);
  }

  function start() {
    wanted = true;
    if (!enabled() || !window.Howl) return;
    clearTimeout(stopTimer);
    if (!howl) {
      howl = new window.Howl({
        src: [FILE],
        sprite: { loop: [0, LOOP_MS, true] },
        volume: 0,
        onloaderror: function () { howl = null; id = null; } // 음원을 못 받으면 음악 없이
      });
    }
    if (id != null && howl.playing(id)) { apply(false); return; }
    id = howl.play('loop');
    howl.volume(0, id);
    howl.fade(0, target(), FADE_IN, id);
  }

  function stop() {
    wanted = false;
    if (!howl || id == null) return;
    var h = howl, i = id;
    id = null;
    h.fade(h.volume(i), 0, 500, i);
    clearTimeout(stopTimer);
    stopTimer = setTimeout(function () { h.stop(i); }, 550);
  }

  /** 잠깐 음악을 낮춘다(도착 딩동댕, 팡파레 등) */
  function duck(ms) {
    duckUntil = Math.max(duckUntil, Date.now() + ms);
    apply(true);
    clearTimeout(duckTimer);
    duckTimer = setTimeout(function () { apply(false); }, ms + 20);
  }

  M.sound.on('speech', function (speaking) { apply(speaking); });

  M.music = {
    start: start,
    stop: stop,
    duck: duck,
    /** 설정(sound.bgm)이 바뀌었을 때 */
    refresh: function () {
      if (!enabled()) { var w = wanted; stop(); wanted = w; }
      else if (wanted) start();
    },
    get playing() { return !!(howl && id != null && howl.playing(id)); },
    get level() { return howl && id != null ? howl.volume(id) : 0; },
    LOOP_MS: LOOP_MS
  };
})();
