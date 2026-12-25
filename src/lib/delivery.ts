// Where the shop brings the food itself. Mirror of server/delivery.ts: the API checks the postcode, the minimum and the fee again.
import type {Lang} from './guest-time';
import {tenantKey} from './tenant';

export type DeliveryArea = {
  zip: string;
  place: string;
  feeCents: number;
  /** The dishes have to be worth this much, before any discount. */
  minOrderCents: number;
  /** From this much on the fee falls away; null: never. */
  freeFromCents: number | null;
  /** How long the driver is on the way. */
  minutes: number;
};
export const areaOf = (areas: DeliveryArea[], zip: string) => areas.find(area => area.zip === zip);
export const feeFor = (area: DeliveryArea, subtotalCents: number) =>
  area.freeFromCents !== null && subtotalCents >= area.freeFromCents ? 0 : area.feeCents;

/** Where the guest lives, kept for this visit: whoever goes back for one more dish need not type it again. */
export type Address = {street: string; zip: string; extra: string};
export const nowhere: Address = {street: '', zip: '', extra: ''};
const KEY = tenantKey('order-address');
export function readAddress(): Address {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    const text = (key: keyof Address) => (typeof saved?.[key] === 'string' ? saved[key] as string : '');
    return {street: text('street'), zip: text('zip'), extra: text('extra')};
  } catch { return nowhere; }
}
export function storeAddress(address: Address) {
  try {
    if (address.street || address.zip || address.extra) sessionStorage.setItem(KEY, JSON.stringify(address));
    else sessionStorage.removeItem(KEY);
  } catch { /* Private browsing: the address lasts for this page. */ }
}
/** Street with a house number, on one line. */
export const isStreet = (street: string) => street.trim().length >= 3 && /\d/.test(street);

type Text = {
  mode: string; both: string; detail: string; from: (fee: string) => string; title: string; street: string; streetExample: string; zip: string; extra: string; streetError: string; zipError: string;
  served: string; area: (minutes: number) => string; minimum: (amount: string) => string; freeFrom: (amount: string) => string; not: (zip: string) => string; missing: (amount: string, minimum: string) => string; more: string;
  noTime: string; fee: string; pay: string; paySub: string; off: string; changed: string; time: string; free: string;
};
export const DELIVERY: Record<Lang, Text> = {
  de: {
    mode: 'Lieferung', both: 'Abholung und Lieferung', detail: 'Wir bringen dir dein Essen nach Hause.', from: fee => `ab ${fee}`, title: 'Lieferadresse', street: 'Straße und Hausnummer', streetExample: 'Hauptstraße 12', zip: 'Postleitzahl',
    extra: 'Etage, Firma oder Klingelname', streetError: 'Bitte gib Straße und Hausnummer ein.', zipError: 'Bitte gib deine Postleitzahl ein.', served: 'Wir liefern nach', area: minutes => `in etwa ${minutes} Minuten`, minimum: amount => `ab ${amount} Bestellwert`,
    freeFrom: amount => `kostenlos ab ${amount}`, not: zip => `Nach ${zip} liefern wir leider nicht. Du kannst dein Essen gern bei uns abholen.`, missing: (amount, minimum) => `Es fehlen noch ${amount} bis zum Mindestbestellwert von ${minimum}.`, more: 'Gerichte hinzufügen',
    noTime: 'Für diese Adresse ist gerade keine Lieferzeit frei. Du kannst dein Essen gern bei uns abholen.', fee: 'Lieferung', pay: 'Bezahlung bei Lieferung', paySub: 'Du bezahlst bar an der Haustür.',
    off: 'Wir liefern gerade nicht. Du kannst dein Essen gern bei uns abholen.', changed: 'An der Lieferung hat sich gerade etwas geändert. Bitte prüfe deine Bestellung noch einmal.', time: 'Diese Lieferzeit ist nicht mehr frei. Bitte wähle eine andere.', free: 'Kostenlos',
  },
  vi: {
    mode: 'Giao tận nơi', both: 'Tự đến lấy hoặc giao tận nơi', detail: 'Nhà hàng mang món tới nhà bạn.', from: fee => `từ ${fee}`, title: 'Địa chỉ giao', street: 'Tên đường và số nhà', streetExample: 'Hauptstraße 12', zip: 'Mã bưu điện (PLZ)',
    extra: 'Tầng, công ty hoặc tên trên chuông', streetError: 'Vui lòng nhập tên đường và số nhà.', zipError: 'Vui lòng nhập mã bưu điện.', served: 'Nhà hàng giao tới', area: minutes => `khoảng ${minutes} phút`, minimum: amount => `đơn từ ${amount}`,
    freeFrom: amount => `miễn phí từ ${amount}`, not: zip => `Rất tiếc, nhà hàng chưa giao tới ${zip}. Mời bạn đến lấy món.`, missing: (amount, minimum) => `Còn thiếu ${amount} để đủ đơn tối thiểu ${minimum}.`, more: 'Chọn thêm món',
    noTime: 'Hiện không còn giờ giao tới địa chỉ này. Mời bạn đến lấy món.', fee: 'Phí giao', pay: 'Trả tiền khi nhận món', paySub: 'Bạn trả tiền mặt cho người giao.',
    off: 'Hiện nhà hàng không giao tận nơi. Mời bạn đến lấy món.', changed: 'Điều kiện giao hàng vừa thay đổi. Mời bạn xem lại đơn.', time: 'Giờ giao này không còn nữa. Mời bạn chọn giờ khác.', free: 'Miễn phí',
  },
  en: {
    mode: 'Delivery', both: 'Pickup and delivery', detail: 'We bring your food to your door.', from: fee => `from ${fee}`, title: 'Delivery address', street: 'Street and house number', streetExample: 'Hauptstraße 12', zip: 'Postcode',
    extra: 'Floor, company or name on the bell', streetError: 'Please enter your street and house number.', zipError: 'Please enter your postcode.', served: 'We deliver to', area: minutes => `in about ${minutes} minutes`, minimum: amount => `orders from ${amount}`,
    freeFrom: amount => `free from ${amount}`, not: zip => `Sorry, we don’t deliver to ${zip}. You’re welcome to pick up your food.`, missing: (amount, minimum) => `Add ${amount} more to reach the minimum order of ${minimum}.`, more: 'Add dishes',
    noTime: 'There’s no delivery time left for this address right now. You’re welcome to pick up your food.', fee: 'Delivery', pay: 'Pay on delivery', paySub: 'You pay in cash at your door.',
    off: 'We aren’t delivering right now. You’re welcome to pick up your food.', changed: 'Something about the delivery has just changed. Please check your order again.', time: 'This delivery time is no longer available. Please choose another one.', free: 'Free',
  },
};
