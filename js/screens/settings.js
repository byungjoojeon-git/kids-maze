/* 4. 부모 설정 화면 — 톱니바퀴를 2초 길게 눌러야 열린다.
 * 탭 6개: 아이(사진·이름·원피스 색) / 친구(도착 친구) / 미로(크기·모양·돌아가는 길·손가락 감도) / 규칙(별·열쇠·무당벌레)
 *         / 소리(목소리·효과음 켜기·끄기) / 관리(지우기, 저장 상태)
 * 사진은 M.media(이 기기의 IndexedDB)에만 저장된다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  M.screens = M.screens || {};
  var U, el, input, back = 'start', tab = 'kid';
  var PEOPLE = [['mom', '엄마'], ['dad', '아빠']]; // 사진을 넣는 도착 친구

  function $all(sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  function mark(list, test) { list.forEach(function (b) { b.classList.toggle('on', !!test(b)); }); }

  /* ----- 탭 ----- */
  function showTab(name) {
    tab = name;
    mark($all('.set-tab'), function (b) { return b.getAttribute('data-tab') === name; });
    mark($all('.set-panel'), function (p) { return p.getAttribute('data-panel') === name; });
    input.blur();
    render();
  }

  /* ----- 화면 채우기 ----- */
  function renderKid() {
    var d = M.store.data;
    U.$('#set-hero', el).innerHTML = M.art.hero({ pose: 'still' });
    U.$('#set-photo-del', el).disabled = !M.media.has('photo');
    mark($all('[data-dress]'), function (b) { return b.getAttribute('data-dress') === d.dress; });
    preview();
  }
  function preview() {
    var call = U.callName(input.value);
    U.$('#set-name-preview', el).textContent = call ? call + ', 해냈어!' : '해냈어!';
  }
  function renderFriend() {
    var now = M.art.friendKind();
    $all('.friend-tile').forEach(function (t) {
      var k = t.getAttribute('data-friend'), ready = M.art.friendReady(k);
      t.classList.toggle('on', k === now);
      var person = k === 'mom' || k === 'dad';
      t.classList.toggle('off', !ready && !person);
      t.querySelector('.ft-art').innerHTML = ready ? M.art.friend({ kind: k }) : (person ? '<span class="ft-empty"></span>' : '');
    });
    PEOPLE.forEach(function (p) {
      var has = M.media.has(p[0]);
      U.$('#set-' + p[0] + '-btn', el).textContent = p[1] + (has ? ' 사진 바꾸기' : ' 사진 넣기');
      U.$('#set-' + p[0] + '-del', el).disabled = !has;
    });
    mark($all('[data-who]'), function (b) { return b.getAttribute('data-who') === M.store.data.who; });
  }
  function renderMaze() {
    var d = M.store.data;
    var sz = d.size.mode === 'manual' ? String(d.size.manual) : 'auto';
    mark($all('[data-size]'), function (b) { return b.getAttribute('data-size') === sz; });
    mark($all('[data-algo]'), function (b) { return b.getAttribute('data-algo') === d.maze.algo; });
    mark($all('[data-loops]'), function (b) { return Math.abs(parseFloat(b.getAttribute('data-loops')) - d.maze.loops) < 0.01; });
    mark($all('[data-sens]'), function (b) { return b.getAttribute('data-sens') === d.control.sens; });
    var n = 6 + Math.max(0, Math.min(6, d.level | 0));
    U.$('#set-level-note', el).textContent = d.size.mode === 'auto'
      ? '자동: 지금 ' + n + '×' + n + '. 3번 이어서 빨리 끝내면 한 칸 커지고, 오래 헤매면 한 칸 작아져요. 바꾼 설정은 다음 미로부터 적용돼요.'
      : '크기를 정해 두면 자동으로 바뀌지 않아요. 바꾼 설정은 다음 미로부터 적용돼요.';
  }
  function renderRules() {
    $all('[data-rule]').forEach(function (row) {
      var v = M.store.data.rules[row.getAttribute('data-rule')];
      mark(Array.prototype.slice.call(row.querySelectorAll('[data-v]')), function (b) { return b.getAttribute('data-v') === v; });
    });
  }
  function renderSound() {
    $all('[data-sound]').forEach(function (row) {
      var on = M.store.data.sound[row.getAttribute('data-sound')] !== false;
      mark(Array.prototype.slice.call(row.querySelectorAll('[data-on]')), function (b) { return (b.getAttribute('data-on') === '1') === on; });
    });
    var v = M.sound.voiceName;
    U.$('#set-voice-name', el).textContent = '지금 목소리: ' + (v || '기본 목소리') +
      (v && /향상|enhanced|프리미엄|premium/i.test(v) ? ' (고음질)' : '');
  }
  function renderManage() {
    var where = { indexedDB: '이 기기(안전하게 저장)', localStorage: '이 기기(작은 저장 공간)', memory: '임시(앱을 닫으면 사라짐)' }[M.media.mode];
    U.$('#set-store-info', el).textContent = '설정: ' + (M.store.persistent ? '이 기기에 저장' : '임시 저장') +
      ' · 사진: ' + where + ' · 스티커 ' + M.store.data.stickers.length + '개 · 끝낸 미로 ' + M.store.data.cleared + '개';
  }
  function render() {
    ({ kid: renderKid, friend: renderFriend, maze: renderMaze, rules: renderRules, sound: renderSound, manage: renderManage })[tab]();
    U.$('#set-foot', el).textContent = M.store.persistent
      ? '설정은 이 기기에 저장돼요.'
      : '지금은 저장이 안 돼요(사생활 보호 모드 등). 앱을 닫으면 설정이 사라져요.';
  }

  /* ----- 사진 고르기 → 맞추기 → 저장 ----- */
  function pickPhoto(inputEl, kind, key, after) {
    inputEl.addEventListener('change', function () {
      var file = inputEl.files && inputEl.files[0];
      inputEl.value = '';
      if (!file) return;
      M.crop.open({ file: file, kind: kind }).then(function (blob) {
        if (!blob) return;
        return M.media.set(key, blob).then(function () { if (after) after(); render(); });
      }).catch(function () {
        U.$('#set-foot', el).textContent = '사진을 열 수 없어요. 다른 사진으로 해 볼까요?';
      });
    });
  }

  /* ----- 두 번 눌러야 하는 버튼(지우기) ----- */
  function confirmTap(btn, fn) {
    var label = btn.textContent, timer = 0;
    U.onTap(btn, function () {
      if (!btn.classList.contains('asking')) {
        btn.classList.add('asking');
        btn.textContent = btn.getAttribute('data-ask');
        clearTimeout(timer);
        timer = setTimeout(function () { btn.classList.remove('asking'); btn.textContent = label; }, 3000);
        return;
      }
      clearTimeout(timer);
      btn.classList.remove('asking');
      btn.textContent = '지웠어요';
      setTimeout(function () { btn.textContent = label; }, 1500);
      fn();
    });
  }

  M.screens.settings = {
    id: 'screen-settings',
    init: function (root) {
      U = M.util;
      el = root;
      input = U.$('#set-name', el);

      $all('.set-tab').forEach(function (b) { U.onTap(b, function () { showTab(b.getAttribute('data-tab')); }); });

      // 아이
      input.addEventListener('input', function () {
        preview();
        var v = input.value.trim();
        M.store.update(function (d) { d.name = v; });
      });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
      pickPhoto(U.$('#set-photo-file', el), 'face', 'photo');
      U.onTap(U.$('#set-photo-del', el), function () { if (M.media.has('photo')) M.media.del('photo').then(render); });
      $all('[data-dress]').forEach(function (b) {
        U.onTap(b, function () {
          var c = b.getAttribute('data-dress');
          M.store.update(function (d) { d.dress = c; });
          M.rig.setDress(c);
          render();
        });
      });

      // 친구
      $all('.friend-tile').forEach(function (t) {
        U.onTap(t, function () {
          var k = t.getAttribute('data-friend');
          if (!M.art.friendReady(k)) {
            // 엄마·아빠는 사진부터: 아래 버튼을 흔들어 알려 준다
            if (k === 'mom' || k === 'dad') U.replayClass(U.$('#set-' + k + '-btn', el), 'wiggle');
            return;
          }
          M.store.update(function (d) { d.friend = k; });
          render();
        });
      });
      PEOPLE.forEach(function (p) {
        var k = p[0];
        pickPhoto(U.$('#set-' + k + '-file', el), 'circle', k, function () {
          M.store.update(function (d) { d.friend = k; }); // 사진을 넣으면 바로 그 친구로
        });
        U.onTap(U.$('#set-' + k + '-del', el), function () {
          if (!M.media.has(k)) return;
          M.media.del(k).then(function () {
            if (M.store.data.friend === k) M.store.update(function (d) { d.friend = 'rabbit'; });
            render();
          });
        });
      });

      $all('[data-who]').forEach(function (b) {
        U.onTap(b, function () { M.store.update(function (d) { d.who = b.getAttribute('data-who'); }); render(); });
      });

      // 미로
      $all('[data-size]').forEach(function (b) {
        U.onTap(b, function () {
          var v = b.getAttribute('data-size');
          M.store.update(function (d) {
            if (v === 'auto') d.size.mode = 'auto';
            else { d.size.mode = 'manual'; d.size.manual = parseInt(v, 10); }
          });
          render();
        });
      });
      $all('[data-algo]').forEach(function (b) {
        U.onTap(b, function () { M.store.update(function (d) { d.maze.algo = b.getAttribute('data-algo'); }); render(); });
      });
      $all('[data-loops]').forEach(function (b) {
        U.onTap(b, function () { M.store.update(function (d) { d.maze.loops = parseFloat(b.getAttribute('data-loops')); }); render(); });
      });
      $all('[data-sens]').forEach(function (b) {
        U.onTap(b, function () { M.store.update(function (d) { d.control.sens = b.getAttribute('data-sens'); }); render(); });
      });

      // 규칙
      $all('[data-rule]').forEach(function (row) {
        var key = row.getAttribute('data-rule');
        Array.prototype.forEach.call(row.querySelectorAll('[data-v]'), function (b) {
          U.onTap(b, function () { M.store.update(function (d) { d.rules[key] = b.getAttribute('data-v'); }); render(); });
        });
      });

      // 소리
      $all('[data-sound]').forEach(function (row) {
        var key = row.getAttribute('data-sound');
        Array.prototype.forEach.call(row.querySelectorAll('[data-on]'), function (b) {
          U.onTap(b, function () {
            var on = b.getAttribute('data-on') === '1';
            M.store.update(function (d) { d.sound[key] = on; });
            if (!on && key === 'voice') M.sound.stop();
            if (key === 'bgm') M.music.refresh();
            render();
          });
        });
      });

      // 관리
      confirmTap(U.$('#set-reset-progress', el), function () { M.store.resetProgress(); render(); });
      confirmTap(U.$('#set-reset-all', el), function () {
        M.store.reset();
        M.media.clear().then(function () {
          M.rig.setDress('blue');
          input.value = '';
          render();
        });
      });

      U.onTap(U.$('#set-close', el), function () {
        input.blur();
        M.app.show(back, back === 'play' ? { resume: true } : {});
      });
    },
    enter: function (params) {
      back = (params && params.from) || 'start';
      if (back === 'settings') back = 'start';
      input.value = M.store.data.name;
      showTab('kid');
    },
    leave: function () {
      input.blur();
      // 바뀐 친구·사진·원피스가 다른 화면에도 바로 보이게
      U.fillArt(document);
    }
  };
})();
