import {Badge} from '@/components/ui/badge';
import { EmptyList } from '@/components/EmptyList';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useState } from 'react';
import { api, berlinTime, useAction, useResource } from './Studio';
import type { Message } from './domain/forms-contract';
const labels = { new: 'Chưa đọc', read: 'Đã đọc', archived: 'Lưu trữ' };
export function Inbox({ preview, onChange }: { preview: boolean; onChange: () => void }) {
  const { data, set, loading, refresh } = useResource<Message[]>(
    'admin-forms',
    preview,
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
      set(data.map((x) => (x === m ? { ...m, status } : x)));
    }, '');
  return (
    <section className="studio">
      <div className="studio-row">
        <h1>Hộp thư liên hệ</h1>
        <Button variant="outline" onClick={refresh}>Cập nhật</Button>
      </div>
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
      <div className="split">
        <Card className="panel">
          {!list.length && <EmptyList loading={loading}>Không có thư</EmptyList>}
          {list.map((m) => (
            <Button variant="outline"
              key={m.id}
              className="item"
              aria-pressed={m.id === id}
              onClick={() => {
                open(m.id);
                if (m.status === 'new') void change(m, 'read');
              }}
            >
              {m.name}
              <small>{berlinTime(m.created_at)}</small>
            </Button>
          ))}
        </Card>
        <Card className="panel">
          {current ? (
            <>
              <div className="studio-row">
                <h2>{current.name}</h2>
                <Badge variant="secondary" className="whitespace-normal">{labels[current.status]}</Badge>
              </div>
              <small>{berlinTime(current.created_at)} · Berlin</small>
              <p style={{ whiteSpace: 'pre-wrap' }}>{current.message}</p>
              <div className="tools">
                {current.email && (
                  <Button asChild variant="outline"><a href={'mailto:' + current.email}>
                    {current.email}
                  </a></Button>
                )}
                {current.phone && (
                  <Button asChild variant="outline"><a href={'tel:' + current.phone}>
                    {current.phone}
                  </a></Button>
                )}
              </div>
              <div className="tools">
                {Object.entries(labels)
                  .filter(([k]) => k !== current.status)
                  .map(([k, l]) => (
                    <Button variant="outline" key={k} disabled={busy} onClick={() => change(current, k as Message['status'])}>
                      {l}
                    </Button>
                  ))}
              </div>
            </>
          ) : (
            <EmptyList>Chọn thư để xem nội dung</EmptyList>
          )}
        </Card>
      </div>
    </section>
  );
}
