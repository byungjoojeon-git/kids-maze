/* M.art — 직접 그린 SVG 그림 모음. 이모지·외부 캐릭터는 쓰지 않는다.
 * 모든 함수는 SVG 문자열을 돌려준다(hero·rabbit은 부위별 그림 HTML, js/rig.js). */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});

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

  /* ---------- 주인공 여자아이·토끼 친구 ----------
   * 직접 만든 부위별 그림(PNG)을 M.rig가 맞춰 붙이고 움직인다 (js/rig.js).
   * hero({pose:'stand'|'cheer'|'still', photo})  rabbit({pose:'sit'|'cheer'}) */
  function hero(opts) { return M.rig.girl(opts); }
  function rabbit(opts) { return M.rig.rabbit(opts); }

  /* ---------- 도착 친구 (부모 설정 friend) ----------
   * rabbit 토끼 인형 / bear 곰돌이 / cake 생일 케이크 / mom 엄마 사진(+ 몸) / dad 아빠 사진(+ 왕자님 옷).
   * 곰돌이·케이크는 그림 파일이 생기면 FRIEND_ART에 이름을 넣는다(없으면 고를 수 없음). */
  var FRIEND_ART = { bear: null, cake: null }; // 예: bear: 'bear.png' (assets/characters/)
  var FRIEND_NAME = { rabbit: '토끼', bear: '곰돌이', cake: '케이크', mom: '엄마', dad: '아빠' };
  var FRIEND_GUIDE = {
    rabbit: ['토끼한테', '가 보자!'], bear: ['곰돌이한테', '가 보자!'],
    cake: ['케이크', '먹으러 가자!'], mom: ['엄마한테', '가 보자!'], dad: ['아빠한테', '가 보자!']
  };
  /** 이 친구를 지금 고를 수 있나 (그림·사진이 있나) */
  function friendReady(kind) {
    if (kind === 'rabbit') return true;
    if (PEOPLE[kind]) return !!(M.media && M.media.has(kind));
    return !!FRIEND_ART[kind];
  }
  /** 지금 도착 친구 (고를 수 없는 상태면 토끼) */
  function friendKind() {
    var k = M.store.data.friend;
    return friendReady(k) ? k : 'rabbit';
  }
  /** 엄마·아빠: 둥근 얼굴 사진을 머리로, 그 아래 몸. 여자아이와 같은 2:3 비율·같은 크기.
   *  만세 때 두 팔을 들어 흔들고, 걸을 때는 다리를 번갈아 든다(css/style.css .rig.pp .pp-*).
   *  엄마는 왕비 옷(분홍 긴 드레스, 빨간 망토, 큰 왕관, 진주 목걸이),
   *  아빠는 파란 왕자님 옷(금 견장·단추·허리띠, 흰 어깨띠, 별 훈장). */
  var ppId = 0, PEOPLE = { mom: 1, dad: 1 };
  function personBody(kind, url) {
    var id = 'ppclip' + (++ppId), O = C.navy, SK = '#ffd9c2';
    var GOLD = '#ffc93c', GOLDD = '#e0a100', JACKET = '#3f6fd8', DRESS = '#ff8fa3';
    var dad = kind === 'dad';
    var line = ' stroke="' + O + '" stroke-width="4" stroke-linejoin="round"';
    function arm(cls, x1, y1, x2, y2) {
      var mx = x1 + (x2 - x1) * 0.72, my = y1 + (y2 - y1) * 0.72;
      return '<g class="' + cls + '">' +
        '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="' + O + '" stroke-width="22" stroke-linecap="round"/>' +
        '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="' + SK + '" stroke-width="14" stroke-linecap="round"/>' +
        (dad
          ? '<path d="M' + x1 + ' ' + y1 + 'L' + mx + ' ' + my + '" stroke="' + JACKET + '" stroke-width="15" stroke-linecap="round"/>' +
            '<circle cx="' + mx + '" cy="' + my + '" r="8" fill="' + GOLD + '"/>' // 금 소매 끝
          : '<circle cx="' + x1 + '" cy="' + (y1 + 4) + '" r="15" fill="' + DRESS + '"' + line + '/>') + // 볼록 소매
        '</g>';
    }
    function leg(cls, x) {
      if (dad) { // 흰 바지 + 진한 장화 + 금 띠
        return '<g class="' + cls + '"><rect x="' + x + '" y="226" width="19" height="40" rx="8"' + line + ' fill="#fff"/>' +
          '<path d="M' + (x - 3) + ' 254 h25 v18 q0 8 -8 8 h-17 q-8 0 -8 -8 z" fill="#3a2a3f"' + line + '/>' +
          '<rect x="' + (x - 3) + '" y="252" width="25" height="6" rx="3" fill="' + GOLD + '"/></g>';
      }
      // 엄마: 긴 드레스 아래로 구두만 살짝
      return '<g class="' + cls + '"><ellipse cx="' + (x + 9) + '" cy="276" rx="14" ry="9"' + line + ' fill="' + C.coral + '"/></g>';
    }
    var body, back = '', top = '';
    if (dad) {
      body =
        '<path d="M64 152 Q100 136 136 152 L148 236 Q100 246 52 236 Z"' + line + ' fill="' + JACKET + '"/>' +
        '<path d="M70 156 L140 230 L128 236 L60 166 Z" fill="#fff" opacity=".95"/>' + // 흰 어깨띠
        '<path d="M86 148 L100 166 L114 148" fill="#fff"' + line + '/>' +             // 흰 깃
        '<circle cx="100" cy="180" r="4.5" fill="' + GOLD + '" stroke="' + GOLDD + '" stroke-width="1.5"/>' +
        '<circle cx="100" cy="196" r="4.5" fill="' + GOLD + '" stroke="' + GOLDD + '" stroke-width="1.5"/>' +
        '<circle cx="100" cy="212" r="4.5" fill="' + GOLD + '" stroke="' + GOLDD + '" stroke-width="1.5"/>' +
        '<rect x="54" y="224" width="92" height="9" rx="4" fill="' + GOLD + '" stroke="' + GOLDD + '" stroke-width="2"/>';
      [62, 138].forEach(function (x) { // 금 견장 + 술
        body += '<ellipse cx="' + x + '" cy="156" rx="17" ry="8" fill="' + GOLD + '"' + line + '/>';
        for (var i = -12; i <= 12; i += 6) body += '<path d="M' + (x + i) + ' 162 v8" stroke="' + GOLDD + '" stroke-width="3" stroke-linecap="round"/>';
      });
      body += '<path class="pp-heart" d="M120 182 l3 7 7 0 -5.5 4.5 2 7 -6.5 -4 -6.5 4 2 -7 -5.5 -4.5 7 0z" fill="' + GOLD + '" stroke="' + GOLDD + '" stroke-width="1.2"/>'; // 별 훈장
    } else {
      // 왕비 옷 — 부모님이 고른 시안 2
      // 빨간 왕비 망토(몸 뒤, 흰 털 테두리)
      back = '<path d="M58 146 Q22 150 12 278 Q100 294 188 278 Q178 150 142 146 Z" fill="#d7385a"' + line + '/>' +
        '<path d="M16 274 Q100 290 184 274" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/>' +
        '<circle cx="50" cy="281" r="2.5" fill="' + O + '"/><circle cx="100" cy="287" r="2.5" fill="' + O + '"/><circle cx="150" cy="281" r="2.5" fill="' + O + '"/>';
      // 분홍 긴 드레스 + 밝은 가운데 천 + 물결 레이스 + 금 허리띠 + 진주 목걸이 + 반짝이
      var lace = 'M36 262';
      for (var lx = 36; lx < 164; lx += 16) lace += ' q8 10 16 0';
      body =
        '<path d="M64 152 Q100 136 136 152 L168 266 Q100 282 32 266 Z"' + line + ' fill="' + DRESS + '"/>' +
        '<path d="M88 196 L112 196 L132 270 Q100 278 68 270 Z" fill="#ffd0db" opacity=".95"/>' +
        '<path d="' + lace + '" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>' +
        '<path d="M70 190 Q100 200 130 190 L131 199 Q100 209 69 199 Z" fill="' + GOLD + '" stroke="' + GOLDD + '" stroke-width="2"/>';
      for (var pi = 0; pi < 7; pi++) {
        var t = pi / 6;
        body += '<circle cx="' + (76 + 48 * t) + '" cy="' + (168 + 12 * Math.sin(Math.PI * t)).toFixed(1) + '" r="3.6" fill="#fff" stroke="#c9d6ea" stroke-width="1.2"/>';
      }
      [[60, 236], [140, 236], [100, 248], [78, 214], [122, 214]].forEach(function (p) {
        body += '<path d="M' + p[0] + ' ' + (p[1] - 6) + ' l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" fill="' + GOLD + '"/>';
      });
      body += '<circle class="pp-heart" cx="100" cy="201" r="6" fill="#6fb8ff" stroke="#fff" stroke-width="2"/>'; // 허리띠 보석(만세 때 반짝)
      // 큰 왕관(머리 위, 움직이지 않음)
      top = '<path d="M70 18 L72 -10 L86 4 L100 -18 L114 4 L128 -10 L130 18 Q100 10 70 18 Z" fill="' + GOLD + '"' + line + '/>' +
        '<circle cx="72" cy="-12" r="4" fill="#fff" stroke="' + GOLDD + '"/><circle cx="100" cy="-20" r="4.5" fill="#fff" stroke="' + GOLDD + '"/><circle cx="128" cy="-12" r="4" fill="#fff" stroke="' + GOLDD + '"/>' +
        '<circle cx="100" cy="4" r="5" fill="' + C.coral + '"/><circle cx="84" cy="10" r="3.5" fill="#6fb8ff"/><circle cx="116" cy="10" r="3.5" fill="#6fb8ff"/>';
    }
    return '<svg class="pp-svg" viewBox="0 0 200 300" aria-hidden="true">' +
      '<defs><clipPath id="' + id + '"><circle cx="100" cy="86" r="71"/></clipPath></defs>' +
      back +
      leg('pp-leg-a', 74) + leg('pp-leg-b', 107) +
      arm('pp-arm-l', 64, 168, 38, 224) + arm('pp-arm-r', 136, 168, 162, 224) +
      '<g class="pp-bodies">' + body + '</g>' +
      // 머리: 둥근 사진 + 흰 테두리 + 코랄 테두리
      '<circle cx="100" cy="86" r="80" fill="#fff" stroke="' + C.coral + '" stroke-width="7"/>' +
      '<image href="' + url + '" x="29" y="15" width="142" height="142" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + id + ')"/>' +
      top + '</svg>';
  }
  /** 도착 친구 그림. opts.kind(없으면 지금 친구), opts.pose: 'cheer' */
  function friend(opts) {
    opts = opts || {};
    var kind = opts.kind || friendKind();
    if (PEOPLE[kind] && friendReady(kind)) {
      return '<div class="rig friend-pic pp ' + kind + (opts.pose === 'cheer' ? ' cheer' : '') + '">' +
        personBody(kind, M.media.url(kind)) + '</div>';
    }
    if ((kind === 'bear' || kind === 'cake') && FRIEND_ART[kind]) {
      return '<div class="rig friend-pic ' + kind + (opts.pose === 'cheer' ? ' cheer' : '') + '">' +
        '<img src="assets/characters/' + FRIEND_ART[kind] + '" alt="" draggable="false"></div>';
    }
    return M.rig.rabbit(opts);
  }
  /** 안내 문구 [첫 줄, 둘째 줄] — 말풍선과 음성에 쓴다 */
  function friendGuide() { return FRIEND_GUIDE[friendKind()]; }

  /* ---------- 친구가 아이를 찾아오는 판 (부모 설정 who) ----------
   * 아이가 친구(토끼·엄마·아빠 사진 등)를 끌고 가서, 기다리는 여자아이(주인공)를 찾는다. */
  var FRIEND_SUBJ = { rabbit: '토끼가', bear: '곰돌이가', cake: '케이크가', mom: '엄마가', dad: '아빠가' };
  /** 친구가 찾아오는 판의 안내 문구: ['토끼가', '서윤이 찾으러 가자!'] */
  function seekGuide() {
    var name = (M.store.data.name || '').trim();
    var who = name ? M.util.nameI(name) : '친구';
    return [FRIEND_SUBJ[friendKind()], who + ' 찾으러 가자!'];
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

  /* ---------- 8-3 규칙: 열쇠 · 문 · 무당벌레 · 비눗방울(잠긴 도착점) ---------- */
  function key(opts) {
    var dim = opts && opts.dim;
    var f = dim ? '#ffffff' : C.star, s = dim ? '#c9d7ea' : '#d99400';
    return '<svg class="art key" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-35 50 50)" stroke="' + s + '" stroke-linejoin="round">' +
      '<rect x="44" y="43" width="46" height="14" rx="6" fill="' + f + '" stroke-width="5"/>' +
      '<rect x="70" y="52" width="9" height="17" rx="3" fill="' + f + '" stroke-width="4"/>' +
      '<rect x="82" y="52" width="8" height="12" rx="3" fill="' + f + '" stroke-width="4"/>' +
      '<circle cx="30" cy="50" r="20" fill="' + f + '" stroke-width="6"/>' +
      '<circle cx="30" cy="50" r="7" fill="' + (dim ? '#eef4fb' : '#fff7e0') + '" stroke-width="4"/>' +
      (dim ? '' : '<ellipse cx="22" cy="40" rx="5" ry="8" fill="#fff" stroke="none" opacity=".6" transform="rotate(-20 22 40)"/>') +
      '</g></svg>';
  }
  /** 나무 문(자물쇠). o: 'v' 세로로 선 문(좌우로 지나가는 길) | 'h' 가로로 누운 문(위아래로 지나가는 길) */
  function door(o) {
    var v = o !== 'h';
    var W = v ? 40 : 100, H = v ? 100 : 40;
    var planks = '';
    for (var i = 1; i < 3; i++) {
      planks += v ? '<line x1="6" y1="' + (i * 33) + '" x2="34" y2="' + (i * 33) + '"/>' : '<line x1="' + (i * 33) + '" y1="6" x2="' + (i * 33) + '" y2="34"/>';
    }
    return '<svg class="art door" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
      '<rect x="3" y="3" width="' + (W - 6) + '" height="' + (H - 6) + '" rx="12" fill="#d9965a" stroke="#8a5a2b" stroke-width="5"/>' +
      '<g stroke="#b9773f" stroke-width="3" stroke-linecap="round">' + planks + '</g>' +
      '<circle cx="' + W / 2 + '" cy="' + H / 2 + '" r="12" fill="' + C.star + '" stroke="#d99400" stroke-width="4"/>' +
      '<path d="M' + W / 2 + ' ' + (H / 2 - 4) + ' v8" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/>' +
      '</svg>';
  }
  /** 무당벌레 (오른쪽을 봄) */
  function ladybug() {
    return '<svg class="art bug" viewBox="0 0 100 100" aria-hidden="true">' +
      '<g stroke="' + C.ink + '" stroke-width="5" stroke-linecap="round" fill="none">' +
      '<path d="M26 76 l-6 11 M45 78 v11 M64 76 l6 11"/>' +
      '<path d="M88 56 q3 -13 10 -15 M82 54 q-3 -13 3 -19"/></g>' +
      '<path d="M8 76 A37 37 0 0 1 82 76 Z" fill="#ff5a5f" stroke="' + C.ink + '" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M45 40 V76" stroke="' + C.ink + '" stroke-width="4"/>' +
      '<g fill="' + C.ink + '"><circle cx="28" cy="59" r="6.5"/><circle cx="22" cy="70" r="4"/><circle cx="60" cy="53" r="6.5"/><circle cx="64" cy="67" r="5"/></g>' +
      '<ellipse cx="28" cy="48" rx="7" ry="4" fill="#fff" opacity=".55" transform="rotate(-25 28 48)"/>' +
      '<circle cx="84" cy="66" r="13" fill="' + C.ink + '"/>' +
      '<circle cx="88" cy="62" r="5" fill="#fff"/><circle cx="89.5" cy="62.5" r="2.6" fill="' + C.ink + '"/>' +
      '<circle cx="89" cy="71" r="3" fill="' + C.blush + '"/>' +
      '</svg>';
  }
  /** 비눗방울: 별을 다 모으기 전까지 도착점의 친구를 감싼다 */
  function bubble() {
    return '<svg class="art soap" viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle cx="50" cy="50" r="46" fill="#bfe6ff" fill-opacity=".32" stroke="#8fd0ff" stroke-width="4"/>' +
      '<path d="M22 36 A32 32 0 0 1 44 16" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".9"/>' +
      '<circle cx="74" cy="74" r="5" fill="#fff" opacity=".8"/>' +
      '</svg>';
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
  var STICKERS = ['heart', 'flower', 'sun', 'rainbow', 'balloon', 'starface', 'moon', 'strawberry', 'butterfly'];

  /** opts.kind: 스티커 종류. 'heart*'처럼 끝에 '*'가 붙거나 opts.shiny면 반짝 스티커(금색 테두리·반짝이) */
  function sticker(opts) {
    opts = opts || {};
    var kind = opts.kind || 'heart';
    var shiny = !!opts.shiny || kind.slice(-1) === '*';
    kind = kind.replace('*', '');
    var inner = {
      moon:
        '<path d="M70 26 A36 36 0 1 0 92 78 A28 28 0 1 1 70 26 Z" fill="' + C.star + '" stroke="' + C.starD + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<circle cx="50" cy="66" r="3.5" fill="' + C.ink + '"/>' +
        '<path d="M42 76 Q48 81 55 77" stroke="' + C.ink + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
        '<circle cx="44" cy="72" r="4" fill="' + C.blush + '" opacity=".7"/>' +
        '<polygon points="' + starPoints(86, 36, 8, 3.5) + '" fill="#fff"/>',
      strawberry:
        '<path d="M60 100 C34 88 28 62 36 48 C44 36 76 36 84 48 C92 62 86 88 60 100 Z" fill="#ff5d73"/>' +
        '<path d="M40 44 L50 34 L60 42 L70 34 L80 44 Q60 52 40 44 Z" fill="' + C.green + '"/>' +
        '<path d="M60 40 V26" stroke="#3f9a4c" stroke-width="5" stroke-linecap="round"/>' +
        '<g fill="#ffe08a"><circle cx="48" cy="60" r="2.6"/><circle cx="62" cy="58" r="2.6"/><circle cx="74" cy="62" r="2.6"/>' +
        '<circle cx="54" cy="74" r="2.6"/><circle cx="68" cy="74" r="2.6"/><circle cx="60" cy="88" r="2.6"/></g>' +
        '<ellipse cx="46" cy="56" rx="5" ry="8" transform="rotate(-25 46 56)" fill="#fff" opacity=".45"/>',
      butterfly:
        '<g fill="#ff9ec7"><ellipse cx="38" cy="46" rx="20" ry="17" transform="rotate(-20 38 46)"/><ellipse cx="82" cy="46" rx="20" ry="17" transform="rotate(20 82 46)"/></g>' +
        '<g fill="' + C.purple + '"><ellipse cx="42" cy="76" rx="14" ry="12" transform="rotate(20 42 76)"/><ellipse cx="78" cy="76" rx="14" ry="12" transform="rotate(-20 78 76)"/></g>' +
        '<g fill="#fff" opacity=".7"><circle cx="36" cy="44" r="5"/><circle cx="84" cy="44" r="5"/></g>' +
        '<rect x="55" y="38" width="10" height="50" rx="5" fill="' + C.navy + '"/>' +
        '<path d="M58 40 Q52 28 46 26 M62 40 Q68 28 74 26" stroke="' + C.navy + '" stroke-width="3" fill="none" stroke-linecap="round"/>',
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
      '<svg class="art sticker' + (shiny ? ' shiny' : '') + '" viewBox="0 0 120 120" aria-hidden="true">' +
      '<circle cx="60" cy="64" r="55" fill="rgba(35,64,110,.15)"/>' +
      '<circle cx="60" cy="60" r="55" fill="' + (shiny ? C.star : '#fff') + '"/>' +
      '<circle cx="60" cy="60" r="49" fill="' + (shiny ? '#fff6d6' : '#fffaf0') + '"/>' +
      inner +
      (shiny
        ? '<g class="glint" fill="#fff" stroke="' + C.starD + '" stroke-width="1.5" stroke-linejoin="round">' +
          '<polygon points="' + starPoints(100, 18, 13, 5) + '"/>' +
          '<polygon points="' + starPoints(16, 96, 9, 3.5) + '"/></g>'
        : '') +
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
    key: key, door: door, ladybug: ladybug, bubble: bubble,
    friend: friend, friendReady: friendReady, friendKind: friendKind, friendGuide: friendGuide, seekGuide: seekGuide,
    FRIEND_NAME: FRIEND_NAME, FRIEND_ART: FRIEND_ART,
    home: home, gear: gear, speaker: speaker, again: again, next: next, play: play, close: close,
    newMaze: newMaze, rotateDevice: rotateDevice,
    sticker: sticker, stickerSlot: stickerSlot, hills: hills, cloud: cloud
  };
})();
