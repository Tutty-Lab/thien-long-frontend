/** What the API answers to a new order, and what the confirmation shows of it. */
export type OrderReceipt = {
  id: string;
  total: number;
  /** The number the shop calls out; it starts again every day. */
  number?: number;
  discount?: number;
  /** The name of the offer behind the discount. */
  promotion?: string;
  status?: string;
  dueAt?: string | null;
  requestedAt?: string | null;
  tableNumber?: string;
  /** The dishes are for a booked table with this many guests. */
  guests?: number;
  /** Brought by the shop: the address line by line, the fee, and how long the driver needs. */
  delivery?: {address: string[]; feeCents: number; minutes: number};
  items?: {key: string; name: string; quantity: number; options: string[]; note?: string; total?: number; thumb?: {src: string; logo: boolean} | null}[];
  customer?: {name: string; phone: string; note: string};
};

export function parseOrderReceipt(value: unknown): OrderReceipt {
  if (!value || typeof value !== 'object') throw new Error('Invalid order receipt');
  const {id, total, number, discount, promotion, status, dueAt} = value as Record<string, unknown>;
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || typeof total !== 'number' || !Number.isFinite(total) || total < 0)
    throw new Error('Invalid order receipt');
  return {
    id, total,
    ...(typeof number === 'number' ? {number} : {}),
    ...(typeof discount === 'number' ? {discount} : {}),
    ...(typeof promotion === 'string' ? {promotion} : {}),
    ...(typeof status === 'string' ? {status} : {}),
    ...(typeof dueAt === 'string' ? {dueAt} : {}),
  };
}
