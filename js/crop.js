/* M.crop — 사진 맞추기 창.
 * M.crop.open({ file, kind: 'face' | 'circle' }) → Promise<Blob | null(취소)>
 *   face  : 주인공 머리 그림(얼굴 자리가 뚫린 틀)을 사진 위에 겹쳐 보여 준다 → 보이는 그대로 얼굴에 들어간다.
 *   circle: 동그란 틀 (엄마 얼굴 사진).
 * 한 손가락으로 옮기기, 두 손가락으로 크기 바꾸기, −/+ 버튼으로도 크기 바꾸기.
 * 결과는 작은 JPEG(얼굴 300×262, 동그라미 256×256)로 만들어 이 기기에만 저장한다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var MAX_SRC = 1600; // 큰 사진은 먼저 이 크기로 줄인다(메모리 절약)

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, MAX_SRC / Math.max(w, h));
        var c = document.createElement('canvas');
        c.width = Math.round(w * k);
        c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('사진을 열 수 없어요')); };
      img.src = url;
    });
  }

  function toBlob(canvas) {
    return new Promise(function (resolve) {
      if (canvas.toBlob) return canvas.toBlob(function (b) { resolve(b); }, 'image/jpeg', 0.88);
      var s = canvas.toDataURL('image/jpeg', 0.88), bin = atob(s.split(',')[1]), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      resolve(new Blob([arr], { type: 'image/jpeg' }));
    });
  }

  function open(opts) {
    var face = opts.kind !== 'circle';
    return loadImage(opts.file).then(function (src) {
      return new Promise(function (resolve) {
        var U = M.util;
        // 보이는 창(무대 좌표)과 결과 크기
        var K = 0.72, G = M.rig.GIRL;
        var VW, VH, OW, OH, boxW, boxH, viewX, viewY;
        if (face) {
          VW = G.photo.box[2] * K; VH = G.photo.box[3] * K;
          boxW = G.frame.box[2] * K; boxH = G.frame.box[3] * K;
          viewX = (G.photo.box[0] - G.frame.box[0]) * K; viewY = (G.photo.box[1] - G.frame.box[1]) * K;
          OW = 300; OH = 262;
        } else {
          VW = VH = 420; boxW = boxH = 420; viewX = viewY = 0; OW = OH = 256;
        }

        var layer = document.createElement('div');
        layer.className = 'crop-layer';
        layer.innerHTML =
          '<div class="stage"><div class="stage-inner">' +
          '<h2 class="crop-title title">' + (face ? '얼굴 맞추기' : '사진 맞추기') + '</h2>' +
          '<div class="crop-box' + (face ? '' : ' circle') + '" style="width:' + boxW + 'px;height:' + boxH + 'px">' +
          '<div class="crop-view" style="left:' + viewX + 'px;top:' + viewY + 'px;width:' + VW + 'px;height:' + VH + 'px"></div>' +
          (face ? '<img class="crop-frame" src="assets/characters/' + G.frame.src + '" alt="" draggable="false">' : '<div class="crop-ring"></div>') +
          '</div>' +
          '<p class="crop-hint">한 손가락으로 옮기고, 두 손가락으로 크기를 바꿔요</p>' +
          '<div class="crop-buttons">' +
          '<button type="button" class="btn round white" data-z="-1" aria-label="작게">−</button>' +
          '<button type="button" class="btn round white" data-z="1" aria-label="크게">+</button>' +
          '<button type="button" class="btn white" data-act="cancel">취소</button>' +
          '<button type="button" class="btn" data-act="ok">이 사진으로</button>' +
          '</div></div></div>';
        document.body.appendChild(layer);
        var box = layer.querySelector('.crop-box'), view = layer.querySelector('.crop-view');
        src.className = 'crop-img';
        view.appendChild(src);

        var iw = src.width, ih = src.height;
        var minS = Math.max(VW / iw, VH / ih);
        var s = minS, x = (VW - iw * s) / 2, y = (VH - ih * s) / 2;
        function clamp() {
          s = Math.max(minS, Math.min(minS * 6, s));
          x = Math.min(0, Math.max(VW - iw * s, x));
          y = Math.min(0, Math.max(VH - ih * s, y));
        }
        function draw() {
          clamp();
          src.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
        }
        function zoomAt(ratio, mx, my) {
          var ns = Math.max(minS, Math.min(minS * 6, s * ratio));
          x = mx - (mx - x) * (ns / s);
          y = my - (my - y) * (ns / s);
          s = ns;
          draw();
        }
        draw();

        // 손가락: 하나면 옮기기, 둘이면 크기
        var pts = {};
        function list() { return Object.keys(pts).map(function (k) { return pts[k]; }); }
        function local(e) {
          var r = view.getBoundingClientRect(), sc = U.scale || 1;
          return { x: (e.clientX - r.left) / sc, y: (e.clientY - r.top) / sc };
        }
        box.addEventListener('pointerdown', function (e) {
          try { box.setPointerCapture(e.pointerId); } catch (_) {}
          pts[e.pointerId] = local(e);
        });
        box.addEventListener('pointermove', function (e) {
          if (!pts[e.pointerId]) return;
          var before = list(), p = local(e);
          if (before.length === 1) {
            x += p.x - pts[e.pointerId].x;
            y += p.y - pts[e.pointerId].y;
            pts[e.pointerId] = p;
            draw();
          } else if (before.length >= 2) {
            var other = before.filter(function (q) { return q !== pts[e.pointerId]; })[0];
            var d0 = Math.hypot(pts[e.pointerId].x - other.x, pts[e.pointerId].y - other.y);
            var d1 = Math.hypot(p.x - other.x, p.y - other.y);
            pts[e.pointerId] = p;
            if (d0 > 4) zoomAt(d1 / d0, (p.x + other.x) / 2, (p.y + other.y) / 2);
          }
        });
        function up(e) { delete pts[e.pointerId]; }
        box.addEventListener('pointerup', up);
        box.addEventListener('pointercancel', up);

        Array.prototype.forEach.call(layer.querySelectorAll('[data-z]'), function (b) {
          U.onTap(b, function () { zoomAt(b.getAttribute('data-z') === '1' ? 1.15 : 1 / 1.15, VW / 2, VH / 2); });
        });
        function close(result) {
          layer.classList.add('closing');
          setTimeout(function () { if (layer.parentNode) layer.parentNode.removeChild(layer); }, 200);
          resolve(result);
        }
        U.onTap(layer.querySelector('[data-act="cancel"]'), function () { close(null); });
        U.onTap(layer.querySelector('[data-act="ok"]'), function () {
          var out = document.createElement('canvas');
          out.width = OW;
          out.height = OH;
          var c = out.getContext('2d');
          c.imageSmoothingQuality = 'high';
          c.drawImage(src, -x / s, -y / s, VW / s, VH / s, 0, 0, OW, OH);
          toBlob(out).then(close);
        });
      });
    });
  }

  M.crop = { open: open };
})();
