import {handleInvalid} from '@/lib/feedback';
import {Toaster} from '@/components/ui/sonner';
import {Mishap} from '@/components/Mishap';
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
import {homeScreen} from './lib/home-screen';
import {isFlagship} from './lib/tenant';
const AdminPortal=lazy(()=>import('./AdminPortal').then(module=>({default:module.AdminPortal})));
const Superadmin=lazy(()=>import('./Superadmin').then(module=>({default:module.Superadmin})));
const Kitchen=lazy(()=>import('./Kitchen').then(module=>({default:module.Kitchen})));
const Storefront=lazy(()=>import('./Storefront').then(module=>({default:module.Storefront})));
const Konto=lazy(()=>import('./Konto').then(module=>({default:module.Konto})));
const ShopPage=lazy(()=>import('./ShopPage').then(module=>({default:module.ShopPage})));
const root=document.getElementById('root')!;
const snapshot=JSON.parse(document.getElementById('site-snapshot')?.textContent||'{}');
const path=location.pathname.replace(/\/+$/,'')||'/';
// Google's tags belong to Thiên Long; the other shops store only what ordering needs, so there is nothing to ask.
const consent=isFlagship&&<CookieConsent/>;
const smallPages={'/kontakt':'contact','/tisch-reservieren':'reserve','/impressum':'impressum','/datenschutz':'datenschutz'} as const;
async function mount() {
  if(path==='/superadmin'){
    root.replaceChildren();
    createRoot(root).render(<Mishap><Suspense fallback={<p role="status">Đang tải superadmin…</p>}><Superadmin/><Toaster/></Suspense></Mishap>);
    return;
  }
  if(path.startsWith('/admin')){
    homeScreen('admin');
    root.replaceChildren();
    createRoot(root).render(<Mishap><Suspense fallback={<p role="status">Đang tải quản trị…</p>}><AdminPortal/><Toaster/></Suspense></Mishap>);
    return;
  }
  if(path==='/bep'){
    homeScreen('kitchen');
    root.replaceChildren();
    createRoot(root).render(<Mishap><Suspense fallback={<p role="status">Đang mở màn hình bếp…</p>}><Kitchen/><Toaster/></Suspense></Mishap>);
    return;
  }
  if(!isFlagship)homeScreen('order'); // index.html carries Thiên Long's own
  if(path==='/konto'){
    root.replaceChildren();
    createRoot(root).render(<><Suspense fallback={null}><Konto/></Suspense>{consent}<Toaster/></>);
    return;
  }
  // Every shop but Thiên Long opens on its ordering page and has a few small pages beside it.
  const small=!isFlagship&&path in smallPages&&smallPages[path as keyof typeof smallPages];
  if(small){
    root.replaceChildren();
    createRoot(root).render(<><Suspense fallback={null}><ShopPage page={small}/></Suspense><Toaster/></>);
    return;
  }
  if(!isFlagship||['/checkout','/menu','/online-bestellen'].includes(path)){
    root.replaceChildren();
    createRoot(root).render(<><Suspense fallback={null}><Storefront/></Suspense>{consent}<Toaster/></>);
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
