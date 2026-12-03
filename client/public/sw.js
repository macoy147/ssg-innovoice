// Service Worker for SSG InnoVoice PWA
const CACHE_NAME = 'ssg-innovoice-v2';
const urlsToCache = [
  '/',
  '/index.html',
  '/ssg-logo.png',
  '/ctu_logo.jpg'
];

// Install event - cache essential files
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('SSG InnoVoice: Cache opened');
        return cache.addAll(urlsToCache);
      })
      .catch((error) => {
        console.log('SSG InnoVoice: Cache failed', error);
      })
  );
  // Activate immediately
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('SSG InnoVoice: Deleting old cache', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  // Take control immediately
  self.clients.claim();
});

// Fetch event - network first for same-origin assets only, safe cache fallback
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);

  // Never intercept cross-origin requests (Google OAuth / GSI, Render API, Cloudinary, Fonts)
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  // Skip API requests
  if (requestUrl.pathname.startsWith('/api/')) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Only cache clean basic same-origin 200 responses
        if (response && response.status === 200 && response.type === 'basic') {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone).catch(() => {});
          });
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;

        if (event.request.mode === 'navigate') {
          const fallback = (await caches.match('/index.html')) || (await caches.match('/'));
          if (fallback) return fallback;
        }

        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      })
  );
});
