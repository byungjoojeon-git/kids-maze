/* M.music — 배경 음악과 덕킹.
 *
 * 음원: 앱이 직접 작곡해 합성한 8마디 반복곡(저작권 문제 없음, 파일 필요 없음).
 *   C장조, 100BPM, C–Am–F–G | C–Am–F–G. 오르골 소리 멜로디 + 마림바 아르페지오 + 부드러운 베이스.
 *   처음 한 번 OfflineAudioContext로 약 19초짜리 소리를 만들어 두고(끝의 울림은 앞쪽에 겹쳐 이음새 없이),
 *   AudioBufferSource의 loop로 계속 반복한다.
 *   음원 파일로 바꾸려면 BGM_FILE에 경로를 넣는다 → Howler.js로 반복 재생.
 * 시작: iOS 정책상 "시작!" 버튼을 누를 때 M.music.start().
 * 덕킹: 음성이 나오는 동안(M.sound.on('speech')) 그리고 M.music.duck(ms) 동안 음량을 낮춘다.
 * 설정: M.store.data.sound.bgm 이 false면 멈춘다(M.music.refresh()).
 * 앱이 가려지면 sound.js가 오디오 컨텍스트를 멈추므로 음악도 함께 멈췄다가 돌아오면 이어진다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

  var BGM_FILE = null;      // 예: 'assets/audio/bgm.mp3'
  var VOL = 0.32;           // 평소 음량
  var DUCK = 0.09;          // 목소리 나올 때 음량
  var FADE_IN = 1.5;        // 처음 켤 때 서서히(초)

  var BPM = 100, BEAT = 60 / BPM, BARS = 8, RATE = 22050;
  var LOOP_SEC = BARS * 4 * BEAT; // 19.2초
  var TAIL = 2.0;

  /* ---------- 악보 ---------- */
  function hz(n) { // 'C5', 'A#4' → 주파수
    var m = /^([A-G])(#?)(\d)$/.exec(n);
    var idx = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, (idx - 9) / 12 + (parseInt(m[3], 10) - 4));
  }
  // 멜로디: [음, 박자] — 마디마다 4박
  var MELODY = [
    ['E5', 1], ['G5', 1], ['A5', 0.5], ['G5', 0.5], ['E5', 1],     // C
    ['C5', 1], ['E5', 1], ['D5', 1], ['C5', 1],                    // Am
    ['A5', 1], ['G5', 0.5], ['A5', 0.5], ['C6', 1], ['A5', 1],     // F
    ['G5', 1.5], ['E5', 0.5], ['D5', 2],                           // G
    ['E5', 1], ['G5', 1], ['C6', 1], ['D6', 0.5], ['C6', 0.5],     // C
    ['A5', 1], ['G5', 1], ['E5', 1], ['G5', 1],                    // Am
    ['A5', 1], ['G5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 1],     // F
    ['D5', 1], ['E5', 0.5], ['D5', 0.5], ['D5', 2]                 // G → 다시 처음 E5로
  ];
  var CHORDS = [
    ['C3', ['C4', 'E4', 'G4']], ['A2', ['A3', 'C4', 'E4']], ['F2', ['F3', 'A3', 'C4']], ['G2', ['G3', 'B3', 'D4']],
    ['C3', ['C4', 'E4', 'G4']], ['A2', ['A3', 'C4', 'E4']], ['F2', ['F3', 'A3', 'C4']], ['G2', ['G3', 'B3', 'D4']]
  ];

  /* ---------- 악기 (오프라인 렌더용) ---------- */
  function note(c, out, t, f, dur, gain, partials, attack) {
    // partials: [[배수, 세기, 감쇠배율]]
    partials.forEach(function (p) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = p[3] || 'sine';
      o.frequency.value = f * p[0];
      var d = dur * p[2];
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain * p[1], t + (attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + d + 0.05);
    });
  }
  var MUSICBOX = [[1, 1, 1], [2, 0.35, 0.55], [3, 0.12, 0.35], [4.2, 0.05, 0.2]];
  var MARIMBA = [[1, 1, 1], [4, 0.18, 0.25]];
  var BASS = [[1, 1, 1, 'triangle'], [2, 0.15, 0.6]];

  function compose(c, out) {
    var t = 0;
    MELODY.forEach(function (n) {
      note(c, out, t, hz(n[0]), Math.max(0.7, n[1] * BEAT * 1.6), 0.2, MUSICBOX);
      t += n[1] * BEAT;
    });
    CHORDS.forEach(function (ch, bar) {
      var t0 = bar * 4 * BEAT;
      note(c, out, t0, hz(ch[0]), BEAT * 1.8, 0.26, BASS, 0.02);
      note(c, out, t0 + 2 * BEAT, hz(ch[0]) * 1.5, BEAT * 1.6, 0.18, BASS, 0.02);
      var arp = [0, 1, 2, 1, 0, 1, 2, 1];
      for (var i = 0; i < 8; i++) {
        note(c, out, t0 + i * BEAT / 2, hz(ch[1][arp[i]]), 0.45, i % 2 ? 0.05 : 0.07, MARIMBA, 0.004);
      }
    });
  }

  /* 오프라인으로 곡을 만든다. 브라우저마다 되는 샘플레이트가 달라 22050 → 44100 → 48000 순으로 시도하고,
   * 끝나지 않으면(일부 iOS) 8초 뒤 다음 방식으로 넘어간다. 결과: { data: Float32Array, rate } */
  var rendering = null, status = '준비 전';
  function renderAt(rate) {
    return new Promise(function (resolve, reject) {
      var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC) return reject(new Error('OfflineAudioContext 없음'));
      var len = Math.ceil((LOOP_SEC + TAIL) * rate);
      var oc = new OAC(1, len, rate);
      var mix = oc.createGain();
      mix.gain.value = 0.9;
      mix.connect(oc.destination);
      compose(oc, mix);
      var finished = false;
      var done = function (buf) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        // 끝의 울림(TAIL)을 앞쪽에 더해 이음새 없이 반복되게
        var L = Math.round(LOOP_SEC * rate);
        var src = buf.getChannelData(0);
        var data = new Float32Array(L);
        data.set(src.subarray(0, L));
        for (var i = L; i < src.length; i++) data[i - L] += src[i];
        resolve({ data: data, rate: rate });
      };
      var timer = setTimeout(function () { if (!finished) { finished = true; reject(new Error('시간 초과')); } }, 8000);
      oc.oncomplete = function (e) { done(e.renderedBuffer); };
      var p = oc.startRendering();
      if (p && p.then) p.then(done, function (err) { if (!finished) { finished = true; clearTimeout(timer); reject(err); } });
    });
  }
  function render() {
    if (rendering) return rendering;
    status = '만드는 중';
    var rates = [RATE, 44100, 48000], k = 0;
    rendering = new Promise(function (resolve, reject) {
      (function next(lastErr) {
        if (k >= rates.length) {
          status = '만들기 실패: ' + (lastErr && lastErr.message);
          rendering = null; // 다음에 다시 시도할 수 있게
          return reject(lastErr);
        }
        var rate = rates[k++];
        try {
          renderAt(rate).then(function (r) { status = '준비됨(' + r.rate + ')'; resolve(r); }, next);
        } catch (e) { next(e); }
      })();
    });
    return rendering;
  }

  /* ---------- 재생 ---------- */
  var gain = null, source = null, howl = null, wanted = false;
  var duckUntil = 0, duckTimer = 0;

  function enabled() {
    var d = M.store && M.store.data;
    return !d || !d.sound || d.sound.bgm !== false;
  }
  function target() {
    return (M.sound.speaking || performance.now() < duckUntil) ? DUCK : VOL;
  }
  function apply(fast) {
    var v = target();
    if (howl) { howl.fade(howl.volume(), v, fast ? 200 : 450); return; }
    if (!gain) return;
    var c = gain.context;
    gain.gain.cancelScheduledValues(c.currentTime);
    gain.gain.setTargetAtTime(v, c.currentTime, fast ? 0.06 : 0.18);
  }

  function startSynth() {
    var c = M.sound.context;
    if (!c) { status = '오디오 없음'; return; }
    render().then(function (r) {
      if (!wanted || source) return;
      try {
        var buf = c.createBuffer(1, r.data.length, r.rate);
        if (buf.copyToChannel) buf.copyToChannel(r.data, 0);
        else buf.getChannelData(0).set(r.data);
        gain = gain || c.createGain();
        gain.connect(c.destination);
        gain.gain.cancelScheduledValues(c.currentTime);
        gain.gain.setValueAtTime(0.0001, c.currentTime);
        gain.gain.exponentialRampToValueAtTime(target(), c.currentTime + FADE_IN);
        source = c.createBufferSource();
        source.buffer = buf;
        source.loop = true;
        source.connect(gain);
        source.start(c.currentTime + 0.05);
        status = '재생 중(' + r.rate + ')';
      } catch (e) {
        source = null;
        status = '재생 실패: ' + e.message;
      }
    }, function () { /* 만들 수 없는 브라우저면 음악 없이 (status에 이유) */ });
  }

  function start() {
    wanted = true;
    if (!enabled() || source || howl) return;
    if (BGM_FILE && window.Howl) {
      howl = new window.Howl({ src: [BGM_FILE], loop: true, volume: 0 });
      howl.play();
      howl.fade(0, target(), FADE_IN * 1000);
      return;
    }
    startSynth();
  }

  function stop() {
    wanted = false;
    if (howl) { howl.stop(); howl.unload(); howl = null; }
    if (source) {
      try {
        var c = gain.context;
        gain.gain.cancelScheduledValues(c.currentTime);
        gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.15);
        source.stop(c.currentTime + 0.8);
      } catch (_) {}
      source = null;
    }
    status = '멈춤';
  }

  // "시작!" 때 음악이 못 켜졌으면(만드는 중 실패 등) 다음 터치 때 다시 시도
  var lastRetry = 0;
  document.addEventListener('touchend', retry, true);
  document.addEventListener('pointerup', retry, true);
  function retry() {
    var now = performance.now();
    if (!wanted || source || howl || !enabled() || now - lastRetry < 3000) return;
    lastRetry = now;
    startSynth();
  }

  /** 잠깐 음악을 낮춘다(팡파레 등) */
  function duck(ms) {
    duckUntil = Math.max(duckUntil, performance.now() + ms);
    apply(true);
    clearTimeout(duckTimer);
    duckTimer = setTimeout(function () { apply(false); }, ms + 20);
  }

  M.sound.on('speech', function (speaking) { apply(speaking); });

  // 화면이 뜨고 조금 뒤 미리 만들어 두면 "시작!" 때 바로 나온다
  setTimeout(function () { render().catch(function () {}); }, 1200);

  M.music = {
    start: start,
    stop: stop,
    duck: duck,
    /** 설정(sound.bgm)이 바뀌었을 때 */
    refresh: function () {
      if (!enabled()) { var w = wanted; stop(); wanted = w; }
      else if (wanted) start();
    },
    get playing() { return !!(source || howl); },
    get status() { return enabled() ? (howl ? '파일 재생 중' : status) : '꺼짐(설정)'; },
    get level() { return howl ? howl.volume() : gain ? gain.gain.value : 0; },
    LOOP_SEC: LOOP_SEC,
    _render: render // 검사용
  };
})();
