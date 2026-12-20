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
        <button onClick={refresh}>Cập nhật</button>
      </div>
      <div className="tools">
        {Object.entries(labels).map(([k, l]) => (
          <button
            key={k}
            aria-pressed={k === filter}
            onClick={() => {
              choose(k);
              open('');
            }}
          >
            {l} · {data.filter((x) => x.status === k).length}
          </button>
        ))}
      </div>
      <div className="split">
        <div className="panel">
          {!list.length && <p className="empty">{loading ? 'Đang tải…' : 'Không có thư'}</p>}
          {list.map((m) => (
            <button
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
            </button>
          ))}
        </div>
        <div className="panel">
          {current ? (
            <>
              <div className="studio-row">
                <h2>{current.name}</h2>
                <span className="pill">{labels[current.status]}</span>
              </div>
              <small>{berlinTime(current.created_at)} · Berlin</small>
              <p style={{ whiteSpace: 'pre-wrap' }}>{current.message}</p>
              <div className="tools">
                {current.email && (
                  <a className="btn" href={'mailto:' + current.email}>
                    {current.email}
                  </a>
                )}
                {current.phone && (
                  <a className="btn" href={'tel:' + current.phone}>
                    {current.phone}
                  </a>
                )}
              </div>
              <div className="tools">
                {Object.entries(labels)
                  .filter(([k]) => k !== current.status)
                  .map(([k, l]) => (
                    <button key={k} disabled={busy} onClick={() => change(current, k as Message['status'])}>
                      {l}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <p className="empty">Chọn thư để xem nội dung</p>
          )}
        </div>
      </div>
    </section>
  );
}
