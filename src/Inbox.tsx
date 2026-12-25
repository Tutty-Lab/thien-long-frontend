import { EmptyList } from '@/components/EmptyList';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { RowButton } from '@/components/RowButton';
import { Sheet } from '@/components/Sheet';
import { Mail, Phone } from 'lucide-react';
import { useState } from 'react';
import { useLive } from '@/lib/live';
import { api, berlinTime, useAction } from './Studio';
import type { Message } from './domain/forms-contract';
const labels = { new: 'Chưa đọc', read: 'Đã đọc', archived: 'Lưu trữ' };
const moves = { new: 'Đánh dấu chưa đọc', read: 'Để lại hộp thư', archived: 'Cất vào lưu trữ' };
export function Inbox({ preview, onChange }: { preview: boolean; onChange: () => void }) {
  const { data, setData, loaded } = useLive<Message[]>(
    preview ? null : 'admin-forms',
    60_000,
    preview
      ? [
          {
            id: 'demo',
            name: 'Khách minh họa',
            message: 'Nhà hàng có khu vực cho nhóm 12 người không?',
            status: 'new',
            created_at: new Date().toISOString(),
          },
        ]
      : [],
  );
  const [filter, choose] = useState('new'),
    [id, open] = useState('');
  const list = data.filter((x) => x.status === filter);
  const current = data.find((x) => x.id === id);
  const { busy, run } = useAction();
  const change = (m: Message, status: Message['status']) =>
    run(async () => {
      if (!preview) {
        await api('admin-forms', 'PATCH', { id: m.id, status });
        onChange();
      }
      setData(data.map((x) => (x === m ? { ...m, status } : x)));
    }, '');
  const remove = (m: Message) =>
    run(async () => {
      if (!preview) {
        await api('admin-forms', 'DELETE', { id: m.id });
        onChange();
      }
      setData(data.filter((x) => x !== m));
      open('');
    }, 'Đã xóa thư');
  return (
    <section className="studio">
      <h1>Hộp thư liên hệ</h1>
      <div className="tools">
        {Object.entries(labels).map(([k, l]) => (
          <Button variant="outline"
            key={k}
            aria-pressed={k === filter}
            onClick={() => {
              choose(k);
              open('');
            }}
          >
            {l} · {data.filter((x) => x.status === k).length}
          </Button>
        ))}
      </div>
      {!list.length ? <Card className="panel"><EmptyList loading={!preview && !loaded}>Không có thư</EmptyList></Card> : (
        <ul className="ow-rows">
          {list.map((m) => (
            <li key={m.id}>
              <RowButton
                onClick={() => {
                  open(m.id);
                  if (m.status === 'new') void change(m, 'read');
                }}
              >
                <span><b>{m.name}</b><small className="truncate">{m.message}</small></span>
                <small>{berlinTime(m.created_at)}</small>
              </RowButton>
            </li>
          ))}
        </ul>
      )}
      {current && (
        <Sheet title={current.name} description={berlinTime(current.created_at) + ' · ' + labels[current.status]} close={() => open('')}>
          <p className="whitespace-pre-wrap wrap-anywhere">{current.message}</p>
          <div className="ow-choices">
            {current.phone && <Button asChild><a href={'tel:' + current.phone.replace(/[^+\d]/g, '')}><Phone/>{current.phone}</a></Button>}
            {current.email && <Button asChild variant={current.phone ? 'outline' : 'default'}><a href={'mailto:' + current.email}><Mail/>{current.email}</a></Button>}
          </div>
          <div className="ow-quiet">
            {Object.entries(moves)
              .filter(([k]) => k !== current.status)
              .map(([k, l]) => (
                <Button variant="ghost" key={k} disabled={busy} onClick={() => change(current, k as Message['status'])}>
                  {l}
                </Button>
              ))}
            <ConfirmDelete title="Xóa thư này?" onConfirm={() => void remove(current)}>
              <Button variant="ghost" className="danger" disabled={busy}>Xóa thư</Button>
            </ConfirmDelete>
          </div>
        </Sheet>
      )}
    </section>
  );
}
