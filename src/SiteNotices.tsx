import { apiUrl, tenantKey, withTenant } from './lib/tenant';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { Language } from './landing-content';
import { translate } from './PublicBlocks';
import { mediaUrl } from './domain/media-contract';
import { current, type Announcement } from './domain/announcements-contract';
import './notices.css';
export function SiteNotices({ language }: { language: Language }) {
  const [rows, set] = useState<Announcement[]>([]),
    [hidden, hide] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const r = await fetch(apiUrl('announcements'), { signal: controller.signal });
        if (!r.ok) return;
        const data: Announcement[] = await r.json();
        if (!controller.signal.aborted)
          set(
            data.filter((v) => {
              try {
                return !v.dismissible || !localStorage.getItem(tenantKey('ann-dismissed:' + v.id));
              } catch {
                return true;
              }
            }),
          );
      } catch {
        /* Notices are optional when offline. */
      }
    }
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    const end = rows
      .map((x) => Date.parse(x.ends_at || ''))
      .filter((t) => t > Date.now())
      .sort((a, b) => a - b)[0];
    if (end) {
      const timer = setTimeout(
        () => set((list) => list.filter((v) => current(v))),
        Math.min(2147483647, end - Date.now() + 1),
      );
      return () => clearTimeout(timer);
    }
  }, [rows]);
  const live = rows.filter((a) => !hidden.includes(a.id) && current(a)),
    popup = live.find((a) => a.kind === 'popup');
  function close(a: Announcement) {
    hide((list) => [...list, a.id]);
    if (a.dismissible)
      try {
        localStorage.setItem(tenantKey('ann-dismissed:' + a.id), '1');
      } catch {
        /* Private browsing */
      }
  }
  function content(a: Announcement) {
    const title = translate(a.content.title, language),
      label = translate(a.content.ctaLabel, language),
      dialog = a.kind === 'popup';
    return (
      <>
        {a.media_id && <img src={mediaUrl(a.media_id)} alt="" />}
        <div>
          {dialog ? <DialogTitle>{title}</DialogTitle> : <strong>{title}</strong>}
          <p>{translate(a.content.body, language)}</p>
        </div>
        {a.content.ctaHref && (
          <a href={withTenant(a.content.ctaHref)} onClick={() => dialog && close(a)}>
            {label || a.content.ctaHref}
          </a>
        )}
        {(dialog || a.dismissible) && (
          <Button variant="ghost"
            type="button"
            aria-label={{ vi: 'Đóng', de: 'Schließen', en: 'Close' }[language]}
            onClick={() => close(a)}
          >
            <X size={18} />
          </Button>
        )}
      </>
    );
  }
  return (
    <>
      {live
        .filter((a) => a.kind === 'banner')
        .map((a) => (
          <aside key={a.id} className="site-notice">
            {content(a)}
          </aside>
        ))}
      {popup && (
        <Dialog
          key={popup.id}
          open
          onOpenChange={(open) => {
            if (!open) close(popup);
          }}
        >
          <DialogContent aria-describedby={undefined} showCloseButton={false} className="site-notice notice-modal">
            {content(popup)}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
