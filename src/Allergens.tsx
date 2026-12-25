import { useEffect, useState } from 'react';
import { CircleCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchField } from '@/components/SearchField';
import { Sheet } from '@/components/Sheet';
import { ADDITIVES, additiveText, ALLERGENS, allergenText, CEREALS, NUTS } from '@/lib/allergens';
import { api } from '@/lib/api';
import { formError } from '@/lib/feedback';
import seed from './data/preview-menu.json';

/** What the shop states about a dish: null while it has said nothing, an empty list when there is nothing to declare. */
type Stated = string[] | null;
type Dish = { id: string; name: string; category: string; description: string; hidden?: boolean; allergens?: Stated; optionGroupIds?: string[] };

const PAGE = 40;
const { wheat, ...cereals } = CEREALS;
const sections = [
  ['Chất gây dị ứng', { wheat, ...ALLERGENS }],
  ['Hạt cây', NUTS],
  ['Ngũ cốc khác có gluten', cereals],
  ['Phụ gia', ADDITIVES],
] as const;
const folded = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');

/** One line for the owner: "Gluten (lúa mì), đậu nành · chất bảo quản". */
export const statedText = (codes: string[]) => {
  const text = [allergenText(codes, 'vi'), additiveText(codes, 'vi')].filter(Boolean).join(' · ');
  return text ? text[0].toUpperCase() + text.slice(1) : 'Không có chất nào';
};

/** The list to tick, for one dish or for many. `verb` says whether the button stores it or only hands it back to a form. */
export function AllergenSheet({ title, about, value, options = false, differ = false, verb = 'Lưu', save, close }: {
  title: string;
  about?: string;
  value: Stated;
  options?: boolean;
  differ?: boolean;
  verb?: string;
  save: (codes: Stated) => Promise<unknown> | void;
  close: () => void;
}) {
  const [codes, setCodes] = useState<string[]>(value ?? []);
  const [busy, setBusy] = useState(false);
  const finish = async (next: Stated) => {
    setBusy(true);
    await save(next);
    setBusy(false);
  };
  return (
    <Sheet title={title} description={about} close={close}>
      {differ && <p className="ow-note">Các món này đang khai khác nhau. {verb} sẽ thay tất cả.</p>}
      <p className="ow-tip">Tính cả gia vị: nước mắm (cá), nước tương (đậu nành, thường có lúa mì), dầu hào (mực sò ốc).{options && ' Tính cả các lựa chọn thêm của món.'} Tên nhỏ là chữ in trên bao bì.</p>
      {sections.map(([name, words]) => (
        <section className="ow-picks" key={name} role="group" aria-label={name}>
          <h3>{name}</h3>
          {Object.entries(words).map(([code, { vi, de }]) => (
            <button type="button" key={code} data-code={code} aria-pressed={codes.includes(code)}
              onClick={() => setCodes(codes.includes(code) ? codes.filter((x) => x !== code) : [...codes, code])}>
              <b>{vi}</b><small lang="de">{de}</small>
            </button>
          ))}
        </section>
      ))}
      {value && <Button variant="ghost" className="ow-wide" disabled={busy} onClick={() => void finish(null)}>Chưa chắc, chuyển về “chưa khai”</Button>}
      <div className="ow-sort-save">
        {codes.length > 0 && <p className="ow-tip">{statedText(codes)}</p>}
        <Button className="ow-wide" disabled={busy} onClick={() => void finish(codes)}>
          {busy ? 'Đang lưu…' : !codes.length ? verb + ': không có chất nào' : !allergenText(codes, 'vi') ? verb + ': không có chất gây dị ứng' : verb}
        </Button>
      </div>
    </Sheet>
  );
}

/** Works through the menu: tick the dishes that contain the same things, then state them in one go. */
export function Allergens({ preview }: { preview: boolean }) {
  const [dishes, setDishes] = useState<Dish[] | null>(
    preview ? seed.map((x, i): Dish => ({ ...x, allergens: i === 1 ? ['wheat', 'crustaceans', 'eggs'] : null })) : null,
  );
  const [tab, setTab] = useState<'open' | 'done'>('open');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [picked, setPicked] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (preview) return;
    let live = true;
    api<Dish[]>('admin-menu')
      .then((all) => { if (live) setDishes(all.filter((x) => !x.hidden)); })
      .catch((e: Error) => { if (live) { formError(e.message); setDishes([]); } });
    return () => { live = false; };
  }, [preview]);

  if (!dishes) return <Skeleton role="status" aria-label="Đang tải thực đơn" className="h-64 rounded-2xl"/>;
  const list = dishes.filter((x) => !x.allergens === (tab === 'open'));
  const done = dishes.filter((x) => x.allergens).length;
  const categories = [...new Set(list.map((x) => x.category))];
  const active = categories.includes(category) ? category : ''; // the last dish of a category has just been stated
  const term = folded(query.trim());
  const found = list.filter((x) => (!active || x.category === active) && folded(x.name + ' ' + x.description).includes(term));
  const chosen = dishes.filter((x) => picked.includes(x.id));
  const all = found.length > 0 && found.every((x) => picked.includes(x.id));
  const texts = new Set(chosen.map((x) => (x.allergens ? statedText(x.allergens) : '')));

  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const toggleAll = () => {
    const ids = found.map((x) => x.id);
    setPicked(all ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])]);
  };
  const store = async (allergens: Stated) => {
    try {
      if (!preview) await api('admin-allergens', 'PUT', { ids: picked, allergens });
      setDishes(dishes.map((x) => (picked.includes(x.id) ? { ...x, allergens } : x)));
      toast.success(allergens ? 'Đã khai ' + picked.length + ' món.' : 'Đã chuyển ' + picked.length + ' món về chưa khai.');
      setPicked([]);
      setEditing(false);
    } catch (e) {
      formError((e as Error).message);
    }
  };
  return (
    <div className="ow-soldout">
      <div className="ow-page-title"><h1>Dị ứng & phụ gia</h1><p>Khách thấy khi mở món. Theo luật Đức, khách phải biết trước khi mua.</p></div>
      <Tabs className="ow-tabs" value={tab} onValueChange={(v) => { setTab(v as typeof tab); setPicked([]); setShown(PAGE); }}>
        <TabsList aria-label="Món đã khai hay chưa">
          <TabsTrigger value="open">Chưa khai <b>{dishes.length - done}</b></TabsTrigger>
          <TabsTrigger value="done">Đã khai <b>{done}</b></TabsTrigger>
        </TabsList>
      </Tabs>
      {!list.length ? (
        <p className="ow-all-done">{tab === 'done' ? 'Chưa có món nào được khai.' : dishes.length ? <><CircleCheck aria-hidden/>Tất cả món đã khai.</> : 'Thực đơn chưa có món.'}</p>
      ) : (
        <>
          <SearchField className="ow-search" placeholder="Tìm món hoặc thành phần" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}/>
          <div className="ow-scroll-chips" role="group" aria-label="Danh mục">
            {categories.map((name) => <button type="button" key={name} aria-pressed={active === name} onClick={() => { setCategory(active === name ? '' : name); setShown(PAGE); }}>{name}</button>)}
          </div>
          {found.length > 0 && (
            <div className="ow-list">
              {/* No whole menu has the same things in it: choose a category or search first. */}
              {(active || term || found.length <= PAGE) && <Button variant="ghost" size="sm" onClick={toggleAll}>{all ? 'Bỏ chọn ' : 'Chọn cả '}{found.length} món</Button>}
              <ul className="ow-switches">
                {found.slice(0, shown).map((x) => (
                  <li key={x.id}>
                    <label>
                      <Checkbox aria-label={x.name} checked={picked.includes(x.id)} onCheckedChange={() => toggle(x.id)}/>
                      <span><b>{x.name}</b><small>{x.allergens ? statedText(x.allergens) : x.description || x.category}</small></span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!found.length && <p className="ow-hint">Không có món nào khớp.</p>}
          {found.length > shown && <Button variant="outline" className="ow-wide" onClick={() => setShown(shown + PAGE)}>Xem thêm ({found.length - shown} món)</Button>}
        </>
      )}
      {picked.length > 0 && (
        <div className="ow-save ow-picked">
          <Button variant="outline" onClick={() => setPicked([])}>Bỏ chọn</Button>
          <Button onClick={() => setEditing(true)}>{tab === 'open' ? 'Khai ' : 'Sửa '}{picked.length} món</Button>
        </div>
      )}
      {editing && (
        <AllergenSheet title={chosen.length === 1 ? chosen[0].name : chosen.length + ' món'}
          about={chosen.length === 1 ? chosen[0].description : chosen.slice(0, 3).map((x) => x.name).join(', ') + (chosen.length > 3 ? ' và ' + (chosen.length - 3) + ' món khác' : '')}
          value={texts.size === 1 ? chosen[0].allergens ?? null : null} differ={texts.size > 1}
          options={chosen.some((x) => x.optionGroupIds?.length)} save={store} close={() => setEditing(false)}/>
      )}
    </div>
  );
}
