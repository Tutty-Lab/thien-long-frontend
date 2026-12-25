import { Button } from '@/components/ui/button';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { ArrowUpRight, Check } from 'lucide-react';
import { isOver, OrderStatus, statusTitle, useOrders } from './OrderStatus';
import { money } from './lib/dish';
import { DELIVERY } from './lib/delivery';
import { langOf, moment } from './lib/guest-time';
import { translateMenuText } from './lib/menu-translations';
import type { OrderReceipt } from './lib/order-receipt';
import { phoneHref, routeHref, type ShopState } from './lib/shop';
import { withTenant } from './lib/tenant';

type Props = { receipt: OrderReceipt; shop: ShopState; /** A walk-through that never reached the shop. */ demo: boolean; onClose: () => void };

const TEXT = {
  de: {
    thanks: (name: string) => name ? `Danke, ${name}!` : 'Danke für deine Bestellung!', sorry: 'Das hat leider nicht geklappt',
    details: 'Bestelldetails', pickup: 'Abholung', time: 'Abholzeit', contact: 'Kontakt', payment: 'Bezahlung', payOnSite: 'Im Restaurant', booked: 'Reservierter Tisch', arrival: 'Reserviert für', people: (n: number) => n === 1 ? '1 Person' : `${n} Personen`,
    directions: 'Route planen', help: 'Fragen zur Bestellung?', call: 'Ruf uns an:', orders: 'Meine Bestellungen',
    summary: 'Deine Bestellung', discount: 'Rabatt', vat: 'inkl. MwSt.',
  },
  en: {
    thanks: (name: string) => name ? `Thank you, ${name}!` : 'Thank you for your order!', sorry: 'Sorry, that didn’t work out',
    details: 'Order details', pickup: 'Pickup', time: 'Pickup time', contact: 'Contact', payment: 'Payment', payOnSite: 'At the restaurant', booked: 'Booked table', arrival: 'Booked for', people: (n: number) => n === 1 ? '1 guest' : `${n} guests`,
    directions: 'Get directions', help: 'Questions about your order?', call: 'Call us:', orders: 'My orders',
    summary: 'Your order', discount: 'Discount', vat: 'incl. VAT',
  },
  vi: {
    thanks: (name: string) => name ? `Cảm ơn ${name}!` : 'Cảm ơn bạn đã đặt món!', sorry: 'Rất tiếc, đơn không thành công',
    details: 'Chi tiết đơn', pickup: 'Nhận món', time: 'Giờ lấy món', contact: 'Liên hệ', payment: 'Thanh toán', payOnSite: 'Tại nhà hàng', booked: 'Bàn đã đặt', arrival: 'Giờ đặt bàn', people: (n: number) => `${n} khách`,
    directions: 'Chỉ đường', help: 'Có thắc mắc về đơn?', call: 'Gọi cho chúng tôi:', orders: 'Xem đơn đã đặt',
    summary: 'Món bạn đã chọn', discount: 'Ưu đãi', vat: 'đã gồm VAT',
  },
};

export function OrderSuccess({ receipt, shop, demo, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { customer, items = [], total, tableNumber, guests, delivery, discount = 0, promotion } = receipt;
  const language = i18n.resolvedLanguage || 'vi';
  const lang = langOf(language);
  const T = TEXT[lang], D = DELIVERY[lang];
  const firstName = tableNumber ? '' : (customer?.name.trim().split(/\s+/)[0] ?? '');
  const live = useOrders(demo ? [] : [receipt.id], 10_000)[receipt.id];
  // Until the first answer arrives, show the state the order was stored in.
  const order = live ?? {
    status: receipt.status ?? 'NEW', tableNumber: tableNumber ?? null, guests: guests ?? null, requestedAt: receipt.requestedAt ?? null, dueAt: receipt.dueAt ?? null,
    cancelReason: '', createdAt: new Date().toISOString(), ...(delivery && { deliveryFeeCents: delivery.feeCents, deliveryMinutes: delivery.minutes, leftAt: null }),
  };
  const refused = order.status === 'CANCELLED';
  const title = statusTitle(order, receipt.number ?? null, lang);
  useEffect(() => { document.title = title; }, [title]);
  return <div className="pc-layout pc-done">
    <div className="pc-form">
      <div className="pc-form-in">
        <div className="pc-done-head">
          {!refused && <motion.span className="pc-done-check" initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22, delay: .05 }}>
            <Check strokeWidth={2.4} aria-hidden/>
          </motion.span>}
          <div>
            <p>{t('orderNumber')} #{receipt.number ?? receipt.id.slice(0, 8).toUpperCase()}</p>
            <h1>{refused ? T.sorry : T.thanks(firstName)}</h1>
          </div>
        </div>

        <OrderStatus order={order} phone={shop.phone} lang={lang}/>

        <section className="pc-box">
          <h2>{T.details}</h2>
          <dl className="pc-details">
            <div>
              <dt>{tableNumber ? t('tableNumber') : guests ? T.booked : delivery ? D.title : T.pickup}</dt>
              {tableNumber
                ? <dd>{tableNumber}</dd>
                : delivery ? <dd>{delivery.address.map((line, i) => <span key={i}>{line}<br/></span>)}</dd>
                : <dd>{guests && <>{T.people(guests)}<br/></>}{shop.name}<br/>{shop.address}<br/><a className="pc-link" href={routeHref(shop.address)} target="_blank" rel="noopener noreferrer">{T.directions}<ArrowUpRight aria-hidden/></a></dd>}
            </div>
            {!tableNumber && !guests && customer && <div><dt>{T.contact}</dt><dd>{customer.name}<br/>{customer.phone}</dd></div>}
            {order.requestedAt && !isOver(order.status) && <div><dt>{guests ? T.arrival : delivery ? D.mode : T.time}</dt><dd>{moment(order.requestedAt, lang)}</dd></div>}
            <div><dt>{T.payment}</dt><dd>{delivery ? D.paySub : T.payOnSite}</dd></div>
            {customer?.note && <div className="pc-details-wide"><dt>{t('orderNote')}</dt><dd>{customer.note}</dd></div>}
          </dl>
        </section>

        <div className="pc-done-foot">
          {shop.phone ? <p>{T.help} {T.call} <a className="pc-link" href={phoneHref(shop.phone)}>{shop.phone}</a></p> : <span/>}
          <Button className="pc-submit pc-done-button" autoFocus onClick={onClose}>{t('backToMenu')}</Button>
        </div>
        <a className="pc-back pc-link" href={withTenant('/konto/')}>{T.orders}</a>
      </div>
    </div>

    <aside className="pc-aside pc-aside-static" aria-label={T.summary}>
      <div className="pc-aside-in">
        <div className="pc-summary-head"><h2>{T.summary}</h2></div>
        <ul className="pc-items">{items.map(item =>
          <li className="pc-item" key={item.key} data-plain={!item.thumb || undefined}>
            <span className="pc-item-thumb">
              {item.thumb && <img src={item.thumb.src} data-logo={item.thumb.logo || undefined} alt=""/>}
              <b aria-label={`${item.quantity} ×`}>{item.quantity}</b>
            </span>
            <div className="pc-item-copy">
              <span className="pc-item-name">{translateMenuText(item.name, language)}</span>
              {!!item.options.length && <span className="pc-item-meta">{item.options.map(name => translateMenuText(name, language)).join(', ')}</span>}
              {item.note && <span className="pc-item-note">„{item.note}“</span>}
            </div>
            {item.total !== undefined && <span className="pc-item-price">{money(item.total)}</span>}
          </li>
        )}</ul>
        {(discount > 0 || delivery) && <dl className="pc-totals">
          <div><dt>{t('subtotal')}</dt><dd>{money(total + discount - (delivery?.feeCents ?? 0) / 100)}</dd></div>
          {discount > 0 && <div className="pc-saving"><dt>{promotion || T.discount}</dt><dd>−{money(discount)}</dd></div>}
          {delivery && <div><dt>{D.fee}</dt><dd>{delivery.feeCents ? money(delivery.feeCents / 100) : D.free}</dd></div>}
        </dl>}
        <div className="pc-grand">
          <span>{t('total')}<small>{T.vat}</small></span>
          <strong>{money(total)}</strong>
        </div>
      </div>
    </aside>
  </div>;
}
