/* 서비스 워커 — 오프라인 실행.
 * 앱 파일: 저장된 것을 바로 보여 주고(빠름·오프라인), 뒤에서 새 버전을 받아 둔다
 *          → 업데이트는 "다음에 앱을 열 때" 반영된다 (stale-while-revalidate).
 * 글꼴·Howler.js: 한 번 받은 바깥 파일은 계속 저장해 두고 쓴다.
 * 파일을 새로 추가하면 SHELL에 넣고 VERSION을 올린다. */
var VERSION = 'v14';
var CACHE = 'kids-maze-' + VERSION;
var FONT_CACHE = 'kids-maze-fonts'; // 바깥 파일(글꼴, Howler.js) — 버전이 고정된 주소라 계속 보관
var HOWLER = 'https://cdnjs.cloudflare.com/ajax/libs/howler/2.2.4/howler.min.js';
var SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/storage.js',
  'js/media.js',
  'js/util.js',
  'js/art.js',
  'js/rig.js',
  'js/crop.js',
  'js/sound.js',
  'js/music.js',
  'js/confetti.js',
  'js/maze.js',
  'js/board.js',
  'js/player.js',
  'js/extras.js',
  'js/level.js',
  'js/screens/start.js',
  'js/screens/play.js',
  'js/screens/celebrate.js',
  'js/screens/settings.js',
  'js/app.js',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/characters/girl-head.png',
  'assets/characters/girl-photo-frame.png',
  'assets/characters/girl-body.png',
  'assets/characters/girl-arm-l.png',
  'assets/characters/girl-arm-r.png',
  'assets/characters/girl-leg-l.png',
  'assets/characters/girl-leg-r.png',
  'assets/characters/rabbit-body.png',
  'assets/characters/rabbit-ear-l.png',
  'assets/characters/rabbit-ear-r.png',
  'assets/audio/bgm-waltz.m4a'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // HTTP 캐시를 건너뛰고 서버의 최신 파일로 채운다
      return cache.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
    }).then(function () {
      // Howler.js도 미리 받아 둔다(실패해도 설치는 계속)
      return caches.open(FONT_CACHE).then(function (c) {
        return c.match(HOWLER).then(function (hit) { return hit || c.add(new Request(HOWLER, { mode: 'cors' })); });
      }).catch(function () {});
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE && k !== FONT_CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isFont(url) {
  return url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdnjs.cloudflare.com';
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  if (isFont(url)) {
    event.respondWith(
      caches.open(FONT_CACHE).then(function (cache) {
        return cache.match(req).then(function (hit) {
          var net = fetch(req).then(function (res) {
            if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
            return res;
          }).catch(function () { return hit; });
          // 글꼴 파일은 바뀌지 않으므로 있으면 그대로, CSS는 뒤에서 갱신
          return hit || net;
        });
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  var isPage = req.mode === 'navigate';
  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: isPage }).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) cache.put(isPage ? './' : req, res.clone());
          return res;
        });
        if (hit) {
          event.waitUntil(net.catch(function () {}));
          return hit;
        }
        return net.catch(function () {
          return isPage ? cache.match('./') : Response.error();
        });
      });
    })
  );
});
