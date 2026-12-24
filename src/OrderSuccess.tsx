import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { ArrowUpRight, Check } from 'lucide-react';
import { translateMenuText } from './lib/menu-translations';
import type { OrderReceipt } from './lib/order-receipt';
import { restaurant as brand } from './landing-content';

type Props = { receipt: OrderReceipt; name: string; address: string; onClose: () => void };

const TEXT = {
  de: {
    thanks: (name: string) => name ? `Danke, ${name}!` : 'Danke für deine Bestellung!',
    received: 'Deine Bestellung ist eingegangen', receivedSub: 'Wir haben deine Bestellung erhalten. Bei Fragen erreichst du uns telefonisch.',
    details: 'Bestelldetails', pickup: 'Abholung', contact: 'Kontakt', payment: 'Bezahlung', payOnSite: 'Im Restaurant',
    directions: 'Route planen', help: 'Fragen zur Bestellung?', call: 'Ruf uns an:', orders: 'Meine Bestellungen',
    summary: 'Deine Bestellung', discount: 'Rabatt', vat: 'inkl. MwSt.',
  },
  en: {
    thanks: (name: string) => name ? `Thank you, ${name}!` : 'Thank you for your order!',
    received: 'Your order has been received', receivedSub: 'We’ve got your order. If you have questions, give us a call.',
    details: 'Order details', pickup: 'Pickup', contact: 'Contact', payment: 'Payment', payOnSite: 'At the restaurant',
    directions: 'Get directions', help: 'Questions about your order?', call: 'Call us:', orders: 'My orders',
    summary: 'Your order', discount: 'Discount', vat: 'incl. VAT',
  },
  vi: {
    thanks: (name: string) => name ? `Cảm ơn ${name}!` : 'Cảm ơn bạn đã đặt món!',
    received: 'Đơn của bạn đã được gửi', receivedSub: 'Nhà hàng đã nhận được đơn. Nếu có thắc mắc, bạn có thể gọi cho chúng tôi.',
    details: 'Chi tiết đơn', pickup: 'Nhận món', contact: 'Liên hệ', payment: 'Thanh toán', payOnSite: 'Tại nhà hàng',
    directions: 'Chỉ đường', help: 'Có thắc mắc về đơn?', call: 'Gọi cho chúng tôi:', orders: 'Xem đơn đã đặt',
    summary: 'Món bạn đã chọn', discount: 'Ưu đãi', vat: 'đã gồm VAT',
  },
};

const euro = (value: number) => value.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

export function OrderSuccess({ receipt, name, address, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { customer, items = [], total, tableNumber } = receipt;
  const language = i18n.resolvedLanguage || 'vi';
  const lang = language.slice(0, 2);
  const T = TEXT[lang === 'de' || lang === 'en' ? lang : 'vi'];
  const firstName = tableNumber ? '' : (customer?.name.trim().split(/\s+/)[0] ?? '');
  const itemsTotal = items.reduce((sum, item) => sum + (item.total ?? 0), 0);
  const discount = items.every(item => item.total !== undefined) ? itemsTotal - total : 0;
  const directions = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(address);
  return <div className="pc-layout pc-done">
    <div className="pc-form">
      <div className="pc-form-in">
        <div className="pc-done-head">
          <motion.span className="pc-done-check" initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22, delay: .05 }}>
            <Check strokeWidth={2.4} aria-hidden/>
          </motion.span>
          <div>
            <p>{t('orderNumber')} #{receipt.id.slice(0, 8).toUpperCase()}</p>
            <h1 role="status">{T.thanks(firstName)}</h1>
          </div>
        </div>

        <section className="pc-box">
          <h2>{T.received}</h2>
          <p>{T.receivedSub}</p>
        </section>

        <section className="pc-box">
          <h2>{T.details}</h2>
          <dl className="pc-details">
            <div>
              <dt>{tableNumber ? t('tableNumber') : T.pickup}</dt>
              {tableNumber
                ? <dd>{tableNumber}</dd>
                : <dd>{name}<br/>{address}<br/><a className="pc-link" href={directions} target="_blank" rel="noopener noreferrer">{T.directions}<ArrowUpRight aria-hidden/></a></dd>}
            </div>
            {!tableNumber && customer && <div><dt>{T.contact}</dt><dd>{customer.name}<br/>{customer.phone}</dd></div>}
            <div><dt>{T.payment}</dt><dd>{T.payOnSite}</dd></div>
            {customer?.note && <div className="pc-details-wide"><dt>{t('orderNote')}</dt><dd>{customer.note}</dd></div>}
          </dl>
        </section>

        <div className="pc-done-foot">
          <p>{T.help} {T.call} <a className="pc-link" href={brand.phoneHref}>{brand.phone}</a></p>
          <Button className="pc-submit pc-done-button" autoFocus onClick={onClose}>{t('backToMenu')}</Button>
        </div>
        <a className="pc-back pc-link" href="/konto/">{T.orders}</a>
      </div>
    </div>

    <aside className="pc-aside pc-aside-static" aria-label={T.summary}>
      <div className="pc-aside-in">
        <div className="pc-summary-head"><h2>{T.summary}</h2></div>
        <ul className="pc-items">{items.map(item =>
          <li className="pc-item" key={item.id}>
            <span className="pc-item-thumb">
              {item.thumb && <img src={item.thumb.src} data-logo={item.thumb.logo || undefined} alt=""/>}
              <b aria-label={`${item.quantity} ×`}>{item.quantity}</b>
            </span>
            <div className="pc-item-copy">
              <span className="pc-item-name">{translateMenuText(item.name, language)}</span>
              {item.note && <span className="pc-item-note">„{item.note}“</span>}
            </div>
            {item.total !== undefined && <span className="pc-item-price">{euro(item.total)}</span>}
          </li>
        )}</ul>
        {discount > 0.004 && <dl className="pc-totals">
          <div><dt>{t('subtotal')}</dt><dd>{euro(itemsTotal)}</dd></div>
          <div className="pc-saving"><dt>{T.discount}</dt><dd>−{euro(discount)}</dd></div>
        </dl>}
        <div className="pc-grand">
          <span>{t('total')}<small>{T.vat}</small></span>
          <strong>{euro(total)}</strong>
        </div>
      </div>
    </aside>
  </div>;
}
