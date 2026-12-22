import {Toaster} from '@/components/ui/sonner';
// Used only by scripts/prerender.mjs: renders the public pages to German HTML at build time.
import {renderToString} from 'react-dom/server';
import './i18n';
import {CookieConsent} from './CookieConsent';
import {RestaurantSite} from './RestaurantSite';

export {pageInfo, routes, siteUrl} from './site-routes';

// Same tree as in main.tsx, otherwise the browser cannot take the HTML over.
export const render = (path: string,snapshot?:import("./RestaurantSite").Snapshot) => renderToString(<><RestaurantSite snapshot={snapshot} path={path.replace(/\/+$/, '') || '/'}/><CookieConsent/><Toaster/></>);
