import { apiUrl } from './tenant';

const seen = new Set<string>();

/**
 * Tells the shop that somebody came this far on the ordering page, once per page load. It is a bare sum: nothing about
 * the guest is sent, and nothing is stored on their device.
 */
export function countVisit(step: 'menu' | 'basket' | 'checkout') {
  if (seen.has(step)) return;
  seen.add(step);
  fetch(apiUrl('visit'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ step }),
    keepalive: true, // the page is left right after "checkout"
  }).catch(() => {});
}
