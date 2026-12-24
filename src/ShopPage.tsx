// The few pages a shop needs besides its ordering page: contact, table booking, imprint and privacy.
// Thiên Long has a whole website instead (RestaurantSite.tsx).
import {useEffect} from 'react';
import {useTranslation} from 'react-i18next';
import {ArrowLeft, MapPin, Phone} from 'lucide-react';
import {BookingForm} from './BookingForm';
import {ContactForm} from './ContactForm';
import {PublicBlocks, translate, usePublic} from './PublicBlocks';
import type {SitePage} from './domain/pages-contract';
import {copy, paths} from './landing-content';
import {langOf} from './lib/guest-time';
import {phoneHref, routeHref, useShop} from './lib/shop';
import {withTenant} from './lib/tenant';
import './menu-market.css';
import './shop-page.css';

type Page = 'contact' | 'reserve' | 'impressum' | 'datenschutz';

const TEXT = {
  de: {back: 'Zur Speisekarte', noBooking: 'Online-Reservierungen sind gerade nicht möglich. Ruf uns gerne an.', missing: 'Diese Seite wird gerade erstellt.'},
  vi: {back: 'Về thực đơn', noBooking: 'Hiện chưa đặt bàn trực tuyến được. Mời bạn gọi điện cho nhà hàng.', missing: 'Trang này đang được hoàn thiện.'},
  en: {back: 'Back to the menu', noBooking: 'Online reservations are not available right now. Please give us a call.', missing: 'This page is being prepared.'},
};

export function ShopPage({page}: {page: Page}) {
  const {i18n} = useTranslation();
  const lang = langOf(i18n.resolvedLanguage);
  const T = TEXT[lang];
  const c = copy[lang];
  const {shop} = useShop();
  const legal = page === 'impressum' || page === 'datenschutz';
  const cms = usePublic<SitePage>(legal ? 'page&slug=' + page : '');
  const title = legal ? {impressum: 'Impressum', datenschutz: 'Datenschutz'}[page] : page === 'reserve' ? c.reservePage.title : c.contact;
  useEffect(() => { document.title = [title, shop.name].filter(Boolean).join(' · '); }, [title, shop.name]);
  const address = <address>
    <strong>{shop.name}</strong>
    {shop.address && <a href={routeHref(shop.address)} target="_blank" rel="noopener noreferrer"><MapPin aria-hidden/>{shop.address}</a>}
    {shop.phone && <a href={phoneHref(shop.phone)}><Phone aria-hidden/>{shop.phone}</a>}
  </address>;
  return <div className="order-menu shop-page">
    <header className="om-bar"><div className="om-wrap">
      <a className="om-back" href={withTenant(paths.order)} aria-label={T.back}><ArrowLeft size={20}/></a>
      <strong className="om-bar-name">{shop.name}</strong>
    </div></header>
    <main>
      {!(cms && translate(cms.title, lang)) && <h1>{title}</h1>}
      {page === 'contact' && <>{address}<ContactForm c={c} language={lang}/></>}
      {page === 'reserve' && <>{address}{shop.reservations ? <BookingForm c={c} language={lang}/> : shop.name && <p>{T.noBooking}</p>}</>}
      {legal && (cms?.blocks.length ? <PublicBlocks page={cms} language={lang}/> : shop.name && <><p>{T.missing}</p>{address}</>)}
    </main>
  </div>;
}
