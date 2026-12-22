import {handleInvalid} from '@/lib/feedback';
import {Toaster} from '@/components/ui/sonner';
import {lazy, Suspense} from 'react';
import './admin-theme.css';
import { createRoot, hydrateRoot } from 'react-dom/client';
import i18n from './i18n';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './styles.css';
import {RestaurantSite} from './RestaurantSite';
import {CookieConsent} from './CookieConsent';
import {trackLinks} from './consent';
import {pageAt} from './site-routes';
const AdminPortal=lazy(()=>import('./AdminPortal').then(module=>({default:module.AdminPortal})));
const Storefront=lazy(()=>import('./Storefront').then(module=>({default:module.Storefront})));
const root=document.getElementById('root')!;
const snapshot=JSON.parse(document.getElementById('site-snapshot')?.textContent||'{}');
const path=location.pathname.replace(/\/+$/,'')||'/';
const isApp=/^\/admin/.test(path)||['/checkout','/menu','/online-bestellen'].includes(path);
// `data-page` marks a page that the build has already rendered in German (scripts/prerender.mjs).
if(!isApp&&root.dataset.page===(snapshot.post?'post':pageAt(path))&&i18n.resolvedLanguage==='de')hydrateRoot(root,<><RestaurantSite path={path} snapshot={snapshot}/><CookieConsent/><Toaster/></>);
else{root.replaceChildren();createRoot(root).render(path.startsWith('/admin')?<Suspense fallback={<p role="status">Đang tải quản trị…</p>}><AdminPortal/><Toaster/></Suspense>:<>{isApp?<Suspense fallback={null}><Storefront/></Suspense>:<RestaurantSite path={path} snapshot={snapshot}/>}<CookieConsent/><Toaster/></>)}
document.addEventListener('invalid',handleInvalid,true);
trackLinks();
