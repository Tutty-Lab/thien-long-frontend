import { useTranslation } from 'react-i18next';
import { Check, MapPin } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { translateMenuText } from './lib/menu-translations';
import type { OrderReceipt } from './lib/order-receipt';

type Props = { receipt: OrderReceipt; address: string; onClose: () => void };

export function OrderSuccess({ receipt, address, onClose }: Props) {
  const { t, i18n } = useTranslation();
  return <Card className="flow-receipt">
    <CardHeader>
      <Check className="flow-check" aria-hidden="true"/>
      <CardTitle><h1 role="status">{t('orderSuccess')}</h1></CardTitle>
      <Badge variant="secondary">{t('orderNumber')} · {receipt.id.slice(0, 8)}</Badge>
    </CardHeader>
    <Separator/>
    <CardContent>
      {receipt.customer && <section>
        <h2>{t('recipient')}</h2>
        <strong>{receipt.customer.name}</strong><p>{receipt.customer.phone}</p>
        {receipt.customer.note && <p>{receipt.customer.note}</p>}
      </section>}
      <ul aria-label={t('orderedItems')}>{receipt.items?.map(item =>
        <li key={item.id}><Badge variant="outline">{item.quantity}×</Badge>
          {translateMenuText(item.name, i18n.resolvedLanguage || 'vi')}</li>
      )}</ul>
      <div className="flow-receipt-total"><span>{t('total')}</span><strong>{receipt.total.toLocaleString('de-DE', {style:'currency', currency:'EUR'})}</strong></div>
      <p className="flow-location"><MapPin size={16}/>{address}</p>
    </CardContent>
    <CardFooter><Button autoFocus onClick={onClose}>{t('close')}</Button></CardFooter>
  </Card>;
}
