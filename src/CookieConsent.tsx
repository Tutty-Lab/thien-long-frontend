import {FieldSet,FieldLegend} from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {applyConsent, onOpenConsent, readConsent, saveConsent, type Consent} from './consent';
import {paths} from './landing-content';

const texts = {
  de: {
    title: 'Cookies', text: 'Notwendige Speicherungen brauchen wir, damit Sprache und Warenkorb funktionieren. Statistik und Werbung (Google Analytics, Google Ads) nutzen wir nur, wenn Sie zustimmen. Ihre Wahl können Sie jederzeit unten auf der Seite ändern.',
    accept: 'Alle akzeptieren', necessary: 'Nur notwendige', settings: 'Einstellungen', save: 'Auswahl speichern',
    required: 'Notwendig: Sprache, Warenkorb, diese Auswahl', statistics: 'Statistik: Google Analytics', marketing: 'Werbung: Google Ads, auch Messung und Remarketing', privacy: 'Datenschutz', imprint: 'Impressum',
  },
  vi: {
    title: 'Cookie', text: 'Phần cần thiết giúp ghi nhớ ngôn ngữ và giỏ hàng. Thống kê và quảng cáo (Google Analytics, Google Ads) chỉ chạy khi Quý khách đồng ý. Quý khách có thể đổi lựa chọn bất cứ lúc nào ở cuối trang.',
    accept: 'Đồng ý tất cả', necessary: 'Chỉ phần cần thiết', settings: 'Tùy chọn', save: 'Lưu lựa chọn',
    required: 'Cần thiết: ngôn ngữ, giỏ hàng, lựa chọn này', statistics: 'Thống kê: Google Analytics', marketing: 'Quảng cáo: Google Ads, gồm đo lường và tiếp thị lại', privacy: 'Bảo mật dữ liệu', imprint: 'Thông tin pháp lý',
  },
  en: {
    title: 'Cookies', text: 'We need necessary storage for your language and basket. We only use statistics and advertising (Google Analytics, Google Ads) if you agree. You can change your choice at any time at the bottom of the page.',
    accept: 'Accept all', necessary: 'Necessary only', settings: 'Settings', save: 'Save choice',
    required: 'Necessary: language, basket, this choice', statistics: 'Statistics: Google Analytics', marketing: 'Advertising: Google Ads, including measurement and remarketing', privacy: 'Privacy', imprint: 'Imprint',
  },
};

export function CookieConsent() {
  const {i18n} = useTranslation();
  const t = texts[i18n.resolvedLanguage as keyof typeof texts] ?? texts.de;
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [choice, setChoice] = useState<Consent>({statistics: false, marketing: false});

  useEffect(() => {
    const saved = readConsent();
    if (saved) { setChoice(saved); applyConsent(saved); } else setOpen(true);
    return onOpenConsent(() => { setChoice(readConsent() ?? {statistics: false, marketing: false}); setDetails(true); setOpen(true); });
  }, []);

  if (!open) return null;
  const decide = (consent: Consent) => { setChoice(consent); saveConsent(consent); setOpen(false); };

  return <section className="rh-consent" role="dialog" aria-labelledby="rh-consent-title">
    <div>
      <h2 id="rh-consent-title">{t.title}</h2>
      <p>{t.text} <a href={paths.privacy}>{t.privacy}</a> <a href={paths.imprint}>{t.imprint}</a></p>
      {details && <FieldSet>
        <FieldLegend className="sr-only">{t.settings}</FieldLegend>
        <Label><Checkbox checked disabled/>{t.required}</Label>
        <Label><Checkbox checked={choice.statistics} onCheckedChange={checked => setChoice({...choice, statistics: (checked === true)})}/>{t.statistics}</Label>
        <Label><Checkbox checked={choice.marketing} onCheckedChange={checked => setChoice({...choice, marketing: (checked === true)})}/>{t.marketing}</Label>
      </FieldSet>}
    </div>
    <div className="rh-consent-actions">
      <Button variant="outline" type="button" onClick={() => decide({statistics: true, marketing: true})}>{t.accept}</Button>
      <Button variant="outline" type="button" onClick={() => decide({statistics: false, marketing: false})}>{t.necessary}</Button>
      {details ? <Button variant="outline" type="button" className="is-quiet" onClick={() => decide(choice)}>{t.save}</Button> : <Button variant="outline" type="button" className="is-quiet" onClick={() => setDetails(true)}>{t.settings}</Button>}
    </div>
  </section>;
}
