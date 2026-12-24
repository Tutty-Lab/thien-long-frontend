// Customer account page (/konto/): lists the orders placed from this browser, with live status.
import {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {ArrowLeft} from 'lucide-react';
import {paths} from './landing-content';
import {orderStatus, useOrders} from './OrderStatus';
import {money} from './lib/dish';
import {langOf, moment, type Lang} from './lib/guest-time';
import {translateMenuText} from './lib/menu-translations';
import {readMyOrders} from './lib/my-orders';
import {phoneHref, useShop} from './lib/shop';
import {withTenant} from './lib/tenant';
import './menu-market.css';

const COPY: Record<Lang, {title: string; subtitle: string; empty: string; back: string}> = {
  de: {title: 'Bestellungen', subtitle: 'Deine Bestellungen auf diesem Gerät', empty: 'Noch keine Bestellungen auf diesem Gerät.', back: 'Zurück'},
  vi: {title: 'Đơn đã đặt', subtitle: 'Các đơn bạn đặt trên thiết bị này', empty: 'Chưa có đơn nào trên thiết bị này.', back: 'Quay lại'},
  en: {title: 'Your orders', subtitle: 'Orders placed on this device', empty: 'No orders on this device yet.', back: 'Back'},
};

export function Konto() {
  const {i18n} = useTranslation();
  const language = i18n.resolvedLanguage ?? 'de';
  const lang = langOf(language);
  const L = COPY[lang];
  const [stored] = useState(readMyOrders);
  const live = useOrders(stored.map(order => order.id));
  const {shop} = useShop();
  useEffect(() => { document.title = shop.name ? `${L.title} · ${shop.name}` : L.title; }, [L, shop.name]);

  return <div className="order-menu konto">
    <header className="om-bar"><div className="om-wrap">
      <a className="om-back" href={withTenant(paths.order)} aria-label={L.back}><ArrowLeft size={20}/></a>
      <div className="konto-head"><strong>{L.title}</strong><span>{L.subtitle}</span></div>
      <span className="om-back-spacer" aria-hidden/>
    </div></header>
    <main className="om-wrap konto-main">
      {!stored.length ? <p className="konto-empty">{L.empty}</p> :
        <ul className="konto-list">
          {stored.map(order => {
            const now = live[order.id];
            const said = now && orderStatus(now, lang);
            const number = now?.number ?? order.number;
            const items = (order.items.length ? order.items : now?.items) ?? [];
            return <li key={order.id} className="konto-card">
              <div className="konto-row">
                {said ? <span className={'konto-status st-' + now.status.toLowerCase()}>{said.title}</span> : <span/>}
                <time className="konto-date">{moment(now?.createdAt ?? new Date(order.at), lang)}</time>
              </div>
              {said && now.status !== 'DONE' && <p className="konto-said">
                {said.text}{now.status === 'CANCELLED' && shop.phone && <> <a href={phoneHref(shop.phone)}>{shop.phone}</a></>}
              </p>}
              <div className="konto-items">{items.map((item, index) => <span key={index}>
                {item.quantity}× {translateMenuText(item.name, language)}{!!item.options?.length && ` (${item.options.map(name => translateMenuText(name, language)).join(', ')})`}
              </span>)}</div>
              <div className="konto-row konto-foot">
                <span className="konto-id">#{number ?? order.id.slice(0, 8)}</span>
                <strong>{money(now ? now.totalCents / 100 : order.total)}</strong>
              </div>
            </li>;
          })}
        </ul>}
    </main>
  </div>;
}
