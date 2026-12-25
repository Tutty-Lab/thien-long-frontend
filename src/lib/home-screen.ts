import { apiUrl } from './tenant';

const APPS = { order: '', admin: '/app/admin-180.png', kitchen: '/app/bep-180.png', superadmin: '/app/admin-180.png' };

function put(tag: 'link' | 'meta', key: 'rel' | 'name', value: string, attribute: 'href' | 'content', content: string) {
  const node = document.head.querySelector(`${tag}[${key}="${value}"]`) ?? document.createElement(tag);
  node.setAttribute(key, value);
  node.setAttribute(attribute, content);
  document.head.append(node);
}

/** The icon and the start page a phone keeps when this page is added to its home screen. */
export function homeScreen(app: keyof typeof APPS) {
  document.head.querySelector('link[rel=manifest]')?.remove();
  // An iPhone opens a saved page without the browser's cookies. The kitchen's key is part of its address,
  // and a manifest would put its own start page in the place of that address.
  if (app !== 'kitchen' || !('standalone' in navigator)) put('link', 'rel', 'manifest', 'href', apiUrl('manifest&app=' + app));
  if (APPS[app]) put('link', 'rel', 'apple-touch-icon', 'href', APPS[app]);
}
/** The name under that icon. */
export const homeScreenName = (name: string) => put('meta', 'name', 'apple-mobile-web-app-title', 'content', name);
