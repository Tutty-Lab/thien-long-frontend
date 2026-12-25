import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchField } from '@/components/SearchField';
import { Sheet } from '@/components/Sheet';
import { formError } from '@/lib/feedback';
import { api } from '@/lib/api';
import type { OptionGroup } from './domain/options';
import { dayOf } from './admin-data';
import seed from './data/preview-menu.json';

type Row = {
  kind: 'item' | 'option';
  id: string;
  name: string;
  /** Where to find it: the category of a dish, the dishes of an option. */
  of: string[];
  categories: string[];
  available: boolean;
  backAt: string | null;
};
type Item = { id: string; name: string; category: string; available: boolean; hidden?: boolean; back_at: string | null; optionGroupIds?: string[] };

const PAGE = 40;
const DAY = 86_400_000;
const folded = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');
const nextDay = () => new Date(Date.parse(dayOf(Date.now())) + DAY).toISOString().slice(0, 10);
const dayLabel = (day: string) => day.slice(8, 10) + '.' + day.slice(5, 7) + '.';
const status = (row: Row) => (row.backAt ? 'Hết đến ' + dayLabel(dayOf(row.backAt)) : 'Hết, chưa biết khi nào có');
const place = ({ of }: Row) => (of.length > 2 ? of.slice(0, 2).join(', ') + ' và ' + (of.length - 2) + ' món khác' : of.join(', '));

function rowsOf(items: Item[], groups: OptionGroup[]): Row[] {
  const offered = items.filter((x) => !x.hidden);
  return [
    ...offered.map((x): Row => ({ kind: 'item', id: x.id, name: x.name, of: [x.category], categories: [x.category], available: x.available, backAt: x.back_at })),
    ...groups.flatMap((g) => {
      // Many dishes have a "0.2l", so an option only makes sense together with its dish.
      const dishes = offered.filter((x) => x.optionGroupIds?.includes(g.id));
      if (!dishes.length) return [];
      const of = dishes.map((x) => x.name), categories = dishes.map((x) => x.category);
      return g.options.map((o): Row => ({ kind: 'option', id: o.id, name: o.name, of, categories, available: !o.soldOut, backAt: o.backAt ?? null }));
    }),
  ];
}

function EndSheet({ row, save, close }: { row: Row; save: (until: string | null) => Promise<void>; close: () => void }) {
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const choose = async (until: string | null) => {
    setBusy(true);
    await save(until);
    setBusy(false);
    close();
  };
  return (
    <Sheet title={'Hết ' + row.name} description="Khách vẫn thấy món, có ghi “hết” và không đặt được." close={close}>
      <div className="ow-choices">
        <Button disabled={busy} onClick={() => void choose(nextDay())}>Hết hôm nay, mai có lại</Button>
        <Button variant="outline" disabled={busy} onClick={() => void choose(null)}>Đến khi tôi bật lại</Button>
      </div>
      <Label className="ow-field">
        Hoặc có lại từ ngày
        <Input type="date" min={nextDay()} value={date} onChange={(e) => setDate(e.target.value)}/>
      </Label>
      {date > dayOf(Date.now()) && <Button className="ow-wide" disabled={busy} onClick={() => void choose(date)}>Có lại từ {dayLabel(date)}</Button>}
    </Sheet>
  );
}

/** One switch per dish: what ran out today, and when it is back. */
export function SoldOut({ preview }: { preview: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(
    preview ? rowsOf(seed.map((x, i) => ({ ...x, available: i !== 1, back_at: null })), []) : null,
  );
  const [kind, setKind] = useState<Row['kind']>('item');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [ending, setEnding] = useState<Row | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (preview) return;
    let live = true;
    Promise.all([api<Item[]>('admin-menu'), api<OptionGroup[]>('admin-option-groups')])
      .then(([items, groups]) => {
        if (live) setRows(rowsOf(items, groups));
      })
      .catch((e: Error) => { if (live) { formError(e.message); setRows([]); } });
    return () => { live = false; };
  }, [preview]);

  const list = useMemo(() => (rows ?? []).filter((x) => x.kind === kind), [rows, kind]);
  const categories = useMemo(() => [...new Set(list.flatMap((x) => x.categories))], [list]);
  const out = list.filter((x) => !x.available);
  const term = folded(query.trim());
  const found = list.filter((x) => x.available && (!category || x.categories.includes(category)) && folded(x.name + ' ' + x.of.join(' ')).includes(term));

  const save = async (row: Row, available: boolean, until: string | null = null) => {
    if (busy) return;
    setBusy(row.id);
    try {
      if (!preview) await api('admin-menu', 'PATCH', { kind: row.kind, id: row.id, available, until });
      setRows((rows ?? []).map((x) => (x.kind === row.kind && x.id === row.id ? { ...x, available, backAt: until && until + 'T12:00:00Z' } : x)));
      toast.success(available ? row.name + ' đã bán lại' : row.name + ' đã báo hết');
    } catch (e) {
      formError((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  const line = (row: Row) => (
    <li key={row.kind + row.id} className={row.available ? undefined : 'out'}>
      <label>
        <span><b>{row.name}</b><small>{row.available ? place(row) : row.kind === 'option' ? place(row) + ' · ' + status(row) : status(row)}</small></span>
        <Switch aria-label={'Còn ' + row.name + (row.kind === 'option' ? ', ' + place(row) : '')} checked={row.available} disabled={busy === row.id}
          onCheckedChange={(on) => { if (on) void save(row, true); else setEnding(row); }}/>
      </label>
    </li>
  );
  const pick = (next: string) => { setCategory(next === category ? '' : next); setShown(PAGE); };
  return (
    <div className="ow-soldout">
      <div className="ow-page-title"><h1>Hết món</h1><p>Gạt tắt món vừa hết. Khách thấy ngay.</p></div>
      <Tabs className="ow-tabs" value={kind} onValueChange={(v) => { setKind(v as Row['kind']); setCategory(''); setShown(PAGE); }}>
        <TabsList aria-label="Món hay lựa chọn">
          <TabsTrigger value="item">Món ăn</TabsTrigger>
          <TabsTrigger value="option">Lựa chọn thêm</TabsTrigger>
        </TabsList>
      </Tabs>
      {!rows ? <Skeleton role="status" aria-label="Đang tải thực đơn" className="h-64 rounded-2xl"/> : (
        <>
          {out.length > 0 && <section><h2>Đang hết <b>{out.length}</b></h2><ul className="ow-switches">{out.map(line)}</ul></section>}
          <SearchField className="ow-search" placeholder="Tìm món" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}/>
          <div className="ow-scroll-chips" role="group" aria-label="Danh mục">
            {categories.map((name) => <button type="button" key={name} aria-pressed={category === name} onClick={() => pick(name)}>{name}</button>)}
          </div>
          <ul className="ow-switches">{found.slice(0, shown).map(line)}</ul>
          {!found.length && <p className="ow-hint">Không có món nào khớp.</p>}
          {found.length > shown && <Button variant="outline" className="ow-wide" onClick={() => setShown(shown + PAGE)}>Xem thêm ({found.length - shown} món)</Button>}
        </>
      )}
      {ending && <EndSheet row={ending} save={(until) => save(ending, false, until)} close={() => setEnding(null)}/>}
    </div>
  );
}
