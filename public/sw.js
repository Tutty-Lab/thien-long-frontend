// Tells the owner about a new order, and the operator about a shop that does not answer, while their page is closed
// (see src/lib/push.ts). It caches nothing and answers no requests: every page keeps loading from the network.
const params = new URL(self.location.href).searchParams;
const tenant = params.get('tenant');
const path = params.has('superadmin') ? '/superadmin' : '/admin';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', (event) => {
  let news = {};
  try {
    news = event.data.json();
  } catch {
    // A push that says nothing must still show something, or the browser takes the permission back.
  }
  const { title = 'Có đơn mới', body = 'Chạm để xem đơn.', page = 'orders' } = news;
  event.waitUntil(self.registration.showNotification(title, {
    // A newer notice replaces the one before it, but each shop keeps its own on the operator's phone.
    body, data: page, tag: page === 'superadmin' ? title : page, renotify: true, lang: 'vi',
    icon: '/app/admin-192.png', badge: '/app/badge.png', vibrate: [300, 120, 300, 120, 300],
  }));
});

self.addEventListener('notificationclick', (event) => {
  const page = event.notification.data;
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find((client) => {
      const url = new URL(client.url);
      return url.pathname.replace(/\/$/, '') === path && url.searchParams.get('tenant') === tenant;
    });
    if (!open) return self.clients.openWindow(path + (tenant ? '?tenant=' + encodeURIComponent(tenant) : '') + '#' + page);
    open.postMessage({ page });
    return open.focus();
  })());
});
