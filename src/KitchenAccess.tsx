import { useEffect, useState } from 'react';
import { Copy, ExternalLink, RefreshCw, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { Sheet } from '@/components/Sheet';
import { formError } from '@/lib/feedback';
import { api } from '@/lib/api';
import { qrPath } from '@/lib/qr';
import { canSend, copyText, sendLink } from '@/lib/share';
import { withTenant } from '@/lib/tenant';

export function QrCode({ text, label }: { text: string; label: string }) {
  const { path, size } = qrPath(text);
  return (
    <svg className="ow-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff"/>
      <path d={path} fill="#1c1917"/>
    </svg>
  );
}

/** Hands the kitchen its own link: it shows the tickets and nothing else, and needs no password. */
export function KitchenAccess({ preview, close }: { preview: boolean; close: () => void }) {
  const [key, setKey] = useState<string | null | undefined>(preview ? 'ban-xem-mau' : undefined);
  const [busy, setBusy] = useState(false);
  const change = async (method: 'GET' | 'POST' | 'DELETE', done = '') => {
    if (preview) return;
    setBusy(true);
    try {
      setKey((await api<{ key: string | null }>('admin-kitchen', method)).key);
      if (done) toast.success(done);
    } catch (e) {
      formError((e as Error).message);
      if (method === 'GET') close();
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => { void change('GET'); }, []);
  const link = key ? location.origin + withTenant('/bep') + '#k=' + key : '';
  const copied = 'Đã sao chép link bếp.';
  return (
    <Sheet title="Mở trên máy của bếp" close={close}
      description="Bếp chỉ thấy món, ghi chú và giờ. Không thấy giá, số điện thoại khách hay cài đặt, và không cần mật khẩu.">
      {key === undefined ? <p className="ow-loading" role="status"><Spinner/>Đang tải…</p> : !key ? (
        <Button className="ow-wide" disabled={busy} onClick={() => void change('POST', 'Đã bật màn hình bếp.')}>Bật màn hình bếp</Button>
      ) : (
        <>
          <QrCode text={link} label="Mã QR mở màn hình bếp"/>
          <p className="ow-hint">Lấy điện thoại của bếp quét mã này, hoặc gửi link.</p>
          <div className="ow-decide">
            <Button variant="outline" onClick={() => void copyText(link, copied)}><Copy/>Sao chép</Button>
            {canSend
              ? <Button onClick={() => void sendLink({ title: 'Màn hình bếp', text: 'Mở link này trên máy của bếp để thấy Bon:', url: link }, copied)}><Send/>Gửi link</Button>
              : <Button asChild><a href={link} target="_blank" rel="noreferrer"><ExternalLink/>Mở thử</a></Button>}
          </div>
          <div className="ow-quiet">
            <ConfirmDelete title="Đổi link bếp?" description="Mọi máy đang mở màn hình bếp sẽ bị thoát và phải mở link mới." action="Đổi link"
              onConfirm={() => void change('POST', 'Đã đổi link bếp.')}>
              <Button variant="ghost" disabled={busy}><RefreshCw/>Đổi link</Button>
            </ConfirmDelete>
            <ConfirmDelete title="Tắt màn hình bếp?" description="Mọi máy đang mở màn hình bếp sẽ bị thoát." action="Tắt"
              onConfirm={() => void change('DELETE', 'Đã tắt màn hình bếp.')}>
              <Button variant="ghost" disabled={busy}>Tắt màn hình bếp</Button>
            </ConfirmDelete>
          </div>
        </>
      )}
    </Sheet>
  );
}
