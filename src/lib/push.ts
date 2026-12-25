import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { formError } from './feedback';
import { tenant } from './tenant';

// Notices about new orders on this device, also while the page is closed (Web Push; public/sw.js shows them).
// Every shop has a registration of its own, so one browser can listen for several shops on a shared host.
type Channel = { action: string; script: string; scope: string };
const SHOP: Channel = { action: 'admin-push', script: '/sw.js' + (tenant ? '?tenant=' + tenant : ''), scope: '/admin/' + (tenant ? tenant + '/' : '') };
/** The platform's operator hears about shops that leave their guests waiting. */
export const OPERATOR: Channel = { action: 'super-push', script: '/sw.js?superadmin', scope: '/superadmin/' };

/** `install`: an iPhone hands out notices only to pages opened from its home screen. */
export type PushState = 'checking' | 'unsupported' | 'install' | 'off' | 'on' | 'blocked';

const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const inIPhoneBrowser = 'standalone' in navigator && !navigator.standalone;
const refusal = () => (Notification.permission === 'denied' ? 'blocked' : 'off');

async function registered({ scope }: Channel) {
  const found = await navigator.serviceWorker.getRegistration(scope);
  return found?.scope === new URL(scope, location.href).href ? found : undefined;
}
async function register({ script, scope }: Channel) {
  const registration = await navigator.serviceWorker.register(script, { scope });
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

const enrol = ({ action }: Channel, subscription: PushSubscription, hello = false) =>
  api(action, 'POST', {
    endpoint: subscription.endpoint, p256dh: text(subscription.getKey('p256dh')), auth: text(subscription.getKey('auth')), ...(hello && { hello }),
  });

/** Takes this device off the list. It stays quiet even if the server cannot be told. */
export async function forgetDevice(channel = SHOP) {
  if (!supported) return;
  const subscription = await (await registered(channel))?.pushManager.getSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  await api(channel.action, 'DELETE', { endpoint: subscription.endpoint }).catch(() => {});
}

/** Nobody waits any more: the notices about it go away too. */
export async function clearNotices() {
  const notices = supported ? await (await registered(SHOP))?.getNotifications({ tag: 'orders' }) : undefined;
  notices?.forEach((notice) => notice.close());
}

export type Push = { state: PushState; busy: boolean; toggle: () => Promise<void> };
export function usePush(signedIn: boolean, channel = SHOP): Push {
  const [state, setState] = useState<PushState>('checking');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!signedIn) return;
    if (inIPhoneBrowser || !supported) return setState(inIPhoneBrowser ? 'install' : 'unsupported');
    let live = true;
    void (async () => {
      const subscription = await (await registered(channel))?.pushManager.getSubscription();
      if (live) setState(subscription ? 'on' : refusal());
      // Every visit renews the entry: the browser may have a new address, or a new password has cleared the list.
      if (subscription) await enrol(channel, subscription);
    })().catch(() => { if (live) setState((now) => (now === 'checking' ? refusal() : now)); });
    return () => { live = false; };
  }, [signedIn, channel]);

  const toggle = useCallback(async () => {
    setBusy(true);
    try {
      if (state === 'on') {
        await forgetDevice(channel);
        return setState('off');
      }
      // First of all, because an iPhone asks only in direct answer to a tap.
      if (await Notification.requestPermission() !== 'granted') return setState(refusal());
      const { key } = await api<{ key: string }>(channel.action);
      const { pushManager } = await register(channel);
      let subscription = await pushManager.getSubscription();
      if (subscription && text(subscription.options.applicationServerKey) !== key) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
      await enrol(channel, subscription, true);
      setState('on');
    } catch {
      formError('Máy này chưa bật được báo đơn. Kiểm tra mạng rồi thử lại.');
    } finally {
      setBusy(false);
    }
  }, [state, channel]);
  return { state, busy, toggle };
}
