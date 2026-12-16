// =========================================================
// SERVICE WORKER ДЛЯ FRIENDLYBOARD UA (100% ОФЛАЙН-РОБОТА)
// =========================================================

const CACHE_NAME = 'friendlyboard-ua-v3';

// Список усіх локальних файлів проєкту для попереднього кешування
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './css/widgets.css',

  // Основні скрипти та інклюзивність
  './js/firebase-config.js',
  './js/drag-drop.js',
  './js/accessibility.js',
  './js/main.js',

  // Усі віджети дошки
  './js/widgets/timer.js',
  './js/widgets/breathing.js',
  './js/widgets/groups.js',
  './js/widgets/mood.js',
  './js/widgets/noise.js',
  './js/widgets/mascot.js',
  './js/widgets/media-frame.js',
  './js/widgets/workspace.js',
  './js/widgets/tracker.js',
  './js/widgets/text-box.js',
  './js/widgets/drawing.js',
  './js/widgets/audio-studio.js',
  './js/widgets/poll.js',
  './js/widgets/safety.js',
  './js/widgets/camera-poll.js',
  './js/widgets/warmup-game.js',

  // Локальні аудіофайли (озвучка укриття, дихання, фон)
  './assets/audio/evacuation1.m4a',
  './assets/audio/evacuation2.m4a',
  './assets/audio/evacuation3.m4a',
  './assets/audio/safety-alert.mp3',
  './assets/audio/breath-in.mp3',
  './assets/audio/breath-out.mp3',
  './assets/audio/forest.mp3',
  './assets/audio/happy%20kids.mp3',
  './assets/audio/piano.mp3',
  './assets/audio/rain.mp3'
];

// 1. Встановлення: завантажуємо всі файли в офлайн-кеш (безпечно, навіть якщо якогось файлу немає)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        STATIC_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[SW] Не вдалося закешувати файл:', url, err);
          })
        )
      );
    })
  );
  self.skipWaiting();
});

// 2. Активація: видаляємо старі версії кешу при оновленні сайту
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

// 3. Перехоплення запитів: спочатку шукаємо в кеші (працює без інтернету), інакше йдемо в мережу
self.addEventListener('fetch', (event) => {
  // Ігноруємо запити не-GET та запити до Firebase / API Gemini
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (
    url.hostname.includes('firebaseio.com') ||
    (url.hostname.includes('googleapis.com') && url.pathname.includes('generateContent'))
  ) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          // Зберігаємо в кеш також зовнішні шрифти та іконки (Google Fonts, Phosphor Icons) при першому завантаженні
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Якщо інтернету немає і сторінка відкривається заново — віддаємо збережений index.html
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
    })
  );
});