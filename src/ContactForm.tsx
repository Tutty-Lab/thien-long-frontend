import { apiUrl } from './lib/tenant';
import {rateLimitMessage} from '@/lib/feedback';
import { clearFormError, formError } from '@/lib/feedback';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import type { PageProps } from './site-parts';
import { contactInput } from './domain/forms-contract';
export function ContactForm({ c, language }: PageProps) {
  const contactHint = {de:'Bitte E-Mail oder Telefon angeben.',vi:'Nhập email hoặc số điện thoại.',en:'Enter an email or phone number.'}[language];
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
                const field = x.error.issues[0]?.path[0];
                const input = e.currentTarget.elements.namedItem(String(field || 'email'));
                if (input instanceof HTMLElement) input.focus();
                return formError(!field ? contactHint : field === 'phone' ? c.form.phone + ' · ' + error : error);
              }
              clearFormError();
              set('busy');
              try {
                const r = await fetch(apiUrl('contact'), {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(x.data),
                });
                set(r.ok ? 'ok' : '');
                if (!r.ok) formError(r.status === 429 ? rateLimitMessage(r) : r.status === 503 ? {de:'Das Kontaktformular ist vorübergehend nicht verfügbar.',vi:'Nhà hàng tạm ngừng nhận liên hệ qua biểu mẫu.',en:'The contact form is temporarily unavailable.'}[language] : error);
              } catch {
                set('');
                formError(error);
              }
            }}
          >
            <Label className="is-wide">
              {c.form.name}
              <Input required name="name" minLength={2} maxLength={120} autoComplete="name" />
            </Label>
            <Label>
              Email
              <Input name="email" type="email" maxLength={160} autoComplete="email" />
            </Label>
            <Label>
              {c.form.phone}
              <Input name="phone" type="tel" maxLength={30} autoComplete="tel" />
            </Label>
            <p className="is-wide">{contactHint}</p>
            <Input tabIndex={-1} autoComplete="off" name="website" hidden aria-hidden />
            <Label className="is-wide">
              {message}
              <Textarea name="message" required minLength={2} maxLength={4000} />
            </Label>
            <Button variant="outline" className="rh-button is-wide" disabled={status === 'busy'}>
              {status === 'busy' ? '…' : submit}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
