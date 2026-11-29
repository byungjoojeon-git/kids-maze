/* M.level — 8-4 자동 난이도 (부모 설정 미로 크기가 "자동"일 때만)
 *   빨리 끝낸 판이 3번 이어지면 → 한 단계 올림(미로가 한 칸 커짐)
 *   오래 걸리거나 많이 헤맨 판   → 한 단계 내림 (아이에게는 아무 표시 없음)
 *   그 사이                     → 이어 온 "빨리" 수만 0으로
 *   "한 번 더"(같은 미로)는 올림 횟수에 세지 않는다(내림은 셈).
 * 기준 걸음 = 꼭 필요한 걸음: 정답 길, 열쇠가 있으면 열쇠를 들렀다 가는 길,
 *             별을 다 모아야 하면 가까운 별부터 차례로 들르는 길(어림). */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var MAX = 6;

  /** 꼭 필요한 걸음 수(어림) */
  function ideal(m, rules) {
    rules = rules || {};
    var pts = [];
    if (rules.stars) pts = pts.concat(m.stars || []);
    if (rules.key && m.key) pts.push(m.key);
    if (!pts.length) return m.pathLength;
    var D = M.maze.distances, at = m.start, total = 0;
    var left = pts.slice();
    while (left.length) { // 가장 가까운 곳부터
      var dist = D(m, at.x, at.y), bi = 0, bd = 1e9;
      for (var i = 0; i < left.length; i++) {
        var v = dist[m.idx(left[i].x, left[i].y)];
        if (v >= 0 && v < bd) { bd = v; bi = i; }
      }
      total += bd < 1e9 ? bd : 0;
      at = left.splice(bi, 1)[0];
    }
    var g = D(m, at.x, at.y)[m.idx(m.goal.x, m.goal.y)];
    return total + Math.max(0, g);
  }

  /** 한 판 결과를 판정: 'fast' | 'slow' | 'ok' */
  function judge(r) {
    var base = Math.max(1, r.ideal || r.optimal || 1);
    var wait = r.mover ? 6000 : 0; // 무당벌레를 기다리는 시간
    if (r.steps > base * 3 + 8 || r.ms > base * 3500 + 60000 + wait) return 'slow';
    if (r.steps <= base * 1.5 + 2 && r.ms <= base * 1200 + 8000 + wait) return 'fast';
    return 'ok';
  }

  /** 결과를 반영해 단계를 바꾼다. 돌려주는 값: +1(커짐) | -1(작아짐) | 0 */
  function record(r, opts) {
    var d = M.store.data;
    if (!r || d.size.mode !== 'auto' || (opts && opts.fixed)) return 0;
    var j = judge(r), change = 0;
    M.store.update(function (s) {
      if (j === 'slow') {
        s.streak = 0;
        if (s.level > 0) { s.level -= 1; change = -1; }
      } else if (j === 'fast') {
        if (r.replay) return; // 같은 미로 다시 하기는 세지 않음
        s.streak += 1;
        if (s.streak >= 3) {
          s.streak = 0;
          if (s.level < MAX) { s.level += 1; change = 1; }
        }
      } else {
        s.streak = 0;
      }
    });
    if (window.console) console.info('[level] ' + j + ' → 단계 ' + d.level + ' (빨리 ' + d.streak + '번째)');
    return change;
  }

  M.level = { ideal: ideal, judge: judge, record: record, MAX: MAX };
})();
