import { useEffect, useRef, useState } from 'react';
import { dayAndTime, isDelivery, money, orderLabel, orderNo, when, type Order } from '../admin-data';
import { printPaper } from './paper';

type Printable = {
  id: string;
  number: number | null;
  tableNumber?: string | null;
  guests?: number | null;
  delivery?: boolean;
  /** For the driver: address, phone and what to collect. The kitchen's own tickets come without. */
  to?: string[];
  customer: string;
  note: string;
  createdAt: string;
  dueAt: string | null;
  items: { name: string; quantity: number; options: string[]; note: string }[];
};
/** What the owner's list knows about an order, reduced to what the kitchen and the driver need. */
export const ticketOf = (order: Order): Printable => ({
  ...order, customer: order.customer_name, createdAt: order.created_at, dueAt: order.due_at,
  to: isDelivery(order) ? [...order.address.split('\n'), order.phone, 'Thu ' + money(order.total_cents)].filter(Boolean) : undefined,
  items: order.items.map((x) => ({ name: x.name, quantity: x.quantity, note: x.note ?? '', options: (x.options ?? []).map((o) => o.name) })),
});

/** Prints tickets on whatever printer the device offers, laid out for an 80 mm roll. */
export function printTickets(orders: Printable[]) {
  const paper = document.createElement('section');
  for (const order of orders) {
    const ticket = document.createElement('article');
    const add = (tag: string, text: string, parent: HTMLElement = ticket) => {
      const node = document.createElement(tag);
      node.textContent = text;
      parent.append(node);
      return node;
    };
    add('h1', orderNo(order) + ' · ' + orderLabel(order));
    if (order.dueAt) add('h2', 'Xong lúc ' + when(order.dueAt));
    add('p', [order.customer, 'đặt ' + dayAndTime(order.createdAt)].filter(Boolean).join(' · '));
    const list = document.createElement('ul');
    ticket.append(list);
    for (const item of order.items) {
      const line = add('li', item.quantity + '× ' + item.name, list);
      if (item.options.length) add('small', item.options.join(', '), line);
      if (item.note) add('em', item.note, line);
    }
    if (order.note) add('em', 'Ghi chú: ' + order.note);
    order.to?.forEach((line, i) => add(i ? 'p' : 'h2', line));
    paper.append(ticket);
  }
  printPaper(paper);
}

const KEY = 'print-tickets';
const stored = () => {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
};
/** For the one device with the printer: a ticket comes out as soon as its order goes to the kitchen, whoever accepted it. */
export function useAutoPrint(orders: Order[], loaded: boolean) {
  const [on, setOn] = useState(stored);
  const known = useRef<Set<string> | null>(null);
  const cooking = orders.filter((o) => o.status === 'PREPARING').map((o) => o.id).join();
  useEffect(() => {
    if (!loaded) return;
    const ids = cooking ? cooking.split(',') : [];
    const fresh = known.current ? ids.filter((id) => !known.current!.has(id)) : [];
    known.current = new Set([...(known.current ?? []), ...ids]);
    if (on && fresh.length) printTickets(orders.filter((o) => fresh.includes(o.id)).map(ticketOf));
  }, [cooking, loaded, on]);
  const toggle = () => {
    setOn(!on);
    try {
      localStorage.setItem(KEY, on ? 'off' : 'on');
    } catch {
      /* private mode: the choice lasts until the page closes */
    }
  };
  return { on, toggle };
}
