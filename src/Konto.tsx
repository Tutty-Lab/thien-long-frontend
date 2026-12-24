// Customer account page (/konto/): lists the orders placed from this browser, with live status.
import {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {ArrowLeft} from 'lucide-react';
import {paths} from './landing-content';
import {readMyOrders, type MyOrder} from './lib/my-orders';
import './menu-market.css';

type Lang = 'de' | 'vi' | 'en';
type LiveOrder = {status: string; totalCents: number; createdAt: string; tableNumber?: string | null; items?: {name: string; quantity: number}[]};

const STATUS: Record<string, Record<Lang, string>> = {
  NEW: {de: 'Eingegangen', vi: 'Đã nhận', en: 'Received'},
  PREPARING: {de: 'In Zubereitung', vi: 'Đang chuẩn bị', en: 'Preparing'},
  READY: {de: 'Abholbereit', vi: 'Sẵn sàng', en: 'Ready'},
  DONE: {de: 'Abgeschlossen', vi: 'Hoàn tất', en: 'Completed'},
  CANCELLED: {de: 'Storniert', vi: 'Đã huỷ', en: 'Cancelled'},
};
const COPY: Record<Lang, {title: string; subtitle: string; empty: string; back: string}> = {
  de: {title: 'Bestellungen', subtitle: 'Deine Bestellungen auf diesem Gerät', empty: 'Noch keine Bestellungen auf diesem Gerät.', back: 'Zurück'},
  vi: {title: 'Đơn đã đặt', subtitle: 'Các đơn bạn đặt trên thiết bị này', empty: 'Chưa có đơn nào trên thiết bị này.', back: 'Quay lại'},
  en: {title: 'Your orders', subtitle: 'Orders placed on this device', empty: 'No orders on this device yet.', back: 'Back'},
};
const LOCALE: Record<Lang, string> = {de: 'de-DE', vi: 'vi-VN', en: 'en-GB'};
const money = (n: number) => n.toLocaleString('de-DE', {style: 'currency', currency: 'EUR'});

export function Konto() {
  const {i18n} = useTranslation();
  const lang = ((i18n.resolvedLanguage ?? 'vi') as string).slice(0, 2) as Lang;
  const L = COPY[lang] ?? COPY.vi;
  const [stored] = useState<MyOrder[]>(() => readMyOrders());
  const [live, setLive] = useState<Record<string, LiveOrder | null>>({});

  useEffect(() => {
    if (!stored.length) return;
    let cancelled = false;
    Promise.all(stored.map(o =>
      fetch('/api/index?action=order&id=' + encodeURIComponent(o.id)).then(r => (r.ok ? r.json() : null)).catch(() => null),
    )).then(results => {
      if (cancelled) return;
      const map: Record<string, LiveOrder | null> = {};
      stored.forEach((o, i) => {map[o.id] = results[i];});
      setLive(map);
    });
    return () => {cancelled = true;};
  }, [stored]);

  return <div className="order-menu konto">
    <header className="om-bar"><div className="om-wrap">
      <a className="om-back" href={paths.order} aria-label={L.back}><ArrowLeft size={20}/></a>
      <div className="konto-head"><strong>{L.title}</strong><span>{L.subtitle}</span></div>
      <span className="om-back-spacer" aria-hidden/>
    </div></header>
    <main className="om-wrap konto-main">
      {!stored.length ? <p className="konto-empty">{L.empty}</p> :
        <ul className="konto-list">
          {stored.map(order => {
            const d = live[order.id];
            const status = d?.status ?? 'NEW';
            const when = new Date(d?.createdAt ?? order.at);
            const items = (order.items.length ? order.items : d?.items) ?? [];
            return <li key={order.id} className="konto-card">
              <div className="konto-row">
                <span className={'konto-status st-' + status.toLowerCase()}>{STATUS[status]?.[lang] ?? status}</span>
                <time className="konto-date">{when.toLocaleString(LOCALE[lang], {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})}</time>
              </div>
              <div className="konto-items">{items.map((it, i) => <span key={i}>{it.quantity}× {it.name}</span>)}</div>
              <div className="konto-row konto-foot">
                <span className="konto-id">#{order.id.slice(0, 8)}</span>
                <strong>{money(d ? d.totalCents / 100 : order.total)}</strong>
              </div>
            </li>;
          })}
        </ul>}
    </main>
  </div>;
}
