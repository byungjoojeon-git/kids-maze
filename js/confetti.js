/* M.Confetti — 화면 전체에 떨어지는 색종이 (캔버스). */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var COLORS = ['#ff6f86', '#ffc93c', '#6cc56f', '#59b7ff', '#b78cff', '#ffffff', '#ff9ec7'];

  M.Confetti = function (canvas) {
    var ctx = canvas.getContext('2d');
    var parts = [];
    var raf = 0;
    var running = false;
    var W = 0, H = 0, unit = 1;

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      unit = M.util.scale || 1;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function make(fromTop) {
      return {
        x: Math.random() * W,
        y: fromTop ? -20 - Math.random() * 60 : -Math.random() * H,
        vx: (Math.random() - 0.5) * 1.6 * unit,
        vy: (1.6 + Math.random() * 2.4) * unit,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.18,
        flip: Math.random() * Math.PI * 2,
        w: (10 + Math.random() * 10) * unit,
        h: (7 + Math.random() * 7) * unit,
        round: Math.random() < 0.3,
        color: COLORS[(Math.random() * COLORS.length) | 0]
      };
    }

    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.flip += 0.07;
        p.x += p.vx + Math.sin(p.flip) * 0.9 * unit;
        p.y += p.vy;
        p.rot += p.vr;
        if (p.y > H + 30) parts[i] = make(true);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.flip));
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.h * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    }

    return {
      start: function (count) {
        resize();
        parts = [];
        for (var i = 0; i < (count || 110); i++) parts.push(make(false));
        running = true;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      },
      stop: function () {
        running = false;
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, W, H);
      },
      resize: resize
    };
  };
})();
