// What became of an order, live: waiting for the shop, being made, ready, handed over or refused.
import {useEffect, useState} from 'react';
import {Bike, ChefHat, CircleCheck, Clock3, PackageCheck, XCircle} from 'lucide-react';
import {clockTime, moment, type Lang} from './lib/guest-time';
import {phoneHref} from './lib/shop';
import {apiUrl} from './lib/tenant';

/** The `order` action. */
export type LiveOrder = {
  id: string; number: number | null; status: string; totalCents: number; discountCents: number; tableNumber: string | null;
  /** Set when the dishes are for a booked table. */
  guests?: number | null;
  /** Set when the shop brings it: the fee, how long the driver needs, and when they left. */
  deliveryFeeCents?: number; deliveryMinutes?: number; leftAt?: string | null;
  createdAt: string; requestedAt: string | null; dueAt: string | null; cancelReason: string;
  items: {name: string; quantity: number; options: string[]}[];
};
export const isOver = (status: string) => status === 'DONE' || status === 'CANCELLED';

/** Orders by id, asked for again until each of them is finished. Null for one the shop does not know. */
export function useOrders(ids: string[], every = 15_000): Record<string, LiveOrder | null> {
  const [orders, setOrders] = useState<Record<string, LiveOrder | null>>({});
  const key = ids.join();
  useEffect(() => {
    let current = true;
    let open = key ? key.split(',') : [];
    const load = async () => {
      if (!open.length) return;
      const answers = await Promise.all(open.map(async id => {
        const response = await fetch(apiUrl('order&id=' + encodeURIComponent(id))).catch(() => null);
        if (response?.status === 404) return [id, null] as const;
        const order = response?.ok ? await response.json().catch(() => null) as LiveOrder | null : null;
        return order && [id, order] as const;
      }));
      if (!current) return;
      const known = answers.filter(answer => !!answer);
      open = open.filter(id => !known.some(([done, order]) => done === id && (!order || isOver(order.status))));
      if (known.length) setOrders(previous => ({...previous, ...Object.fromEntries(known)}));
    };
    void load();
    const timer = setInterval(() => void load(), every);
    const wake = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', wake);
    return () => { current = false; clearInterval(timer); document.removeEventListener('visibilitychange', wake); };
  }, [key, every]);
  return orders;
}

type Said = {title: string; text: string};
type Copy = {
  waiting: Said; accepted: (at: string) => Said; table: Said; booked: Said; waitingBooked: string; ready: Said; readyTable: Said; coming: (at: string) => Said; packed: Said; onTheWay: (at: string) => Said; done: Said; refused: string; cancelled: string;
  reasons: Record<string, string>; noReason: string; call: string; requested: string;
};
const COPY: Record<Lang, Copy> = {
  de: {
    waiting: {title: 'Warten auf Bestätigung', text: 'Das Restaurant bestätigt deine Bestellung gleich. Du siehst es hier.'},
    accepted: at => ({title: at ? `Fertig: ${at}` : 'Wird zubereitet', text: 'Das Restaurant hat deine Bestellung angenommen.'}),
    table: {title: 'Wird zubereitet', text: 'Wir bringen dir alles an den Tisch.'},
    booked: {title: 'Tisch und Essen sind bestätigt', text: 'Wir bereiten alles zu deiner Reservierung vor.'}, waitingBooked: 'Das Restaurant bestätigt Tisch und Essen zusammen. Du siehst es hier.',
    ready: {title: 'Abholbereit', text: 'Deine Bestellung ist fertig. Du kannst sie jetzt abholen.'},
    readyTable: {title: 'Fertig', text: 'Deine Bestellung kommt gleich an den Tisch.'},
    coming: at => ({title: at ? `Bei dir: etwa ${at}` : 'Wird zubereitet', text: 'Das Restaurant hat deine Bestellung angenommen und bringt sie dir.'}),
    packed: {title: 'Fertig gekocht', text: 'Deine Bestellung macht sich gleich auf den Weg zu dir.'},
    onTheWay: at => ({title: 'Unterwegs zu dir', text: `Ankunft etwa ${at}. Bitte halte das Bargeld bereit.`}),
    done: {title: 'Abgeschlossen', text: 'Guten Appetit!'},
    refused: 'Leider nicht angenommen', cancelled: 'Storniert',
    reasons: {'sold-out': 'Ein Gericht ist leider ausverkauft.', busy: 'In der Küche ist gerade zu viel los.', closing: 'Das Restaurant schließt gleich.',
      booking: 'Deine Reservierung wurde abgesagt, das Essen wird nicht zubereitet.',
      'no-answer': 'Das Restaurant hat nicht geantwortet. Deine Bestellung wird nicht zubereitet.'},
    noReason: 'Das Restaurant kann diese Bestellung nicht annehmen.', call: 'Noch keine Antwort? Ruf kurz an:', requested: 'Gewünscht:',
  },
  vi: {
    waiting: {title: 'Đang chờ nhà hàng xác nhận', text: 'Nhà hàng sẽ xác nhận ngay. Bạn xem kết quả tại đây.'},
    accepted: at => ({title: at ? `Món xong lúc ${at}` : 'Đang chuẩn bị', text: 'Nhà hàng đã nhận đơn của bạn.'}),
    table: {title: 'Đang chuẩn bị', text: 'Món sẽ được mang ra bàn cho bạn.'},
    booked: {title: 'Đã xác nhận bàn và món', text: 'Nhà hàng sẽ chuẩn bị món theo giờ bạn đặt bàn.'}, waitingBooked: 'Nhà hàng sẽ xác nhận bàn và món cùng lúc. Bạn xem kết quả tại đây.',
    ready: {title: 'Món đã xong', text: 'Bạn có thể đến lấy ngay.'},
    readyTable: {title: 'Món đã xong', text: 'Món sắp được mang ra bàn.'},
    coming: at => ({title: at ? `Tới nơi khoảng ${at}` : 'Đang chuẩn bị', text: 'Nhà hàng đã nhận đơn và sẽ giao tới bạn.'}),
    packed: {title: 'Món đã xong', text: 'Đơn sắp được mang đi giao.'},
    onTheWay: at => ({title: 'Đang giao tới bạn', text: `Tới nơi khoảng ${at}. Bạn chuẩn bị sẵn tiền mặt nhé.`}),
    done: {title: 'Hoàn tất', text: 'Chúc bạn ngon miệng!'},
    refused: 'Nhà hàng không nhận được đơn này', cancelled: 'Đơn đã hủy',
    reasons: {'sold-out': 'Rất tiếc, có món đã hết.', busy: 'Bếp đang quá đông khách.', closing: 'Nhà hàng sắp đóng cửa.',
      booking: 'Bàn của bạn đã hủy nên món cũng không được làm.',
      'no-answer': 'Nhà hàng không trả lời nên đơn này không được làm.'},
    noReason: 'Nhà hàng không thể nhận đơn này.', call: 'Chưa thấy trả lời? Gọi cho nhà hàng:', requested: 'Giờ hẹn:',
  },
  en: {
    waiting: {title: 'Waiting for confirmation', text: 'The restaurant will confirm your order in a moment. You’ll see it here.'},
    accepted: at => ({title: at ? `Ready: ${at}` : 'Being prepared', text: 'The restaurant has accepted your order.'}),
    table: {title: 'Being prepared', text: 'We’ll bring everything to your table.'},
    booked: {title: 'Table and dishes confirmed', text: 'We’ll have everything ready for your booking.'}, waitingBooked: 'The restaurant confirms your table and dishes together. You’ll see it here.',
    ready: {title: 'Ready for pickup', text: 'Your order is ready. You can collect it now.'},
    readyTable: {title: 'Ready', text: 'Your order is on its way to your table.'},
    coming: at => ({title: at ? `With you: about ${at}` : 'Being prepared', text: 'The restaurant has accepted your order and will bring it to you.'}),
    packed: {title: 'Ready to go', text: 'Your order is about to leave the restaurant.'},
    onTheWay: at => ({title: 'On its way to you', text: `Arriving at about ${at}. Please have your cash ready.`}),
    done: {title: 'Completed', text: 'Enjoy your meal!'},
    refused: 'Unfortunately not accepted', cancelled: 'Cancelled',
    reasons: {'sold-out': 'One of the dishes is sold out.', busy: 'The kitchen is too busy right now.', closing: 'The restaurant is about to close.',
      booking: 'Your booking was cancelled, so the dishes won’t be prepared.',
      'no-answer': 'The restaurant didn’t answer. Your order won’t be prepared.'},
    noReason: 'The restaurant can’t accept this order.', call: 'No answer yet? Give them a call:', requested: 'Requested:',
  },
};

type Stand = Pick<LiveOrder, 'status' | 'tableNumber' | 'guests' | 'requestedAt' | 'dueAt' | 'cancelReason' | 'deliveryFeeCents' | 'deliveryMinutes' | 'leftAt'>;
/** When the driver is there, counted from when the food is done or has left. */
const arrival = (from: string, minutes = 0) => new Date(Date.parse(from) + minutes * 60_000);
export function orderStatus({status, tableNumber, guests, requestedAt, dueAt, cancelReason, deliveryFeeCents, deliveryMinutes, leftAt}: Stand, lang: Lang): Said {
  const T = COPY[lang];
  if (deliveryFeeCents !== undefined) {
    if (status === 'PREPARING') return T.coming(dueAt ? moment(arrival(dueAt, deliveryMinutes), lang) : '');
    if (status === 'READY') return leftAt ? T.onTheWay(clockTime(arrival(leftAt, deliveryMinutes), lang)) : T.packed;
  }
  if (status === 'PREPARING') return guests ? T.booked : tableNumber ? T.table : T.accepted(dueAt ? moment(dueAt, lang) : '');
  if (status === 'READY') return tableNumber || guests ? T.readyTable : T.ready;
  if (status === 'DONE') return T.done;
  // An accepted order that fell through was cancelled, not refused.
  if (status === 'CANCELLED') return {title: dueAt ? T.cancelled : T.refused, text: T.reasons[cancelReason] ?? (cancelReason || T.noReason)};
  return requestedAt ? {...T.waiting, text: `${guests ? T.waitingBooked : T.waiting.text} ${T.requested} ${moment(requestedAt, lang)}.`} : T.waiting;
}

const ICON: Record<string, typeof Clock3> = {NEW: Clock3, PREPARING: ChefHat, READY: PackageCheck, DONE: CircleCheck, CANCELLED: XCircle};
/** After this long without an answer the guest is better off calling. */
const PATIENCE = 5 * 60_000;

export function OrderStatus({order, phone, lang}: {order: Stand & {createdAt: string}; phone: string; lang: Lang}) {
  const [now, setNow] = useState(() => Date.now());
  const waiting = order.status === 'NEW';
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, [waiting]);
  const {title, text} = orderStatus(order, lang);
  const Icon = order.status === 'READY' && order.leftAt ? Bike : ICON[order.status] ?? Clock3;
  const late = waiting && now - Date.parse(order.createdAt) > PATIENCE;
  return <section className="pc-box pc-status" data-status={order.status.toLowerCase()} role="status">
    <Icon aria-hidden/>
    <div>
      <h2>{title}</h2>
      <p>{text}</p>
      {phone && (late || order.status === 'CANCELLED') && <p>{late && COPY[lang].call + ' '}<a className="pc-link" href={phoneHref(phone)}>{phone}</a></p>}
    </div>
  </section>;
}

/** The status in a few characters for the browser tab, so a guest in another tab notices the answer. */
export const statusTitle = (order: Stand, number: number | null, lang: Lang) =>
  `${number ? '#' + number + ' · ' : ''}${order.status === 'PREPARING' && order.dueAt && !order.tableNumber && !order.guests ? clockTime(order.deliveryFeeCents === undefined ? order.dueAt : arrival(order.dueAt, order.deliveryMinutes), lang) : orderStatus(order, lang).title}`;
