// A table the guest has booked and now chooses dishes for. The page is opened with ?reservierung=<id>&um=<time>&personen=<n>.
import {paths} from '../landing-content';
import {tenantKey, withTenant} from './tenant';

export type BookedTable = {id: string; at: string; guests: number};
const KEY = tenantKey('order-booking');
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Null for anything that is no booking, and for one whose time has passed. */
export function parseBookedTable(value: unknown, now = Date.now()): BookedTable | null {
  const {id, at, guests} = (value ?? {}) as Record<string, unknown>;
  const time = typeof at === 'string' ? Date.parse(at) : NaN, people = Number(guests);
  if (typeof id !== 'string' || !UUID.test(id) || !(time > now) || !Number.isInteger(people) || people < 1 || people > 30) return null;
  return {id, at: new Date(time).toISOString(), guests: people};
}

/** Where the guest chooses the dishes for this table. */
export const bookedTableHref = ({id, at, guests}: BookedTable) =>
  withTenant(paths.order + '?' + new URLSearchParams({reservierung: id, um: at, personen: String(guests)}));

export function storeBookedTable(table: BookedTable | null) {
  try { table ? sessionStorage.setItem(KEY, JSON.stringify(table)) : sessionStorage.removeItem(KEY); } catch { /* Private browsing: the address still has it. */ }
}

/** The table from the address, else the one this visit started with. */
export function readBookedTable(): {table: BookedTable | null; linked: boolean} {
  if (typeof window === 'undefined') return {table: null, linked: false};
  const query = new URLSearchParams(location.search), id = query.get('reservierung');
  if (id !== null) {
    const table = parseBookedTable({id, at: query.get('um'), guests: query.get('personen')});
    storeBookedTable(table);
    return {table, linked: !!table};
  }
  try { return {table: parseBookedTable(JSON.parse(sessionStorage.getItem(KEY) ?? 'null')), linked: false}; } catch { return {table: null, linked: false}; }
}
