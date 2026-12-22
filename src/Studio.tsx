import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { translate, type Localized } from './domain/media-contract';
import './studio.css';
export async function api<T = unknown>(action: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch('/api/index?action=' + action, {
    method,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const data = await r.json();
  if (!r.ok) throw Error(r.status === 401 ? 'Phiên đăng nhập hết hạn' : data?.error || 'Không thể tải dữ liệu');
  return data;
}
export function useResource<T>(action: string, preview: boolean, initial: T) {
  const [data, set] = useState<T>(initial),
    [revision, reload] = useState(0),
    [error, setError] = useState(false),
    [loading, setLoading] = useState(!preview);
  useEffect(() => {
    if (preview) return;
    let current = true;
    setLoading(true);
    setError(false);
    api<T>(action)
      .then((x) => {
        if (current) set(x);
      })
      .catch((e) => {
        if (current) {
          setError(true);
          toast.error(e.message);
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [action, revision, preview]);
  return { data, set, error, refresh: () => reload((n) => n + 1), loading };
}
export const langs = ['de', 'vi', 'en'] as const;
export function text(value: Localized | undefined, lang: string = 'vi') {
  return translate(value, lang as keyof Localized);
}
export function Translated({
  label,
  value = {},
  change,
  long = false,
  markdown = false,
}: {
  markdown?: boolean;
  label: string;
  value?: Localized;
  change: (v: Localized) => void;
  long?: boolean;
}) {
  const [lang, setLang] = useState<keyof Localized>('de');
  const field = useRef<HTMLTextAreaElement | null>(null);
  function wrap(prefix: string, suffix: string) {
    const el = field.current;
    if (!el) return;
    const from = el.selectionStart,
      to = el.selectionEnd;
    const next = el.value.slice(0, from) + prefix + el.value.slice(from, to) + suffix + el.value.slice(to);
    change({ ...value, [lang]: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(from + prefix.length, to + prefix.length);
    });
  }
  const props = {
    'aria-label': label + ' ' + lang,
    value: value[lang] || '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      change({ ...value, [lang]: e.target.value }),
  };
  return (
    <div className="studio-field">
      <div className="studio-row">
        <span>{label}</span>
        <div className="studio-langs">
          {langs.map((l) => (
            <Button variant="outline" type="button" key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>
      {markdown && (
        <div className="tools">
          {[
            ['Đậm', '**', '**'],
            ['Nghiêng', '*', '*'],
            ['Tiêu đề', '## ', ''],
            ['Liên kết', '[', '](https://)'],
          ].map(([name, p, s]) => (
            <Button variant="outline" type="button" key={name} onClick={() => wrap(p, s)}>
              {name}
            </Button>
          ))}
        </div>
      )}
      {long ? <Textarea ref={field} {...props} /> : <Input {...props} />}{' '}
    </div>
  );
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<void>, message = 'Đã lưu') {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      if (message) toast.success(message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Có lỗi xảy ra');
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}
export const berlinDate = (date = new Date()) => date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
export const berlinTime = (date: string) =>
  new Date(date).toLocaleString('vi-VN', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' });
