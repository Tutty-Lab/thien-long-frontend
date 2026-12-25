export type OrderItem = {
  name: string;
  quantity: number;
  unitCents: number;
  note?: string;
  options?: { id: string; name: string; price_cents: number }[];
};
export type Order = {
  id: string;
  /** Counts up through the day; orders from before this existed have none. */
  number: number | null;
  customer_name: string;
  tableNumber?: string | null;
  /** The dishes are for a booked table with this many guests. */
  guests?: number | null;
  phone: string;
  address: string;
  note: string;
  status: string;
  total_cents: number;
  discount_cents: number;
  /** The offer behind the discount, while it exists. */
  promotion?: string | null;
  created_at: string;
  /** The pickup time the guest asked for; null means as soon as possible. */
  requested_at: string | null;
  accepted_at: string | null;
  /** When the shop promised it would be ready. */
  due_at: string | null;
  cancel_reason: string;
  /** Set when the shop brings the order: the fee, how long the driver needs, and when they left. */
  delivery_fee_cents?: number | null;
  delivery_minutes?: number;
  left_at?: string | null;
  items: OrderItem[];
};

export const statusLabels: Record<string, string> = {
  NEW: 'Chờ xác nhận',
  PREPARING: 'Đang chuẩn bị',
  READY: 'Sẵn sàng lấy',
  DONE: 'Đã lấy',
  CANCELLED: 'Đã hủy',
};
/** Ready-made reasons for refusing. They are stored as codes, so the guest reads them in their own language. */
export const refusals: Record<string, string> = {
  'sold-out': 'Hết món',
  busy: 'Quá đông',
  closing: 'Sắp đóng cửa',
};
/** Nobody answered in time, so the shop's settings gave up on the order. */
export const MISSED = 'no-answer';
export const refusalText = (reason: string) => (reason === MISSED ? 'Không ai nhận' : reason === 'booking' ? 'Bàn đã hủy' : refusals[reason] ?? reason);

export const money = (cents: number) => (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
export const orderNo = (order: { id: string; number: number | null }) => '#' + (order.number ?? order.id.slice(0, 8));
type Way = { tableNumber?: string | null; guests?: number | null; delivery?: boolean; delivery_fee_cents?: number | null };
/** The kitchen's tickets only say that an order is taken to the guest, not where to or for how much. */
export const isDelivery = (order: Way) => order.delivery ?? typeof order.delivery_fee_cents === 'number';
export const orderLabel = (order: Way) =>
  isDelivery(order) ? 'Giao tận nơi' : order.tableNumber ? 'Bàn ' + order.tableNumber : order.guests ? 'Bàn đặt · ' + order.guests + ' khách' : 'Tự đến lấy';
/** Where an order stands, in the words for how the guest gets it. */
export const statusText = (order: Way & { status: string; left_at?: string | null }) =>
  isDelivery(order) && order.status === 'READY' ? (order.left_at ? 'Đang giao' : 'Chờ đi giao')
    : isDelivery(order) && order.status === 'DONE' ? 'Đã giao' : statusLabels[order.status];
/** When the driver reaches the guest, once the food has a time. */
export const arrivesAt = (order: Pick<Order, 'due_at' | 'left_at' | 'delivery_minutes'>) => {
  const from = order.left_at ?? order.due_at;
  return from && new Date(Date.parse(from) + (order.delivery_minutes ?? 0) * 60_000).toISOString();
};
export const dishCount = (order: { items: { quantity: number }[] }) =>
  order.items.reduce((sum, item) => sum + item.quantity, 0);

// Every time on these pages is the shop's: Europe/Berlin, whatever the phone is set to.
const zone = { timeZone: 'Europe/Berlin' } as const;
export const dayOf = (at: string | number | Date) => new Date(at).toLocaleDateString('sv-SE', zone);
export const clock = (at: string | number | Date) =>
  new Date(at).toLocaleTimeString('de-DE', { ...zone, hour: '2-digit', minute: '2-digit' });
export const dayAndTime = (at: string | number | Date) =>
  new Date(at).toLocaleString('de-DE', { ...zone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
/** "18:30" today, "26.12., 18:30" on any other day. */
export const when = (at: string, now = Date.now()) => (dayOf(at) === dayOf(now) ? clock(at) : dayAndTime(at));
/** "8 phút", "3 giờ", "2 ngày". */
export const span = (minutes: number) =>
  minutes < 60 ? Math.floor(minutes) + ' phút' : minutes < 1440 ? Math.floor(minutes / 60) + ' giờ' : Math.floor(minutes / 1440) + ' ngày';
export function ago(at: string, now: number) {
  const minutes = Math.floor((now - Date.parse(at)) / 60_000);
  return minutes < 1 ? 'vừa xong' : span(minutes);
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const sample = (order: Partial<Order> & Pick<Order, 'id' | 'number' | 'status' | 'items'>): Order => ({
  customer_name: 'Khách minh họa',
  phone: '—',
  address: '',
  note: '',
  total_cents: order.items.reduce((sum, x) => sum + x.quantity * x.unitCents, 0),
  discount_cents: 0,
  created_at: minutesAgo(2),
  requested_at: null,
  accepted_at: null,
  due_at: null,
  cancel_reason: '',
  ...order,
});
export const previewOrders: Order[] = [
  sample({ id: 'demo9086', number: 6, status: 'NEW', customer_name: 'Lan', note: 'Cho xin thêm đũa.', items: [
    { name: 'Phở bò tái lăn đặc biệt', quantity: 2, unitCents: 1250, note: 'Không hành', options: [{ id: 'a', name: 'Tô lớn', price_cents: 100 }] },
    { name: 'Nem cua bể giòn rụm (2 cuốn)', quantity: 1, unitCents: 850 },
  ] }),
  sample({ id: 'demo9085', number: 5, status: 'NEW', customer_name: '', tableNumber: '4', created_at: minutesAgo(7), items: [
    { name: 'Bún chả nướng than hoa', quantity: 1, unitCents: 1090 },
  ] }),
  sample({ id: 'demo9084', number: 4, status: 'PREPARING', customer_name: 'Minh', created_at: minutesAgo(18), accepted_at: minutesAgo(17), due_at: minutesAgo(-6), items: [
    { name: 'Cơm gà tay cầm Hội An', quantity: 2, unitCents: 1190, note: 'Ít cay' },
    { name: 'Trà sen long nhãn', quantity: 2, unitCents: 390 },
  ] }),
  sample({ id: 'demo9087', number: 7, status: 'READY', customer_name: 'Hoa', phone: '0170 0000000', address: 'Musterweg 3\n12345 Musterstadt\n2. OG', delivery_fee_cents: 200, delivery_minutes: 15, total_cents: 2700,
    created_at: minutesAgo(32), accepted_at: minutesAgo(31), due_at: minutesAgo(3), items: [
      { name: 'Phở bò tái lăn đặc biệt', quantity: 2, unitCents: 1250 },
    ] }),
  sample({ id: 'demo9083', number: 3, status: 'READY', customer_name: 'Schneider', created_at: minutesAgo(40), accepted_at: minutesAgo(39), due_at: minutesAgo(12), items: [
    { name: 'Chè khúc bạch hạt chia', quantity: 3, unitCents: 450 },
  ] }),
  sample({ id: 'demo9082', number: 2, status: 'DONE', customer_name: 'Weber', created_at: minutesAgo(95), accepted_at: minutesAgo(94), due_at: minutesAgo(70), items: [
    { name: 'Bún chả nướng than hoa', quantity: 1, unitCents: 1090 },
  ] }),
  sample({ id: 'demo9081', number: 1, status: 'CANCELLED', customer_name: 'Becker', created_at: minutesAgo(130), cancel_reason: 'sold-out', items: [
    { name: 'Nem cua bể giòn rụm (2 cuốn)', quantity: 2, unitCents: 850 },
  ] }),
];
