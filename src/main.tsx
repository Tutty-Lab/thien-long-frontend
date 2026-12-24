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
import '@fontsource-variable/inter';
import './styles.css';
import './restaurant-home.css';
import {CookieConsent} from './CookieConsent';
import {trackLinks} from './consent';
const AdminPortal=lazy(()=>import('./AdminPortal').then(module=>({default:module.AdminPortal})));
const Storefront=lazy(()=>import('./Storefront').then(module=>({default:module.Storefront})));
const Konto=lazy(()=>import('./Konto').then(module=>({default:module.Konto})));
const root=document.getElementById('root')!;
const snapshot=JSON.parse(document.getElementById('site-snapshot')?.textContent||'{}');
const path=location.pathname.replace(/\/+$/,'')||'/';
async function mount() {
  if(path.startsWith('/admin')){
    root.replaceChildren();
    createRoot(root).render(<Suspense fallback={<p role="status">Đang tải quản trị…</p>}><AdminPortal/><Toaster/></Suspense>);
    return;
  }
  if(['/checkout','/menu','/online-bestellen'].includes(path)){
    root.replaceChildren();
    createRoot(root).render(<><Suspense fallback={null}><Storefront/></Suspense><CookieConsent/><Toaster/></>);
    return;
  }
  if(path==='/konto'){
    root.replaceChildren();
    createRoot(root).render(<><Suspense fallback={null}><Konto/></Suspense><CookieConsent/><Toaster/></>);
    return;
  }
  // Keep the prerendered markup visible while loading the public menu, posts and page templates.
  const [{RestaurantSite},{pageAt}]=await Promise.all([import('./RestaurantSite'),import('./site-routes')]);
  const site=<><RestaurantSite path={path} snapshot={snapshot}/><CookieConsent/><Toaster/></>;
  if(root.dataset.page===(snapshot.post?'post':pageAt(path))&&i18n.resolvedLanguage==='de'){
    hydrateRoot(root,site);
  }else{
    root.replaceChildren();
    createRoot(root).render(site);
  }
}
void mount();
document.addEventListener('invalid',handleInvalid,true);
trackLinks();
