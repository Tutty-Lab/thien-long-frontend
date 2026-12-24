// Orders placed from this browser, so a guest can see them on /konto/ without an account.
// Only ids/summaries are kept locally; live status comes from the public `order` endpoint.
import {tenantKey} from './tenant';

export type MyOrder = {id: string; number?: number; total: number; at: number; items: {name: string; quantity: number; options?: string[]}[]};

const KEY = tenantKey('tl_my_orders');
const MAX = 30;

export function readMyOrders(): MyOrder[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((o): o is MyOrder => !!o && typeof o.id === 'string' && typeof o.total === 'number');
  } catch {
    return [];
  }
}

export function addMyOrder(order: MyOrder): void {
  try {
    const list = [order, ...readMyOrders().filter(o => o.id !== order.id)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* localStorage unavailable (private mode, quota) — ordering still works, history just won't persist. */
  }
}
