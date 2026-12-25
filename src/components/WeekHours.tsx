import { useState } from 'react';
import { ChevronRight, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/Sheet';

export type Windows = [from: string, to: string][];
const WEEK = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];

/** Opening hours, Monday first. One row per day; a tap opens the day, because times need more room than a row has. */
export function WeekHours({ schedule, change }: { schedule: Windows[]; change: (next: Windows[]) => void }) {
  const [day, setDay] = useState<number | null>(null);
  const set = (windows: Windows) => change(schedule.map((w, i) => (i === day ? windows : w)));
  const open = day === null ? null : schedule[day];
  const wrong = open?.some(([from, to]) => !from || !to || from >= to);
  return (
    <>
      <ul className="ow-hours">
        {WEEK.map((name, i) => (
          <li key={name}>
            <button type="button" onClick={() => setDay(i)}>
              <b>{name}</b>
              <span className={schedule[i].length ? undefined : 'none'}>{schedule[i].map((w) => w.join('–')).join(', ') || 'Nghỉ'}</span>
              <ChevronRight aria-hidden/>
            </button>
          </li>
        ))}
      </ul>
      {open && day !== null && (
        <Sheet title={WEEK[day]} description="Giờ Đức. Có thể chia thành nhiều khung, ví dụ trưa và tối." close={() => setDay(null)}>
          {open.map((win, i) => (
            <div className="ow-window" key={i}>
              {([0, 1] as const).map((end) => (
                <Input key={end} type="time" aria-label={end ? 'Đến' : 'Từ'} value={win[end]}
                  onChange={(e) => set(open.map((w, k): Windows[number] => (k !== i ? w : end ? [w[0], e.target.value] : [e.target.value, w[1]])))}/>
              ))}
              <Button type="button" variant="ghost" size="icon" aria-label="Xóa khung giờ" onClick={() => set(open.filter((_, k) => k !== i))}><X/></Button>
            </div>
          ))}
          {!open.length && <p className="ow-note">Ngày này đang để nghỉ.</p>}
          {wrong && <p className="ow-hint warn" role="alert">Giờ kết thúc phải sau giờ bắt đầu.</p>}
          {open.length < 4 && (
            <Button type="button" variant="outline" className="ow-wide" onClick={() => set([...open, open.length ? ['17:00', '22:00'] : ['11:00', '15:00']])}><Plus/>Thêm khung giờ</Button>
          )}
          <Button type="button" className="ow-wide" disabled={wrong} onClick={() => setDay(null)}>Xong</Button>
          <Button type="button" variant="ghost" disabled={wrong} onClick={() => { change(schedule.map(() => open.map((w): Windows[number] => [...w]))); setDay(null); }}>Dùng giờ này cho cả tuần</Button>
        </Sheet>
      )}
    </>
  );
}
