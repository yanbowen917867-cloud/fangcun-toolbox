// 方寸工具箱 Service Worker：缓存应用外壳，支持离线打开（仅 http/https 下生效）。
'use strict';

const CACHE_NAME = 'fangcun-toolbox-v2';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './vendor/qrcode.js',
  './js/core/text.js',
  './js/core/codec.js',
  './js/core/texttools.js',
  './js/core/devtools.js',
  './js/core/hash.js',
  './js/core/calctools.js',
  './js/core/qr.js',
  './js/core/regex.js',
  './js/core/radix.js',
  './js/core/color.js',
  './js/core/jwt.js',
  './js/core/csv.js',
  './js/core/units.js',
  './js/tools.js',
  './js/app.js',
  './manifest.webmanifest',
  './assets/favicon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('fangcun-toolbox-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 缓存优先；未命中时走网络并顺手缓存。
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => {
        if (request.mode === 'navigate') return caches.match('./index.html');
        return Promise.reject(new Error('offline'));
      });
    })
  );
});
