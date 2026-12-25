// A coupon code on the checkout. The API says what it is worth for this basket and checks it again with the order.
import {useEffect, useState} from 'react';
import {Plus, Tag, X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {rateLimitMessage} from './lib/feedback';
import {money} from './lib/dish';
import type {Lang} from './lib/guest-time';
import {apiUrl, tenantKey} from './lib/tenant';

const TEXT: Record<Lang, {open: string; label: string; apply: string; invalid: string; dishes: string; minimum: (amount: string) => string; failed: string; better: string; remove: string}> = {
  de: {
    open: 'Gutscheincode eingeben', label: 'Gutscheincode', apply: 'Einlösen', invalid: 'Dieser Code gilt für deine Bestellung nicht.', dishes: 'Dieser Code gilt nur für bestimmte Gerichte.', minimum: amount => `Dieser Code gilt ab ${amount}.`,
    failed: 'Der Code konnte nicht geprüft werden. Bitte versuche es noch einmal.', better: 'Dein anderer Rabatt ist höher und gilt automatisch.', remove: 'Code entfernen',
  },
  vi: {
    open: 'Nhập mã giảm giá', label: 'Mã giảm giá', apply: 'Áp dụng', invalid: 'Mã này không dùng được cho đơn của bạn.', dishes: 'Mã này chỉ dùng cho một số món.', minimum: amount => `Mã này dùng cho đơn từ ${amount}.`,
    failed: 'Chưa kiểm tra được mã. Vui lòng thử lại.', better: 'Ưu đãi khác của bạn cao hơn nên được áp dụng tự động.', remove: 'Bỏ mã',
  },
  en: {
    open: 'Add a coupon code', label: 'Coupon code', apply: 'Apply', invalid: 'This code isn’t valid for your order.', dishes: 'This code only applies to certain dishes.', minimum: amount => `This code applies to orders from ${amount}.`,
    failed: 'We couldn’t check the code. Please try again.', better: 'Your other discount is higher and applies automatically.', remove: 'Remove code',
  },
};
const KEY = tenantKey('order-coupon');

export type CouponState = ReturnType<typeof useCoupon>;
type Order = {items: {id: string; quantity: number; options: string[]}[]; mode: 'pickup' | 'table' | 'delivery'; pickupAt?: string};
/** Keeps the entered code for this visit and re-checks it whenever the order changes. */
export function useCoupon(enabled: boolean, order: Order, lang: Lang) {
  const [code, setCode] = useState(() => { try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; } });
  const [discountCents, setDiscount] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const body = enabled && code && order.items.length ? JSON.stringify({code, ...order}) : '';
  useEffect(() => { try { sessionStorage.setItem(KEY, code); } catch { /* Private browsing: the code lasts for this page. */ } }, [code]);
  useEffect(() => {
    setDiscount(0);
    if (!body) return;
    const T = TEXT[lang];
    let current = true;
    setBusy(true);
    fetch(apiUrl('coupon'), {method: 'POST', headers: {'Content-Type': 'application/json'}, body})
      .then(async response => {
        const data = await response.json().catch(() => null);
        if (!current) return;
        if (response.ok) { setError(''); return setDiscount(data.discountCents); }
        const reason = String(data?.reason ?? '');
        if (reason === 'coupon-minimum') return setError(T.minimum(money(data.minOrderCents / 100)));
        if (reason === 'coupon-dishes') return setError(T.dishes);
        setError(response.status === 429 ? rateLimitMessage(response) : reason === 'coupon-invalid' ? T.invalid : T.failed);
        if (reason === 'coupon-invalid') setCode('');
      })
      .catch(() => { if (current) setError(T.failed); })
      .finally(() => { if (current) setBusy(false); });
    return () => { current = false; };
  }, [body, lang]);
  return {
    code, discountCents, error, busy,
    apply: (value: string) => { setError(''); setCode(value.trim().toUpperCase()); },
    /** Takes the code out; the reason is shown when the API refused it together with the order. */
    drop: (refused = false) => { setCode(''); setDiscount(0); setError(refused ? TEXT[lang].invalid : ''); },
  };
}

export function CouponField({coupon, wins, lang}: {coupon: CouponState; /** False when an automatic discount is worth more. */ wins: boolean; lang: Lang}) {
  const T = TEXT[lang];
  const [open, setOpen] = useState(!!coupon.error);
  const [value, setValue] = useState('');
  if (coupon.code) return <div className="pc-coupon">
    <p className="pc-coupon-set" data-off={!coupon.discountCents || !wins || undefined}>
      <Tag aria-hidden/><b>{coupon.code}</b>
      {coupon.discountCents > 0 && wins && <span>−{money(coupon.discountCents / 100)}</span>}
      <button type="button" aria-label={T.remove} onClick={() => coupon.drop()}><X aria-hidden/></button>
    </p>
    {coupon.error ? <p className="pc-error" role="alert">{coupon.error}</p> : coupon.discountCents > 0 && !wins && <p className="pc-help">{T.better}</p>}
  </div>;
  if (!open && !coupon.error) return <button type="button" className="pc-link pc-coupon" onClick={() => setOpen(true)}><Plus aria-hidden/>{T.open}</button>;
  return <div className="pc-coupon">
    <div className="pc-coupon-row">
      {/* Enter in this field checks the code instead of sending the order. */}
      <Input autoFocus aria-label={T.label} placeholder={T.label} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} value={value}
        aria-invalid={coupon.error ? true : undefined} onChange={event => setValue(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (value.trim()) coupon.apply(value); } }}/>
      <Button type="button" variant="outline" disabled={!value.trim() || coupon.busy} onClick={() => coupon.apply(value)}>{T.apply}</Button>
    </div>
    {coupon.error && <p className="pc-error" role="alert">{coupon.error}</p>}
  </div>;
}
