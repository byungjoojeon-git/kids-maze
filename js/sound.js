/* M.sound — 효과음과 칭찬 음성.
 *
 * 효과음: 파일이 있으면 Howler.js로 재생, 없으면 Web Audio로 그 자리에서 합성한다(지금은 전부 합성음).
 *   step 걸음 "통"(왼발·오른발 높낮이 번갈아), bump 벽 "뽁", ding 별 "띵", arrive 도착 딩동댕,
 *   fanfare 축하 팡파레, tap 버튼, sparkle 스티커 반짝.
 *   파일로 바꾸려면 SFX_FILES에 경로를 넣는다 (예: step: 'assets/audio/step.mp3').
 * 음성: 녹음 파일(엄마·아빠 목소리, 7단계에서 기기에 저장)이 있으면 그것을, 없으면 Web Speech(ko-KR).
 * iOS: 첫 터치 때 오디오와 음성을 깨운다(unlock). 앱이 화면에서 사라지면 소리를 멈춘다.
 * 설정: M.store.data.sound.sfx / .voice 가 false면 내지 않는다.
 * 6단계(배경 음악 덕킹)를 위해 음성 시작·끝을 M.sound.on('speech', fn(isSpeaking))로 알린다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

  var SFX_FILES = { step: null, bump: null, ding: null, arrive: null, fanfare: null, tap: null, sparkle: null };
  var VOL = 0.9; // 효과음 전체 음량

  /* ---------- 오디오 컨텍스트 ---------- */
  var ctx = null, bus = null;
  function audio() {
    if (ctx) return ctx;
    try {
      // Howler가 있으면 같은 컨텍스트를 써서 iOS 잠금 해제를 한 번에
      var H = window.Howler;
      if (H && H.usingWebAudio !== false) {
        H.autoSuspend = false;               // 합성음도 같은 컨텍스트를 쓰므로 Howler가 멋대로 재우지 않게
        if (!H.ctx) H.volume(H.volume());    // Howler가 컨텍스트를 만들게 한다
      }
      if (H && H.ctx) ctx = H.ctx;
      else {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
    } catch (_) { ctx = null; }
    if (ctx) {
      bus = ctx.createGain();
      bus.gain.value = VOL;
      bus.connect(ctx.destination);
    }
    return ctx;
  }
  // resume/suspend는 Promise를 돌려준다. 페이지가 닫히는 중이면 실패하는데, 무시해도 된다
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function ready() {
    var c = audio();
    if (c && c.state === 'suspended') { try { quiet(c.resume()); } catch (_) {} }
    return c && c.state !== 'closed' ? c : null;
  }

  function on(key) {
    var d = M.store && M.store.data;
    return !d || !d.sound || d.sound[key] !== false;
  }

  /** 짧은 소리 하나: 주파수가 f0 → f1로 미끄러지고 금방 잦아든다 */
  function tone(o) {
    var c = ready();
    if (!c) return;
    var t = c.currentTime + (o.delay || 0) + 0.005;
    var osc = c.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g);
    g.connect(bus);
    osc.start(t);
    osc.stop(t + o.dur + 0.03);
  }

  var NOTE = { G5: 784, A5: 880, C6: 1047, D6: 1175, E6: 1319, G6: 1568, C7: 2093 };
  var foot = 0;
  var SYNTH = {
    step: function () {            // 통 — 부드러운 발소리
      foot = 1 - foot;
      tone({ f0: foot ? 200 : 178, f1: 95, dur: 0.1, gain: 0.32 });
      tone({ type: 'triangle', f0: foot ? 540 : 480, f1: 360, dur: 0.05, gain: 0.05 });
    },
    bump: function () {            // 뽁 — 귀여운 튕김(실패 느낌이 나지 않게 높고 짧게)
      tone({ f0: 880, f1: 300, dur: 0.15, gain: 0.3 });
      tone({ f0: 1320, f1: 760, dur: 0.06, gain: 0.08, delay: 0.01 });
    },
    ding: function () {            // 띵
      tone({ f0: NOTE.G6, dur: 0.7, gain: 0.22 });
      tone({ f0: NOTE.G6 * 1.5, dur: 0.45, gain: 0.07 });
      tone({ f0: NOTE.G6 * 2, dur: 0.25, gain: 0.04 });
    },
    arrive: function () {          // 딩동댕 (판 위에서 도착했을 때)
      [NOTE.C6, NOTE.E6, NOTE.G6].forEach(function (f, i) {
        tone({ type: 'triangle', f0: f, dur: 0.32, gain: 0.2, delay: i * 0.12 });
        tone({ f0: f * 2, dur: 0.18, gain: 0.05, delay: i * 0.12 });
      });
      tone({ f0: NOTE.C7, dur: 0.8, gain: 0.12, delay: 0.38 });
    },
    fanfare: function () {         // 빠바바밤~ (축하 화면)
      var seq = [[NOTE.G5, 0, 0.16], [NOTE.C6, 0.13, 0.16], [NOTE.E6, 0.26, 0.16], [NOTE.G6, 0.39, 0.34], [NOTE.E6, 0.6, 0.14]];
      seq.forEach(function (n) {
        tone({ type: 'triangle', f0: n[0], dur: n[2], gain: 0.2, delay: n[1] });
        tone({ type: 'square', f0: n[0], dur: n[2] * 0.8, gain: 0.025, delay: n[1] });
      });
      [NOTE.C6, NOTE.E6, NOTE.G6, NOTE.C7].forEach(function (f) {
        tone({ type: 'triangle', f0: f, dur: 1.1, gain: 0.11, delay: 0.75, attack: 0.02 });
      });
      SYNTH.sparkle(0.8);
    },
    tap: function () {             // 버튼 톡
      tone({ f0: 660, f1: 990, dur: 0.07, gain: 0.12 });
    },
    sparkle: function (delay) {    // 반짝반짝
      delay = typeof delay === 'number' ? delay : 0;
      for (var i = 0; i < 6; i++) {
        tone({ f0: 1800 + i * 260 + Math.random() * 120, dur: 0.12, gain: 0.05, delay: delay + i * 0.055 });
      }
    }
  };

  /* ---------- 파일 재생 (Howler) ---------- */
  var howls = {};
  function playFile(url, format, onend) {
    if (!window.Howl) return false;
    try {
      var h = howls[url];
      if (!h) {
        h = howls[url] = new window.Howl({ src: [url], format: format ? [format] : undefined, preload: true });
      }
      h.off('end');
      if (onend) h.once('end', onend);
      h.play();
      return true;
    } catch (_) { return false; }
  }

  /** 효과음 이름으로 재생 */
  function sfx(name, arg) {
    if (!on('sfx')) return;
    var file = SFX_FILES[name];
    if (file && playFile(file)) return;
    try { if (SYNTH[name]) SYNTH[name](arg); } catch (_) {}
  }

  /* ---------- 음성 ---------- */
  var synth = window.speechSynthesis || null;
  var koVoice = null;
  var PREFER = [/yuna|유나/i, /sora|소라/i, /heami|해미/i, /google/i];
  function pickVoice() {
    if (!synth) return;
    var list = (synth.getVoices() || []).filter(function (v) { return /^ko/i.test(v.lang); });
    list.sort(function (a, b) { return rank(a) - rank(b); });
    koVoice = list[0] || null;
  }
  function rank(v) {
    for (var i = 0; i < PREFER.length; i++) if (PREFER[i].test(v.name)) return i;
    return PREFER.length + (v.localService ? 0 : 1);
  }
  if (synth) {
    pickVoice();
    try { synth.addEventListener('voiceschanged', pickVoice); } catch (_) {}
  }

  // 음성 시작/끝 알림 (6단계 배경 음악 덕킹용)
  var listeners = [], speaking = false, speakTimer = 0;
  function setSpeaking(v) {
    if (speaking === v) return;
    speaking = v;
    listeners.forEach(function (fn) { try { fn(v); } catch (_) {} });
  }

  // 녹음 파일: { key: [{url, format}] } — 7단계 부모 설정에서 채운다
  var recordings = {};

  function pick(list, last) {
    if (list.length < 2) return list[0];
    var x;
    do { x = list[Math.floor(Math.random() * list.length)]; } while (x === last);
    return x;
  }

  /** 말하기. opts.key가 있고 그 key의 녹음이 있으면 녹음을 재생한다. */
  function say(text, opts) {
    opts = opts || {};
    if (!on('voice')) return;
    stopSpeech();
    var rec = opts.key && recordings[opts.key];
    if (rec && rec.length) {
      var r = pick(rec);
      setSpeaking(true);
      if (playFile(r.url, r.format, function () { setSpeaking(false); })) {
        clearTimeout(speakTimer);
        speakTimer = setTimeout(function () { setSpeaking(false); }, 8000);
        return;
      }
      setSpeaking(false);
    }
    if (!synth || !text) return;
    try {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      if (koVoice) u.voice = koVoice;
      u.rate = 0.92;
      u.pitch = 1.15;
      u.onstart = function () { setSpeaking(true); };
      u.onend = u.onerror = function () { setSpeaking(false); };
      synth.speak(u);
      // onend가 안 오는 브라우저 대비: 글자 수로 대략 끝날 시간
      clearTimeout(speakTimer);
      speakTimer = setTimeout(function () { setSpeaking(false); }, 1500 + text.length * 260);
    } catch (_) {}
  }

  function stopSpeech() {
    try { if (synth && (synth.speaking || synth.pending)) synth.cancel(); } catch (_) {}
    Object.keys(recordings).forEach(function (k) {
      recordings[k].forEach(function (r) { if (howls[r.url]) howls[r.url].stop(); });
    });
    clearTimeout(speakTimer);
    setSpeaking(false);
  }

  /* ---------- 칭찬 문구 ---------- */
  var lastA = '', lastB = '', lastCheer = '';
  var PRAISE_A = ['해냈어!', '정말 잘했어!', '최고야!', '우와, 멋지다!'];
  var PRAISE_B = ['토끼를 찾았구나!', '토끼가 정말 좋아해!', '미로를 끝까지 왔어!', '혼자서 길을 찾았네!'];
  var CHEER_MID = ['잘하고 있어!', '좋아, 그쪽이야!', '씩씩하게 잘 가네!'];

  /** 축하 화면 칭찬 한 마디 (이름이 있으면 부른다) */
  function praiseLine() {
    var call = M.util.callName(M.store.data.name);
    lastA = pick(PRAISE_A, lastA);
    lastB = pick(PRAISE_B, lastB);
    return (call ? call + ', ' : '') + lastA + ' ' + lastB;
  }
  function cheerLine() { lastCheer = pick(CHEER_MID, lastCheer); return lastCheer; }

  /* ---------- 무음 모드에서도 소리 나게 (iOS) ----------
   * 아이패드가 무음(벨소리 끔)이면 Web Audio 소리(효과음·배경 음악)는 꺼지고 음성만 나온다.
   * 이 앱은 "미디어 재생" 앱이라고 알려 무음 모드에서도 소리가 나게 한다.
   *   iPadOS 17+: navigator.audioSession.type = 'playback'
   *   그 전 버전: 소리 없는 <audio>를 반복 재생해 두면 같은 효과 */
  var sessionMode = 'none', keepAlive = null;
  function setPlaybackSession() {
    try {
      if (navigator.audioSession) {
        navigator.audioSession.type = 'playback';
        sessionMode = 'audioSession:' + navigator.audioSession.type;
        return true;
      }
    } catch (_) {}
    return false;
  }
  setPlaybackSession();
  function silentWavUrl() {
    var rate = 8000, n = rate / 2, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
    function w(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    w(36, 'data'); v.setUint32(40, n, true);
    for (var i = 0; i < n; i++) v.setUint8(44 + i, 128); // 8비트 무음
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  function startKeepAlive() {
    if (sessionMode.indexOf('audioSession') === 0) return;
    try {
      if (!keepAlive) {
        keepAlive = document.createElement('audio');
        keepAlive.setAttribute('playsinline', '');
        keepAlive.setAttribute('x-webkit-airplay', 'deny');
        keepAlive.loop = true;
        keepAlive.preload = 'auto';
        keepAlive.src = silentWavUrl();
      }
      var p = keepAlive.play();
      if (p && p.then) p.then(function () { sessionMode = 'html-audio'; }, function () {});
    } catch (_) {}
  }

  /* ---------- iOS 잠금 해제 ---------- */
  var speechWarm = false;
  function unlock() {
    setPlaybackSession();
    startKeepAlive();
    var c = audio();
    if (c && c.state !== 'running') {
      try {
        quiet(c.resume());
        // 아주 짧은 무음을 한 번 재생해야 iOS가 확실히 열린다
        var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
        s.buffer = b; s.connect(c.destination); s.start(0);
      } catch (_) {}
    }
    if (synth && !speechWarm) {
      speechWarm = true;
      try {
        var u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        synth.speak(u);
      } catch (_) {}
    }
  }
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(function (type) {
    document.addEventListener(type, unlock, true);
  });

  // 앱이 가려지면(홈 화면으로 나가기 등) 소리를 멈추고, 돌아오면 다시 연다
  document.addEventListener('visibilitychange', function () {
    try { if (keepAlive && document.hidden) keepAlive.pause(); } catch (_) {}
    if (!ctx) return;
    try {
      if (ctx.state === 'closed') return;
      if (document.hidden) { stopSpeech(); quiet(ctx.suspend()); }
      else quiet(ctx.resume()); // 무음 오디오는 다음 터치(unlock) 때 다시 켜진다
    } catch (_) {}
  });

  M.sound = {
    unlock: unlock,
    sfx: sfx,
    say: say,
    stop: stopSpeech,
    praiseLine: praiseLine,
    cheerLine: cheerLine,
    /** 녹음 등록: key = 'guide' | 'praise' | 'cheer', list = [{url, format}] (빈 배열이면 지움) */
    setRecordings: function (key, list) { recordings[key] = list || []; },
    on: function (type, fn) { if (type === 'speech') listeners.push(fn); },
    get speaking() { return speaking; },
    get context() { return audio(); },
    get bus() { audio(); return bus; },
    get voiceName() { return koVoice ? koVoice.name : null; },
    /** 부모 설정 화면에 보여 줄 소리 상태 (문제 찾기용) */
    status: function () {
      return {
        ctx: ctx ? ctx.state : '아직 없음',
        rate: ctx ? ctx.sampleRate : 0,
        session: sessionMode + (keepAlive ? (keepAlive.paused ? '(멈춤)' : '(재생)') : ''),
        howler: !!window.Howler,
        voice: koVoice ? koVoice.name : '기본'
      };
    }
  };
})();
