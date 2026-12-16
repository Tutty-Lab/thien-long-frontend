// Cookie choice and Google tags. Nothing is loaded from Google before the visitor agrees.
// Set VITE_GOOGLE_ADS_ID (AW-…) and/or VITE_GOOGLE_ANALYTICS_ID (G-…) before `npm run build` to switch the tags on.
export type Consent = {statistics: boolean; marketing: boolean};

const storageKey = 'tl-consent';
const askAgainAfter = 365 * 24 * 60 * 60 * 1000;
const adsId = import.meta.env.VITE_GOOGLE_ADS_ID;
const analyticsId = import.meta.env.VITE_GOOGLE_ANALYTICS_ID;
const openEvent = 'tl-open-consent';
/** VITE_GOOGLE_ADS_CONVERSIONS="call=AbC,reserve=DeF,order=GhI,route=JkL": the labels from Google Ads. */
const adsLabels: Record<string, string> = Object.fromEntries((import.meta.env.VITE_GOOGLE_ADS_CONVERSIONS ?? '').split(',').filter(Boolean).map((entry: string) => entry.split('=').map(part => part.trim())));

declare global { interface Window { dataLayer?: unknown[] } }

export function readConsent(): Consent | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (!saved || Date.now() - saved.at > askAgainAfter) return null;
    return {statistics: saved.statistics === true, marketing: saved.marketing === true};
  } catch { return null; }
}

export function saveConsent(consent: Consent) {
  try { localStorage.setItem(storageKey, JSON.stringify({...consent, at: Date.now()})); } catch { /* private mode: ask again next time */ }
  applyConsent(consent);
}

export const openConsent = () => { dispatchEvent(new Event(openEvent)); };
export const onOpenConsent = (open: () => void) => {
  addEventListener(openEvent, open);
  return () => removeEventListener(openEvent, open);
};

// Google reads the `arguments` object itself, an array is ignored.
function gtag(..._args: unknown[]) { (window.dataLayer ??= []).push(arguments); }

let started = false;
let current: Consent = {statistics: false, marketing: false};

/** Google Consent Mode v2: everything denied by default, then the visitor's choice. */
export function applyConsent({statistics, marketing}: Consent) {
  const state = (granted: boolean) => granted ? 'granted' : 'denied';
  const choice = {analytics_storage: state(statistics), ad_storage: state(marketing), ad_user_data: state(marketing), ad_personalization: state(marketing)};
  current = {statistics, marketing};
  const ids = [statistics && analyticsId, marketing && adsId].filter((id): id is string => Boolean(id));

  if (!statistics) removeCookies('_ga');
  if (!marketing) removeCookies('_gcl');
  if (!started && !ids.length) return;
  if (!started) {
    started = true;
    gtag('consent', 'default', {analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'});
    gtag('js', new Date());
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids[0])}`;
    document.head.append(script);
  }
  gtag('consent', 'update', choice);
  ids.forEach(id => gtag('config', id));
}

const goals = {call: 'click_to_call', route: 'get_directions', reserve: 'generate_lead', order: 'purchase'};

/** Reports something an ad should lead to. Does nothing without the visitor's consent; sends no names, numbers or dishes. */
export function track(goal: keyof typeof goals, order: {value?: number; currency?: string; transaction_id?: string} = {}) {
  if (analyticsId && current.statistics) gtag('event', goals[goal], {...order, send_to: analyticsId});
  if (adsId && current.marketing && adsLabels[goal]) gtag('event', 'conversion', {...order, send_to: `${adsId}/${adsLabels[goal]}`});
}

/** Phone and Google Maps links on every page. */
export function trackLinks() {
  addEventListener('click', event => {
    const href = event.target instanceof Element ? event.target.closest('a')?.getAttribute('href') ?? '' : '';
    if (href.startsWith('tel:')) track('call');
    else if (href.startsWith('https://www.google.com/maps/')) track('route');
  }, {capture: true});
}

function removeCookies(prefix: string) {
  const domain = location.hostname.replace(/^www\./, '');
  document.cookie.split('; ').map(entry => entry.split('=')[0]).filter(name => name.startsWith(prefix)).forEach(name => {
    for (const scope of ['', `; domain=${domain}`, `; domain=.${domain}`]) document.cookie = `${name}=; path=/; max-age=0${scope}`;
  });
}
