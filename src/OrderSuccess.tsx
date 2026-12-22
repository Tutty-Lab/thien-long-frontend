import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import { Check, MapPin, UserRound } from 'lucide-react';
import { translateMenuText } from './lib/menu-translations';
import type { OrderReceipt } from './lib/order-receipt';

type Props = { receipt: OrderReceipt; address: string; onClose: () => void };

export function OrderSuccess({ receipt, address, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const {customer, items, total} = receipt;
  return <Card className="flow-receipt gap-0">
    <header>
      <span className="flow-check"><Check size={30} strokeWidth={2.5} aria-hidden/></span>
      <h1 role="status">{t('orderSuccess')}</h1>
      <p>{t('orderNumber')} <strong>#{receipt.id.slice(0, 8).toUpperCase()}</strong></p>
    </header>
    <div className="flow-info">
      <MapPin aria-hidden/>
      <div><h2>{t(receipt.tableNumber?'tableNumber':'pickupAt')}</h2><p>{receipt.tableNumber||address}</p></div>
    </div>
    {customer && (!receipt.tableNumber||customer.note) && <div className="flow-info">
      <UserRound aria-hidden/>
      <div>{!receipt.tableNumber && <><h2>{t('recipient')}</h2><p>{customer.name} · {customer.phone}</p></>}
        {customer.note && <p>{t('note')} · {customer.note}</p>}
      </div>
    </div>}
    <ul aria-label={t('orderedItems')}>{items?.map(item =>
      <li key={item.id}><span>{item.quantity} ×</span>
        <div>{translateMenuText(item.name, i18n.resolvedLanguage || 'vi')}{item.note && <small>{item.note}</small>}</div></li>
    )}</ul>
    <div className="flow-receipt-total"><span>{t('total')}</span><strong>{total.toLocaleString('de-DE', {style:'currency', currency:'EUR'})}</strong></div>
    <Button className="pc-primary" autoFocus onClick={onClose}>{t('backToMenu')}</Button>
  </Card>;
}
