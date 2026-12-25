import { apiUrl } from './lib/tenant';
import {rateLimitMessage} from '@/lib/feedback';
import { clearFormError, formError } from '@/lib/feedback';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useEffect, useState, useRef } from 'react';
import { track } from './consent';
import type { PageProps } from './site-parts';
import type { Slots } from './domain/reservations-contract';
import { bookedTableHref, type BookedTable } from './lib/booked-table';
import { uuid } from './lib/uuid';
export function BookingForm({ c, language }: PageProps) {
  const f = c.form;
  const [date, day] = useState(''),
    [at, choose] = useState(''),
    [info, set] = useState<Slots & { date: string }>(),
    [busy, wait] = useState(false),
    [sent, confirm] = useState<BookedTable>(),
    [retry, reload] = useState(0);
  const key = useRef('');
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const [submit, done, unavailable, dishes, dishesHint] = {
    de: [
      'Reservierung anfragen',
      'Anfrage eingegangen. Bitte warten Sie auf unsere Bestätigung.',
      'Bitte prüfen Sie Ihre Angaben und wählen Sie eine verfügbare Uhrzeit.',
      'Gerichte vorbestellen',
      'Wenn Sie möchten, wählen Sie Ihre Gerichte schon jetzt. Bezahlt wird im Restaurant.',
    ],
    en: [
      'Request a table',
      'Request received. Please wait for confirmation.',
      'Check your details and select an available time.',
      'Choose your dishes',
      'If you like, you can choose your dishes now. You pay at the restaurant.',
    ],
    vi: [
      'Gửi yêu cầu đặt bàn',
      'Đã nhận yêu cầu. Vui lòng chờ nhà hàng xác nhận.',
      'Kiểm tra thông tin và chọn khung giờ còn chỗ.',
      'Chọn món cho bàn này',
      'Bạn có thể chọn món luôn từ bây giờ. Trả tiền tại nhà hàng.',
    ],
  }[language];
  useEffect(() => {
    let current = true;
    choose('');
    fetch(apiUrl('reservation-availability&date=' + (date || today)))
      .then((r) => (r.ok ? r.json() : undefined))
      .then((x) => {
        if (current) set(x ? { ...x, date: date || today } : undefined);
      })
      .catch(() => {
        if (current) set(undefined);
      });
    return () => {
      current = false;
    };
  }, [date, today, retry]);
  if (sent)
    return (
      <div className="booking-sent">
        <p role="status">
          {done} #{sent.id.slice(0, 8)}
        </p>
        {info?.preorder && (
          <>
            <p>{dishesHint}</p>
            <Button asChild>
              <a className="rh-button" href={bookedTableHref(sent)}>{dishes}</a>
            </Button>
          </>
        )}
      </div>
    );
  if (!info) return null;
  const slots = date && info.date === date ? info.slots : [];
  const maximum = slots.find((x) => x.at === at)?.remaining ?? info.max_party;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!at || busy) return;
        const fields = Object.fromEntries(new FormData(e.currentTarget));
        key.current ||= uuid();
        wait(true);
        clearFormError();
        try {
          const r = await fetch(apiUrl('reservations'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...fields,
              party_size: Number(fields.party_size),
              email: fields.email || undefined,
              reserved_at: at,
              key: key.current,
            }),
          });
          if (r.status===429) return formError(rateLimitMessage(r));
          if (!r.ok) {
            if (r.status === 409 || r.status === 403) {
              key.current = '';
              reload((n) => n + 1);
            }
            throw Error();
          }
          confirm({ id: (await r.json()).id, at, guests: Number(fields.party_size) });
          track('reserve');
        } catch {
          formError(unavailable);
        } finally {
          wait(false);
        }
      }}
    >
      <Label>
        {f.date}
        <Input
          type="date"
          min={today}
          max={info.lastDate}
          value={date}
          required
          onChange={(e) => {
            day(e.target.value);
            choose('');
            clearFormError();
          }}
        />
      </Label>
      <Label>
        {f.time}
        <NativeSelect required disabled={!slots.length} value={at} onChange={(e) => choose(e.target.value)}>
          <NativeSelectOption value="">{date ? (slots.length ? '—' : f.closed) : f.pickDate}</NativeSelectOption>
          {slots.map((s) => (
            <NativeSelectOption key={s.at} value={s.at}>
              {s.time}
              {slots.some((x) => x !== s && x.time === s.time)
                ? ' ' +
                  new Date(s.at)
                    .toLocaleTimeString('de', { timeZone: 'Europe/Berlin', timeZoneName: 'short' })
                    .split(' ')
                    .pop()
                : ''}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Label>
      <Label>
        {f.people}
        <Input name="party_size" type="number" min={1} max={maximum} defaultValue={1} required />
      </Label>
      <Label>
        {f.phone}
        <Input name="phone" type="tel" minLength={7} maxLength={30} required />
      </Label>
      <Label>
        {f.name}
        <Input name="name" minLength={2} maxLength={120} required />
      </Label>
      <Label>
        Email
        <Input name="email" type="email" maxLength={160} />
      </Label>
      <Label className="is-wide">
        {f.note}
        <Textarea name="note" maxLength={500} />
      </Label>
      <Button variant="outline" className="rh-button is-wide" disabled={!at || busy}>
        {busy ? '…' : submit}
      </Button>
    </form>
  );
}
