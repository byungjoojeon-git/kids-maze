/* M.media — 사진·녹음 같은 파일(Blob)을 이 기기에만 저장한다. 저장소(GitHub)에는 절대 올라가지 않는다.
 *
 * 1순위 IndexedDB. 막혀 있으면(사생활 보호 모드 등) 사진처럼 작은 파일은 localStorage에 dataURL로,
 * 그것도 안 되면 메모리에만(앱을 닫으면 사라짐) 둔다. 어느 경우에도 앱은 계속 동작한다.
 *
 * 키: 'photo'(아이 얼굴), 'mom'·'dad'(엄마·아빠 얼굴 사진), 'rec.guide', 'rec.praise.0'… (7-2단계 녹음)
 * 사용: M.media.ready.then(…) 뒤에 M.media.url(key)로 <img>/<audio> 주소를 바로 얻는다. */
(function () {
  'use strict';
  var M = (window.Maze = window.Maze || {});
  var DB = 'kidsMaze', STORE = 'media', LS = 'kidsMaze.media.';
  var LS_MAX = 400 * 1024; // localStorage 대체 저장은 작은 파일만
  var db = null, mode = 'memory';
  var blobs = {}, urls = {}, listeners = [];

  function setLocal(key, blob) {
    if (blob) {
      blobs[key] = blob;
      if (urls[key]) URL.revokeObjectURL(urls[key]);
      urls[key] = URL.createObjectURL(blob);
    } else {
      delete blobs[key];
      if (urls[key]) URL.revokeObjectURL(urls[key]);
      delete urls[key];
    }
  }
  function emit(key) { listeners.forEach(function (fn) { try { fn(key); } catch (_) {} }); }

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('no indexedDB'));
      var req;
      try { req = indexedDB.open(DB, 1); } catch (e) { return reject(e); }
      req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error('blocked')); };
    });
  }
  function tx(kind) { return db.transaction(STORE, kind).objectStore(STORE); }
  function reqP(r) {
    return new Promise(function (resolve, reject) {
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
  }

  function dataUrlToBlob(s) {
    var m = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(s);
    if (!m) return null;
    var bin = atob(m[3]), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: m[1] || 'application/octet-stream' });
  }
  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }

  function loadLocalStorage() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(LS) === 0) {
          var b = dataUrlToBlob(localStorage.getItem(k));
          if (b) setLocal(k.slice(LS.length), b);
        }
      }
    } catch (_) {}
  }

  var ready = openDb().then(function (d) {
    db = d;
    mode = 'indexedDB';
    return new Promise(function (resolve) {
      var keysReq = tx('readonly').getAllKeys ? tx('readonly').getAllKeys() : null;
      var valsReq = tx('readonly').getAll ? tx('readonly').getAll() : null;
      if (keysReq && valsReq) {
        Promise.all([reqP(keysReq), reqP(valsReq)]).then(function (r) {
          r[0].forEach(function (k, i) { if (r[1][i]) setLocal(k, r[1][i]); });
          resolve();
        }, function () { resolve(); });
      } else {
        var cur = tx('readonly').openCursor();
        cur.onsuccess = function () {
          var c = cur.result;
          if (!c) return resolve();
          if (c.value) setLocal(c.key, c.value);
          c.continue();
        };
        cur.onerror = function () { resolve(); };
      }
    });
  }).catch(function () {
    db = null;
    mode = 'localStorage';
    loadLocalStorage();
  });

  /** 저장. blob이 null이면 지운다. */
  function set(key, blob) {
    setLocal(key, blob);
    emit(key);
    if (db) {
      var s = tx('readwrite');
      return reqP(blob ? s.put(blob, key) : s.delete(key)).then(function () { return true; }, function () {
        return fallbackSave(key, blob);
      });
    }
    return fallbackSave(key, blob);
  }
  function fallbackSave(key, blob) {
    try {
      if (!blob) { localStorage.removeItem(LS + key); return Promise.resolve(true); }
      if (blob.size > LS_MAX) { mode = 'memory'; return Promise.resolve(false); }
      return blobToDataUrl(blob).then(function (s) {
        try { localStorage.setItem(LS + key, s); return true; } catch (_) { mode = 'memory'; return false; }
      });
    } catch (_) {
      mode = 'memory';
      return Promise.resolve(false);
    }
  }

  M.media = {
    ready: ready,
    /** 저장된 파일의 주소(없으면 null) */
    url: function (key) { return urls[key] || null; },
    blob: function (key) { return blobs[key] || null; },
    has: function (key) { return !!blobs[key]; },
    keys: function (prefix) { return Object.keys(blobs).filter(function (k) { return !prefix || k.indexOf(prefix) === 0; }); },
    set: set,
    del: function (key) { return set(key, null); },
    /** 모두 지우기 */
    clear: function () {
      return Promise.all(Object.keys(blobs).map(function (k) { return set(k, null); }));
    },
    on: function (fn) { listeners.push(fn); },
    /** 'indexedDB' | 'localStorage' | 'memory' */
    get mode() { return mode; }
  };
})();
