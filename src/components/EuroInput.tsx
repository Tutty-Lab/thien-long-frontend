import { useState, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';

const written = (cents: number) => (cents ? (cents / 100).toFixed(cents % 100 ? 2 : 0).replace('.', ',') : '');

/** An amount in euros, typed with a comma or a point. Nothing typed is 0. */
export function EuroInput({ cents, change, ...rest }: { cents: number; change: (cents: number) => void } & Omit<ComponentProps<'input'>, 'value' | 'onChange'>) {
  const [text, setText] = useState(written(cents));
  return (
    <Input inputMode="decimal" autoComplete="off" {...rest} value={text}
      onChange={(e) => {
        const next = e.target.value.replace(/[€\s]/g, '');
        if (!/^\d{0,5}([.,]\d{0,2})?$/.test(next)) return;
        setText(next);
        change(Math.round(Number(next.replace(',', '.')) * 100) || 0);
      }}/>
  );
}
