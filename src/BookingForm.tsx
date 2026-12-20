import { useEffect, useState, useRef } from 'react';
import { track } from './consent';
import type { PageProps } from './site-parts';
import type { Slots } from './domain/reservations-contract';
export function BookingForm({ c, language }: PageProps) {
  const f = c.form;
  const [date, day] = useState(''),
    [at, choose] = useState(''),
    [info, set] = useState<Slots & { date: string }>(),
    [busy, wait] = useState(false),
    [sent, confirm] = useState(''),
    [error, fail] = useState(false),
    [retry, reload] = useState(0);
  const key = useRef('');
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const [submit, done, unavailable] = {
    de: [
      'Reservierung anfragen',
      'Anfrage eingegangen. Bitte warten Sie auf unsere Bestätigung.',
      'Bitte prüfen Sie Ihre Angaben und wählen Sie eine verfügbare Uhrzeit.',
    ],
    en: [
      'Request a table',
      'Request received. Please wait for confirmation.',
      'Check your details and select an available time.',
    ],
    vi: [
      'Gửi yêu cầu đặt bàn',
      'Đã nhận yêu cầu. Vui lòng chờ nhà hàng xác nhận.',
      'Kiểm tra thông tin và chọn khung giờ còn chỗ.',
    ],
  }[language];
  useEffect(() => {
    let current = true;
    choose('');
    fetch('/api/index?action=reservation-availability&date=' + (date || today))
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
      <p role="status">
        {done} #{sent.slice(0, 8)}
      </p>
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
        key.current ||= crypto.randomUUID();
        wait(true);
        fail(false);
        try {
          const r = await fetch('/api/index?action=reservations', {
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
          if (!r.ok) {
            if (r.status === 409 || r.status === 403) {
              key.current = '';
              reload((n) => n + 1);
            }
            throw Error();
          }
          confirm((await r.json()).id);
          track('reserve');
        } catch {
          fail(true);
        } finally {
          wait(false);
        }
      }}
    >
      <label>
        {f.date}
        <input
          type="date"
          min={today}
          max={info.lastDate}
          value={date}
          required
          onChange={(e) => {
            day(e.target.value);
            choose('');
            fail(false);
          }}
        />
      </label>
      <label>
        {f.time}
        <select required disabled={!slots.length} value={at} onChange={(e) => choose(e.target.value)}>
          <option value="">{date ? (slots.length ? '—' : f.closed) : f.pickDate}</option>
          {slots.map((s) => (
            <option key={s.at} value={s.at}>
              {s.time}
              {slots.some((x) => x !== s && x.time === s.time)
                ? ' ' +
                  new Date(s.at)
                    .toLocaleTimeString('de', { timeZone: 'Europe/Berlin', timeZoneName: 'short' })
                    .split(' ')
                    .pop()
                : ''}
            </option>
          ))}
        </select>
      </label>
      <label>
        {f.people}
        <input name="party_size" type="number" min={1} max={maximum} defaultValue={1} required />
      </label>
      <label>
        {f.phone}
        <input name="phone" type="tel" minLength={7} maxLength={30} required />
      </label>
      <label>
        {f.name}
        <input name="name" minLength={2} maxLength={120} required />
      </label>
      <label>
        Email
        <input name="email" type="email" maxLength={160} />
      </label>
      <label className="is-wide">
        {f.note}
        <textarea name="note" maxLength={500} />
      </label>
      {error && (
        <p className="is-wide" role="alert">
          {unavailable}
        </p>
      )}
      <button className="rh-button is-wide" disabled={!at || busy}>
        {busy ? '…' : submit}
      </button>
    </form>
  );
}
