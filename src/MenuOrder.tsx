import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { MotionConfig, Reorder, useDragControls } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Sheet } from '@/components/Sheet';
import { formError } from '@/lib/feedback';

type Dish = { id: string; name: string; category: string };

function Row({ id, name, first, last, step }: { id: string; name: string; first: boolean; last: boolean; step: (by: -1 | 1) => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={id} data-id={id} dragListener={false} dragControls={controls} whileDrag={{ scale: 1.02, boxShadow: '0 10px 28px rgb(43 27 21 / .22)' }}>
      {/* Touching the grip must not scroll the list; the rest of the row still does. */}
      <span className="ow-grip" aria-hidden onPointerDown={(e) => controls.start(e)}><GripVertical/></span>
      <b>{name}</b>
      <button type="button" aria-label={'Đưa ' + name + ' lên'} disabled={first} onClick={() => step(-1)}><ArrowUp/></button>
      <button type="button" aria-label={'Đưa ' + name + ' xuống'} disabled={last} onClick={() => step(1)}><ArrowDown/></button>
    </Reorder.Item>
  );
}

/** The order guests see: of the categories, or of the dishes in one of them. `save` rejects when the menu has changed meanwhile. */
export function MenuOrder({ categories, dishes, save, close }: {
  categories: string[];
  dishes: Dish[];
  save: (category: string, keys: string[]) => Promise<void>;
  close: () => void;
}) {
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState(false);
  const stored = category ? dishes.filter((x) => x.category === category).map((x) => x.id) : categories;
  const [keys, setKeys] = useState(stored);
  const names = new Map(dishes.map((x) => [x.id, x.name]));
  const list = useRef<HTMLUListElement>(null);
  const stepped = useRef<{ id: string; top: number } | null>(null);
  const changed = keys.join('\n') !== stored.join('\n');
  useEffect(() => setKeys(stored), [category, stored.join('\n')]);

  // A row moved with the arrows stays under the finger: the list scrolls along instead.
  const topOf = (id: string) => [...(list.current?.children ?? [])].find((x): x is HTMLElement => x instanceof HTMLElement && x.dataset.id === id)?.offsetTop ?? 0;
  const step = (at: number, by: -1 | 1) => {
    stepped.current = { id: keys[at], top: topOf(keys[at]) };
    const next = [...keys];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    setKeys(next);
  };
  useLayoutEffect(() => {
    if (!stepped.current) return;
    const { id, top } = stepped.current;
    stepped.current = null;
    list.current?.closest('.ow-sheet-body')?.scrollBy(0, topOf(id) - top);
  }, [keys]);

  const store = async () => {
    setBusy(true);
    try {
      await save(category, keys);
      toast.success('Đã lưu thứ tự.');
      return true;
    } catch (e) {
      formError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const open = async (next: string) => {
    if (!changed || await store()) setCategory(next);
  };
  return (
    <Sheet title="Sắp xếp thực đơn" description="Kéo tay nắm bên trái hoặc bấm mũi tên. Khách thấy đúng thứ tự này." close={close} className="ow-arrange">
      <Label className="ow-field">
        Đang sắp
        <NativeSelect value={category} disabled={busy} onChange={(e) => void open(e.target.value)}>
          <NativeSelectOption value="">Các danh mục</NativeSelectOption>
          {categories.map((name) => <NativeSelectOption key={name} value={name}>Món trong “{name}”</NativeSelectOption>)}
        </NativeSelect>
      </Label>
      {keys.length ? (
        <MotionConfig reducedMotion="user">
          <Reorder.Group ref={list} axis="y" values={keys} onReorder={setKeys} className="ow-sort" key={category}>
            {keys.map((id, i) => <Row key={id} id={id} name={category ? names.get(id) ?? id : id} first={!i} last={i === keys.length - 1} step={(by) => step(i, by)}/>)}
          </Reorder.Group>
        </MotionConfig>
      ) : <p className="ow-hint">Danh mục này chưa có món.</p>}
      {changed && <div className="ow-sort-save"><Button className="ow-wide" disabled={busy} onClick={() => void store()}>{busy ? 'Đang lưu…' : 'Lưu thứ tự'}</Button></div>}
    </Sheet>
  );
}
