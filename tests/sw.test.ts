import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

/** Runs the service worker with a stand-in for the browser and hands out what it did. */
function worker(address: string, windows: string[] = []) {
  const shown: { title: string; body: string; tag: string; data: string }[] = [];
  const opened: string[] = [];
  const told: { url: string; message: unknown }[] = [];
  const focused: string[] = [];
  const on: Record<string, (event: unknown) => void> = {};
  const self = {
    location: { href: address },
    skipWaiting: async () => {},
    addEventListener: (name: string, handler: (event: unknown) => void) => { on[name] = handler; },
    registration: { showNotification: async (title: string, options: object) => { shown.push({ title, ...options } as (typeof shown)[number]); } },
    clients: {
      matchAll: async () => windows.map((url) => ({
        url,
        postMessage: (message: unknown) => told.push({ url, message }),
        focus: async () => { focused.push(url); },
      })),
      openWindow: async (url: string) => { opened.push(url); },
    },
  };
  vm.runInNewContext(source, { self, URL, encodeURIComponent });
  const fire = async (name: string, event: object) => {
    let done: Promise<unknown> = Promise.resolve();
    on[name]({ ...event, waitUntil: (work: Promise<unknown>) => { done = work; } });
    await done;
  };
  return {
    shown, opened, told, focused,
    push: (news?: unknown) => fire('push', { data: news === undefined ? null : { json: () => news } }),
    tap: (page: string) => fire('notificationclick', { notification: { data: page, close: () => {} } }),
  };
}

test('a push shows what the server wrote, and never stays silent', async () => {
  const sw = worker('https://shop.example/sw.js');
  await sw.push({ title: 'Đơn mới #7 · 23,50 €', body: 'Lấy ngay · Chạm để nhận đơn.', page: 'orders' });
  assert.deepEqual([sw.shown[0].title, sw.shown[0].body, sw.shown[0].tag, sw.shown[0].data], ['Đơn mới #7 · 23,50 €', 'Lấy ngay · Chạm để nhận đơn.', 'orders', 'orders']);
  await sw.push();
  assert.equal(sw.shown[1].title, 'Có đơn mới');
  assert.equal(sw.shown[1].tag, 'orders');
});

test('a tap opens the admin page of the right shop', async () => {
  const own = worker('https://shop.example/sw.js');
  await own.tap('orders');
  assert.deepEqual(own.opened, ['/admin#orders']);

  const shared = worker('https://host.example/sw.js?tenant=pho-viet', [
    'https://host.example/admin#orders', // another shop's admin page
    'https://host.example/?tenant=pho-viet', // the guests' page of this shop
    'https://host.example/admin/preview?tenant=pho-viet',
  ]);
  await shared.tap('reservations');
  assert.deepEqual(shared.opened, ['/admin?tenant=pho-viet#reservations']);
  assert.deepEqual(shared.told, []);
});

test('a tap goes to the admin page that is open already', async () => {
  const url = 'https://host.example/admin?tenant=pho-viet#menu';
  const sw = worker('https://host.example/sw.js?tenant=pho-viet', ['https://host.example/admin#orders', url]);
  await sw.tap('orders');
  assert.deepEqual(sw.opened, []);
  assert.equal(sw.told.length, 1);
  assert.equal(sw.told[0].url, url);
  assert.equal((sw.told[0].message as { page: string }).page, 'orders');
  assert.deepEqual(sw.focused, [url]);
});
