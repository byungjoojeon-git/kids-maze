/* M.art — 직접 그린 SVG 그림 모음. 이모지·외부 캐릭터는 쓰지 않는다.
 * 모든 함수는 SVG 문자열을 돌려준다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var uid = 0;

  var C = {
    navy: '#23406e', coral: '#ff6f86', coralD: '#d9506a', star: '#ffc93c', starD: '#f2a900',
    skin: '#ffdcc4', hair: '#5b3a29', dress: '#ff8fa3', dressD: '#ec6d87',
    blush: '#ff9fb0', mouth: '#e5576f', ink: '#3a2a2a', white: '#ffffff',
    sky: '#59b7ff', green: '#6cc56f', purple: '#b78cff', bunnyLine: '#e3cfd8'
  };

  function starPoints(cx, cy, R, r, rot) {
    var pts = [];
    rot = rot || 0;
    for (var i = 0; i < 10; i++) {
      var a = ((-90 + rot + i * 36) * Math.PI) / 180;
      var rr = i % 2 ? r : R;
      pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }

  /* ---------- 주인공 여자아이 (viewBox 0 0 200 300) ----------
   * opts.pose: 'stand' | 'cheer'   opts.photo: 원형으로 넣을 이미지 URL */
  function hero(opts) {
    opts = opts || {};
    var id = 'hero' + ++uid;
    var cheer = opts.pose === 'cheer';
    var arms = cheer
      ? '<path d="M70 162 Q38 142 26 104"/><path d="M130 162 Q162 142 174 104"/>'
      : '<path d="M68 164 Q46 186 40 212"/><path d="M132 164 Q154 186 160 212"/>';
    var hands = cheer ? [[24, 96], [176, 96]] : [[39, 218], [161, 218]];
    var face = opts.photo
      ? '<image href="' + opts.photo + '" x="39" y="27" width="122" height="122" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + id + 'c)"/>'
      : defaultFace(id);
    return (
      '<svg class="art hero" viewBox="0 0 200 300" aria-hidden="true">' +
      '<defs><clipPath id="' + id + 'c"><circle cx="100" cy="88" r="61"/></clipPath></defs>' +
      // 다리와 신발
      '<g class="legs" stroke="' + C.skin + '" stroke-width="17" stroke-linecap="round" fill="none">' +
      '<path d="M86 234 V278"/><path d="M114 234 V278"/></g>' +
      '<ellipse cx="82" cy="283" rx="16" ry="10" fill="' + C.coral + '"/>' +
      '<ellipse cx="118" cy="283" rx="16" ry="10" fill="' + C.coral + '"/>' +
      // 원피스
      '<g class="dress">' +
      '<path d="M74 150 Q100 140 126 150 L156 236 Q100 258 44 236 Z" fill="' + C.dress + '"/>' +
      '<path d="M44 236 Q100 258 156 236" stroke="' + C.dressD + '" stroke-width="7" fill="none" stroke-linecap="round"/>' +
      '<path d="M70 182 Q100 190 130 182" stroke="' + C.dressD + '" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<g fill="#fff" opacity=".75"><circle cx="78" cy="214" r="5"/><circle cx="100" cy="224" r="5"/><circle cx="122" cy="214" r="5"/>' +
      '<circle cx="90" cy="200" r="4"/><circle cx="112" cy="202" r="4"/><circle cx="66" cy="230" r="4"/><circle cx="134" cy="230" r="4"/></g>' +
      '<path d="M86 151 Q100 168 114 151" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/>' +
      '</g>' +
      // 팔 (원피스 바깥쪽으로) + 퍼프 소매
      '<g class="arms" stroke="' + C.skin + '" stroke-width="15" stroke-linecap="round" fill="none">' + arms + '</g>' +
      '<circle cx="' + hands[0][0] + '" cy="' + hands[0][1] + '" r="11" fill="' + C.skin + '"/>' +
      '<circle cx="' + hands[1][0] + '" cy="' + hands[1][1] + '" r="11" fill="' + C.skin + '"/>' +
      '<ellipse cx="72" cy="160" rx="14" ry="12" fill="' + C.dress + '" stroke="' + C.dressD + '" stroke-width="3"/>' +
      '<ellipse cx="128" cy="160" rx="14" ry="12" fill="' + C.dress + '" stroke="' + C.dressD + '" stroke-width="3"/>' +
      // 머리: 코랄 테두리 + 얼굴(사진 또는 기본 얼굴) + 머리핀
      '<g class="head">' +
      '<circle cx="100" cy="88" r="69" fill="' + C.coral + '"/>' +
      '<circle cx="100" cy="88" r="61" fill="' + C.skin + '"/>' +
      face +
      '<polygon points="' + starPoints(152, 34, 18, 8.5, 12) + '" fill="' + C.star + '" stroke="' + C.starD + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<circle cx="148" cy="30" r="3" fill="#fff" opacity=".8"/>' +
      '</g></svg>'
    );
  }

  function defaultFace(id) {
    return (
      '<g clip-path="url(#' + id + 'c)">' +
      '<path d="M36 98 C28 40 70 20 100 22 C132 20 172 40 164 98 C158 72 142 58 126 54 C116 72 94 76 74 66 C62 76 46 82 36 98 Z" fill="' + C.hair + '"/>' +
      '</g>' +
      '<ellipse cx="80" cy="99" rx="7.5" ry="9.5" fill="' + C.ink + '"/>' +
      '<ellipse cx="120" cy="99" rx="7.5" ry="9.5" fill="' + C.ink + '"/>' +
      '<circle cx="82.5" cy="95" r="2.8" fill="#fff"/><circle cx="122.5" cy="95" r="2.8" fill="#fff"/>' +
      '<ellipse cx="67" cy="117" rx="10" ry="6" fill="' + C.blush + '" opacity=".65"/>' +
      '<ellipse cx="133" cy="117" rx="10" ry="6" fill="' + C.blush + '" opacity=".65"/>' +
      '<path d="M88 118 Q100 136 112 118 Q100 124 88 118 Z" fill="' + C.mouth + '"/>'
    );
  }

  /* ---------- 토끼 친구: 분홍 봉제 인형 토끼 (viewBox 0 0 200 260) ----------
   * 우리가 직접 디자인한 인형: 길게 늘어진 귀, 보송한 분홍 털, 구슬 눈, 꿰맨 코.
   * 특정 브랜드 제품을 따라 그리지 않는다. */
  function rabbit(opts) {
    opts = opts || {};
    var id = 'bun' + ++uid;
    var cheer = opts.pose === 'cheer';
    var fur = 'url(#' + id + 'f)', line = '#e7a3b3', inner = '#fde3ea', stitch = '#c9657e';
    // 늘어진 귀: 머리 위에서 시작해 양옆으로 축 처진다. cheer일 때는 살짝 들린다.
    var ears = cheer
      ? '<path d="M78 86 C56 40 22 34 16 64 C12 86 34 104 70 102 Z"/><path d="M122 86 C144 40 178 34 184 64 C188 86 166 104 130 102 Z"/>'
      : '<path d="M80 84 C58 70 30 82 22 126 C16 158 30 176 44 170 C58 164 66 120 84 100 Z"/>' +
        '<path d="M120 84 C142 70 170 82 178 126 C184 158 170 176 156 170 C142 164 134 120 116 100 Z"/>';
    var earsIn = cheer
      ? '<path d="M74 90 C56 56 32 52 28 68 C26 82 42 94 66 96 Z"/><path d="M126 90 C144 56 168 52 172 68 C174 82 158 94 134 96 Z"/>'
      : '<path d="M78 94 C62 88 42 98 36 128 C32 150 40 160 46 156 C54 150 60 122 78 104 Z"/>' +
        '<path d="M122 94 C138 88 158 98 164 128 C168 150 160 160 154 156 C146 150 140 122 122 104 Z"/>';
    var arms = cheer
      ? '<ellipse cx="54" cy="166" rx="14" ry="24" transform="rotate(42 54 166)"/><ellipse cx="146" cy="166" rx="14" ry="24" transform="rotate(-42 146 166)"/>'
      : '<ellipse cx="62" cy="200" rx="14" ry="22" transform="rotate(16 62 200)"/><ellipse cx="138" cy="200" rx="14" ry="22" transform="rotate(-16 138 200)"/>';
    return (
      '<svg class="art rabbit" viewBox="0 0 200 260" aria-hidden="true">' +
      '<defs><radialGradient id="' + id + 'f" cx="45%" cy="35%" r="70%">' +
      '<stop offset="0" stop-color="#ffdbe4"/><stop offset=".7" stop-color="#f9bccb"/><stop offset="1" stop-color="#f2a7ba"/>' +
      '</radialGradient></defs>' +
      '<g fill="' + fur + '" stroke="' + line + '" stroke-width="3.5" stroke-linejoin="round">' +
      // 몸(앉은 인형), 발
      '<ellipse cx="100" cy="204" rx="50" ry="44"/>' +
      '<ellipse cx="72" cy="244" rx="24" ry="14"/><ellipse cx="128" cy="244" rx="24" ry="14"/>' +
      arms +
      // 머리 (살짝 넓적한 인형 머리)
      '<ellipse cx="100" cy="122" rx="58" ry="52"/>' +
      ears +
      '</g>' +
      '<g fill="' + inner + '">' + earsIn + '</g>' +
      // 발바닥, 배
      '<ellipse cx="72" cy="246" rx="11" ry="7" fill="' + inner + '"/><ellipse cx="128" cy="246" rx="11" ry="7" fill="' + inner + '"/>' +
      '<ellipse cx="100" cy="212" rx="28" ry="24" fill="' + inner + '" opacity=".8"/>' +
      // 털 결 (보송한 느낌)
      '<g stroke="#f4b0c0" stroke-width="2" stroke-linecap="round" opacity=".8">' +
      '<path d="M70 92 l-3 -5 M88 82 l-1 -6 M112 82 l1 -6 M130 92 l3 -5 M58 188 l-5 -2 M142 188 l5 -2"/></g>' +
      // 구슬 눈
      '<circle cx="80" cy="124" r="6.5" fill="' + C.ink + '"/><circle cx="120" cy="124" r="6.5" fill="' + C.ink + '"/>' +
      '<circle cx="82.5" cy="121.5" r="2.2" fill="#fff"/><circle cx="122.5" cy="121.5" r="2.2" fill="#fff"/>' +
      // 볼
      '<ellipse cx="66" cy="142" rx="10" ry="6" fill="#ff8fa8" opacity=".45"/><ellipse cx="134" cy="142" rx="10" ry="6" fill="#ff8fa8" opacity=".45"/>' +
      // 실로 꿰맨 코와 입 (Y 모양)
      '<path d="M94 136 L106 136 M100 136 V146 M100 146 Q94 152 88 149 M100 146 Q106 152 112 149" stroke="' + stitch + '" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>'
    );
  }

  /* ---------- 별 ---------- */
  function star(opts) {
    opts = opts || {};
    var dim = opts.dim;
    return (
      '<svg class="art star" viewBox="0 0 100 100" aria-hidden="true">' +
      '<polygon points="' + starPoints(50, 54, 44, 21) + '" fill="' + (dim ? '#ffffff' : C.star) + '" stroke="' + (dim ? '#c9d7ea' : C.starD) + '" stroke-width="7" stroke-linejoin="round"' + (dim ? ' opacity=".9"' : '') + '/>' +
      (dim ? '' : '<ellipse cx="38" cy="40" rx="7" ry="11" fill="#fff" opacity=".55" transform="rotate(-25 38 40)"/>') +
      '</svg>'
    );
  }

  /* ---------- 아이콘 (viewBox 0 0 64 64, 색은 currentColor) ---------- */
  function icon(inner) {
    return '<svg class="art icon" viewBox="0 0 64 64" aria-hidden="true">' + inner + '</svg>';
  }
  var S = 'stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none"';

  function home() {
    return icon(
      '<path d="M11 31 L32 12 L53 31 V52 Q53 55 50 55 H14 Q11 55 11 52 Z" fill="currentColor"/>' +
      '<rect x="26" y="37" width="12" height="18" rx="4" fill="' + C.coralD + '"/>'
    );
  }
  function gear() {
    var teeth = [0, 45, 90, 135].map(function (a) {
      return '<rect x="27" y="5" width="10" height="54" rx="3.5" transform="rotate(' + a + ' 32 32)"/>';
    }).join('');
    return icon('<g fill="currentColor">' + teeth + '<circle cx="32" cy="32" r="18"/></g><circle cx="32" cy="32" r="7.5" fill="#fff"/>');
  }
  function speaker() {
    return icon(
      '<path d="M9 25 H19 L32 14 V50 L19 39 H9 Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M40 24 Q46 32 40 40" ' + S + ' stroke-width="5"/>' +
      '<path d="M46 17 Q57 32 46 47" ' + S + ' stroke-width="5"/>'
    );
  }
  function again() {
    return icon(
      '<path d="M50 34 A18 18 0 1 1 42 17" ' + S + ' stroke-width="7"/>' +
      '<path d="M33 9 L45 16 L38 28" ' + S + ' stroke-width="7"/>'
    );
  }
  function next() {
    return icon('<path d="M13 32 H49 M35 17 L50 32 L35 47" ' + S + ' stroke-width="8"/>');
  }
  function play() {
    return icon('<path d="M22 13 L50 32 L22 51 Z" fill="currentColor" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>');
  }
  function close() {
    return icon('<path d="M18 18 L46 46 M46 18 L18 46" ' + S + ' stroke-width="8"/>');
  }
  function newMaze() {
    return icon(
      '<rect x="8" y="12" width="44" height="44" rx="8" ' + S + ' stroke-width="5"/>' +
      '<path d="M8 27 H34 M22 27 V42 M22 42 H40 M40 42 V56" ' + S + ' stroke-width="5"/>' +
      '<polygon points="' + starPoints(50, 14, 11, 5) + '" fill="' + C.star + '" stroke="' + C.starD + '" stroke-width="2" stroke-linejoin="round"/>'
    );
  }
  function rotateDevice() {
    return (
      '<svg class="art" viewBox="0 0 200 160" aria-hidden="true">' +
      '<rect x="62" y="18" width="76" height="112" rx="12" fill="#fff" stroke="' + C.navy + '" stroke-width="6"/>' +
      '<g class="rot-turn"><rect x="36" y="44" width="128" height="86" rx="12" fill="' + C.coral + '" opacity=".9"/>' +
      '<circle cx="152" cy="87" r="4" fill="#fff"/></g>' +
      '<path d="M26 40 Q34 14 62 10" stroke="' + C.navy + '" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<path d="M50 2 L64 10 L52 22" stroke="' + C.navy + '" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>'
    );
  }

  /* ---------- 스티커 (viewBox 0 0 120 120) ---------- */
  var STICKERS = ['heart', 'flower', 'sun', 'rainbow', 'balloon', 'starface'];

  function sticker(opts) {
    opts = opts || {};
    var kind = opts.kind || 'heart';
    var inner = {
      heart:
        '<path d="M60 94 C18 66 24 32 46 32 C54 32 58 38 60 43 C62 38 66 32 74 32 C96 32 102 66 60 94 Z" fill="' + C.coral + '"/>' +
        '<ellipse cx="45" cy="47" rx="7" ry="10" transform="rotate(-30 45 47)" fill="#fff" opacity=".55"/>',
      flower: (function () {
        var p = '';
        for (var i = 0; i < 5; i++) {
          var a = ((-90 + i * 72) * Math.PI) / 180;
          p += '<circle cx="' + (60 + 21 * Math.cos(a)).toFixed(1) + '" cy="' + (60 + 21 * Math.sin(a)).toFixed(1) + '" r="16" fill="#ff9ec7"/>';
        }
        return p + '<circle cx="60" cy="60" r="13" fill="' + C.star + '"/><circle cx="56" cy="56" r="4" fill="#fff" opacity=".6"/>';
      })(),
      sun: (function () {
        var r = '';
        for (var i = 0; i < 8; i++) {
          r += '<path d="M60 22 V12" stroke="#ffad1f" stroke-width="7" stroke-linecap="round" transform="rotate(' + i * 45 + ' 60 60)"/>';
        }
        return r + '<circle cx="60" cy="60" r="28" fill="' + C.star + '"/>' +
          '<circle cx="51" cy="56" r="3.5" fill="' + C.ink + '"/><circle cx="69" cy="56" r="3.5" fill="' + C.ink + '"/>' +
          '<path d="M50 66 Q60 76 70 66" stroke="' + C.ink + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
          '<circle cx="45" cy="66" r="4" fill="' + C.blush + '" opacity=".7"/><circle cx="75" cy="66" r="4" fill="' + C.blush + '" opacity=".7"/>';
      })(),
      rainbow:
        '<g fill="none" stroke-width="8" stroke-linecap="round">' +
        '<path d="M22 80 A38 38 0 0 1 98 80" stroke="' + C.coral + '"/>' +
        '<path d="M30 80 A30 30 0 0 1 90 80" stroke="' + C.star + '"/>' +
        '<path d="M38 80 A22 22 0 0 1 82 80" stroke="' + C.green + '"/>' +
        '<path d="M46 80 A14 14 0 0 1 74 80" stroke="' + C.sky + '"/></g>' +
        '<g fill="#e3f2ff"><circle cx="24" cy="84" r="10"/><circle cx="36" cy="86" r="8"/><circle cx="96" cy="84" r="10"/><circle cx="84" cy="86" r="8"/></g>',
      balloon:
        '<path d="M60 80 Q52 92 62 100 Q70 106 62 114" stroke="' + C.navy + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="60" cy="50" rx="25" ry="30" fill="' + C.purple + '"/>' +
        '<path d="M55 80 L65 80 L60 74 Z" fill="' + C.purple + '"/>' +
        '<ellipse cx="50" cy="40" rx="6" ry="10" transform="rotate(-20 50 40)" fill="#fff" opacity=".5"/>',
      starface:
        '<polygon points="' + starPoints(60, 63, 42, 20) + '" fill="' + C.star + '" stroke="' + C.starD + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<circle cx="52" cy="62" r="3.5" fill="' + C.ink + '"/><circle cx="68" cy="62" r="3.5" fill="' + C.ink + '"/>' +
        '<path d="M53 71 Q60 78 67 71" stroke="' + C.ink + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
    }[kind] || '';
    return (
      '<svg class="art sticker" viewBox="0 0 120 120" aria-hidden="true">' +
      '<circle cx="60" cy="64" r="55" fill="rgba(35,64,110,.15)"/>' +
      '<circle cx="60" cy="60" r="55" fill="#fff"/>' +
      '<circle cx="60" cy="60" r="49" fill="#fffaf0"/>' +
      inner +
      '</svg>'
    );
  }

  function stickerSlot() {
    return '<svg class="art sticker slot" viewBox="0 0 120 120" aria-hidden="true">' +
      '<circle cx="60" cy="60" r="50" fill="rgba(255,255,255,.45)" stroke="#fff" stroke-width="6" stroke-dasharray="14 12" stroke-linecap="round"/></svg>';
  }

  /* ---------- 배경: 언덕, 구름 ---------- */
  function hills() {
    return (
      '<svg class="art hills" viewBox="0 0 1180 320" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M0 150 Q220 40 470 130 Q700 210 900 110 Q1060 40 1180 90 V320 H0 Z" fill="#a6e3a0"/>' +
      '<path d="M0 220 Q260 110 560 200 Q820 270 1180 170 V320 H0 Z" fill="#8fd98a"/>' +
      '<path d="M0 280 Q400 220 760 270 Q980 300 1180 250 V320 H0 Z" fill="' + C.green + '"/>' +
      '</svg>'
    );
  }
  function cloud() {
    return '<svg class="art cloud" viewBox="0 0 200 100" aria-hidden="true"><g fill="#fff">' +
      '<circle cx="60" cy="60" r="32"/><circle cx="100" cy="44" r="40"/><circle cx="145" cy="62" r="30"/>' +
      '<rect x="40" y="58" width="130" height="34" rx="17"/></g></svg>';
  }

  M.art = {
    colors: C, STICKERS: STICKERS, starPoints: starPoints,
    hero: hero, rabbit: rabbit, star: star,
    home: home, gear: gear, speaker: speaker, again: again, next: next, play: play, close: close,
    newMaze: newMaze, rotateDevice: rotateDevice,
    sticker: sticker, stickerSlot: stickerSlot, hills: hills, cloud: cloud
  };
})();
