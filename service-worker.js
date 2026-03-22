// Service Worker for PWA - 离线支持

const CACHE_NAME = 'rebecca-assistant-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/calendar.html',
  '/settings.html',
  '/ai-reports.html',
  '/reminders.html',
  '/cloud-sync.html',
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net/npm/font-awesome@4.7.0/css/font-awesome.min.css',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap'
];

// 安装Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(urlsToCache.map(url => new Request(url, { cache: 'no-cache' })));
    })
  );
  console.log('Service Worker 已安装');
});

// 激活Service Worker
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  console.log('Service Worker 已激活');
});

// 拦截网络请求
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      if (response) {
        return response;
      }

      // 如果缓存中没有，尝试网络请求
      return fetch(event.request).then((response) => {
        // 检查是否是成功的响应
        if (response && response.status === 200) {
          // 克隆响应并缓存
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      }).catch(() => {
        // 网络失败，返回缓存的响应（如果有）
        return caches.match(event.request);
      });
    })
  );
});

// 后台同步
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-tasks') {
    event.waitUntil(syncTasks());
  }
});

// 同步任务到云端
async function syncTasks() {
  try {
    // 这里可以实现后台同步逻辑
    console.log('后台同步任务...');
    // 从IndexedDB获取待同步数据
    // 发送到云端
    // 更新缓存
  } catch (error) {
    console.error('后台同步失败:', error);
  }
}

// 推送通知
self.addEventListener('push', (event) => {
  const options = {
    body: event.data?.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: event.data?.tag || 'default',
    requireInteraction: event.data?.requireInteraction || false,
    data: event.data?.data || null
  };

  event.waitUntil(
    self.registration.showNotification(event.data?.title || 'Rebecca\'s Assistant', options)
  );
});

// 消息处理
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    event.waitUntil(
      (async () => {
        // 处理跳过等待的逻辑
        console.log('跳过等待，立即激活');
      })()
    );
  }
});
