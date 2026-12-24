import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { formError } from './feedback';
import { tenant } from './tenant';

// Notices about new orders on this device, also while the page is closed (Web Push; public/sw.js shows them).
// Every shop has a registration of its own, so one browser can listen for several shops on a shared host.
const SCRIPT = '/sw.js' + (tenant ? '?tenant=' + tenant : '');
const SCOPE = '/admin/' + (tenant ? tenant + '/' : '');

/** `install`: an iPhone hands out notices only to pages opened from its home screen. */
export type PushState = 'checking' | 'unsupported' | 'install' | 'off' | 'on' | 'blocked';

const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const inIPhoneBrowser = 'standalone' in navigator && !navigator.standalone;
const refusal = () => (Notification.permission === 'denied' ? 'blocked' : 'off');

async function registered() {
  const found = await navigator.serviceWorker.getRegistration(SCOPE);
  return found?.scope === new URL(SCOPE, location.href).href ? found : undefined;
}
async function register() {
  const registration = await navigator.serviceWorker.register(SCRIPT, { scope: SCOPE });
  const worker = registration.active ?? registration.waiting ?? registration.installing;
  if (worker && worker.state !== 'activated')
    await new Promise<void>((resolve, reject) => {
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated') resolve();
        if (worker.state === 'redundant') reject(Error('Service worker failed'));
      });
    });
  return registration;
}

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const text = (key: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(key ?? new ArrayBuffer(0)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const enrol = (subscription: PushSubscription, hello = false) =>
  api('admin-push', 'POST', {
    endpoint: subscription.endpoint, p256dh: text(subscription.getKey('p256dh')), auth: text(subscription.getKey('auth')), ...(hello && { hello }),
  });

/** Takes this device off the list. It stays quiet even if the server cannot be told. */
export async function forgetDevice() {
  if (!supported) return;
  const subscription = await (await registered())?.pushManager.getSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  await api('admin-push', 'DELETE', { endpoint: subscription.endpoint }).catch(() => {});
}

/** Nobody waits any more: the notices about it go away too. */
export async function clearNotices() {
  const notices = supported ? await (await registered())?.getNotifications({ tag: 'orders' }) : undefined;
  notices?.forEach((notice) => notice.close());
}

export type Push = { state: PushState; busy: boolean; toggle: () => Promise<void> };
export function usePush(signedIn: boolean): Push {
  const [state, setState] = useState<PushState>('checking');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!signedIn) return;
    if (inIPhoneBrowser || !supported) return setState(inIPhoneBrowser ? 'install' : 'unsupported');
    let live = true;
    void (async () => {
      const subscription = await (await registered())?.pushManager.getSubscription();
      if (live) setState(subscription ? 'on' : refusal());
      // Every visit renews the entry: the browser may have a new address, or a new password has cleared the list.
      if (subscription) await enrol(subscription);
    })().catch(() => { if (live) setState((now) => (now === 'checking' ? refusal() : now)); });
    return () => { live = false; };
  }, [signedIn]);

  const toggle = useCallback(async () => {
    setBusy(true);
    try {
      if (state === 'on') {
        await forgetDevice();
        return setState('off');
      }
      // First of all, because an iPhone asks only in direct answer to a tap.
      if (await Notification.requestPermission() !== 'granted') return setState(refusal());
      const { key } = await api<{ key: string }>('admin-push');
      const { pushManager } = await register();
      let subscription = await pushManager.getSubscription();
      if (subscription && text(subscription.options.applicationServerKey) !== key) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
      await enrol(subscription, true);
      setState('on');
    } catch {
      formError('Máy này chưa bật được báo đơn. Kiểm tra mạng rồi thử lại.');
    } finally {
      setBusy(false);
    }
  }, [state]);
  return { state, busy, toggle };
}
