import { useState } from 'react';
import type { PageProps } from './site-parts';
import { contactInput } from './domain/forms-contract';
export function ContactForm({ c, language }: PageProps) {
  const [status, set] = useState('');
  const [title, message, submit, success, error] = {
    de: [
      'Schreiben Sie uns',
      'Nachricht',
      'Nachricht senden',
      'Vielen Dank! Ihre Nachricht ist eingegangen.',
      'Bitte prüfen Sie Ihre Angaben und versuchen Sie es erneut.',
    ],
    en: [
      'Write to us',
      'Message',
      'Send message',
      'Thank you! We received your message.',
      'Check your details and try again.',
    ],
    vi: [
      'Liên hệ nhà hàng',
      'Nội dung',
      'Gửi liên hệ',
      'Nhà hàng đã nhận được lời nhắn của bạn.',
      'Kiểm tra thông tin và thử lại.',
    ],
  }[language];
  return (
    <section className="rh-reserve" style={{ display: 'block', maxWidth: 850, margin: 'auto' }}>
      <div className="rh-panel">
        <h2>{title}</h2>
        {status === 'ok' ? (
          <p role="status">{success}</p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (status === 'busy') return;
              const data = Object.fromEntries(new FormData(e.currentTarget));
              const x = contactInput.safeParse({
                ...data,
                email: data.email || undefined,
                phone: data.phone || undefined,
                meta: { page: 'kontakt', locale: language },
              });
              if (!x.success) {
                set('error');
                return;
              }
              set('busy');
              try {
                const r = await fetch('/api/index?action=contact', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(x.data),
                });
                set(r.ok ? 'ok' : 'error');
              } catch {
                set('error');
              }
            }}
          >
            <label className="is-wide">
              {c.form.name}
              <input required name="name" minLength={2} maxLength={120} autoComplete="name" />
            </label>
            <label>
              Email
              <input name="email" type="email" maxLength={160} autoComplete="email" />
            </label>
            <label>
              {c.form.phone}
              <input name="phone" type="tel" maxLength={30} autoComplete="tel" />
            </label>
            <p className="is-wide">
              {
                {
                  de: 'Bitte E-Mail oder Telefon angeben.',
                  vi: 'Nhập email hoặc số điện thoại.',
                  en: 'Enter an email or phone number.',
                }[language]
              }
            </p>
            <input tabIndex={-1} autoComplete="off" name="website" hidden aria-hidden />
            <label className="is-wide">
              {message}
              <textarea name="message" required minLength={2} maxLength={4000} />
            </label>
            {status === 'error' && (
              <p className="is-wide" role="alert">
                {error}
              </p>
            )}
            <button className="rh-button is-wide" disabled={status === 'busy'}>
              {status === 'busy' ? '…' : submit}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
