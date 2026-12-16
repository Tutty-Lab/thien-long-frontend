// Used only by scripts/prerender.mjs: renders the public pages to German HTML at build time.
import {renderToString} from 'react-dom/server';
import './i18n';
import {CookieConsent} from './CookieConsent';
import {paths} from './landing-content';
import {RestaurantSite} from './RestaurantSite';

export {paths};
export {meta, siteUrl, structuredData} from './site-routes';

// Same tree as in main.tsx, otherwise the browser cannot take the HTML over.
export const render = (path: string) => renderToString(<><RestaurantSite path={path.replace(/\/+$/, '') || '/'}/><CookieConsent/></>);
