/* M.sound — 1단계의 최소 음성 구현.
 * 5단계에서 효과음·녹음 파일·음성 선택, 6단계에서 배경 음악·덕킹으로 확장한다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var synth = window.speechSynthesis || null;
  var koVoice = null;

  function pickVoice() {
    if (!synth) return;
    var list = synth.getVoices() || [];
    koVoice = list.filter(function (v) { return /^ko/i.test(v.lang); })[0] || null;
  }
  if (synth) {
    pickVoice();
    try { synth.addEventListener('voiceschanged', pickVoice); } catch (_) {}
  }

  M.sound = {
    /** iOS는 사용자 동작 안에서 한 번 소리를 내야 이후 재생이 허용된다. "시작!"에서 부른다. */
    unlock: function () {
      if (!synth) return;
      try {
        var u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        synth.speak(u);
      } catch (_) {}
    },
    say: function (text) {
      if (!synth || !text || !M.store.data.sound.voice) return;
      try {
        synth.cancel();
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR';
        if (koVoice) u.voice = koVoice;
        u.rate = 0.9;
        u.pitch = 1.15;
        synth.speak(u);
      } catch (_) {}
    },
    stop: function () {
      try { if (synth) synth.cancel(); } catch (_) {}
    }
  };
})();
