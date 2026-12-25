// One deployment serves every shop. A shop's own domain needs nothing extra; on any other host
// `?tenant=<slug>` names the shop, and it has to travel with every link and API call of that page.
export const FLAGSHIP = 'thien-long';
/** Hosts that belong to Thiên Long or to nobody in particular (deployments, a developer's machine). server/tenant.ts of the API holds the same list. */
const SHARED_HOSTS = /(^|\.)(thien-long\.de|thienlongparadies\.de|pages\.dev|workers\.dev|localhost)$|^[\d.]+$|^\[/;

/** The shop an address belongs to. functions/_middleware.ts asks the same question on the edge. A name no shop can have becomes "-", so a typo leads to an unknown shop and never to Thiên Long. */
export function shopAt({hostname, search}: Pick<URL, 'hostname' | 'search'>) {
  const value = (new URLSearchParams(search).get('tenant') ?? '').toLowerCase();
  const tenant = !value || /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(value) ? value : '-';
  return {tenant, flagship: tenant ? tenant === FLAGSHIP : SHARED_HOSTS.test(hostname.replace(/\.$/, ''))};
}
const here = typeof location === 'undefined' ? {tenant: '', flagship: true} : shopAt(location);
export const tenant = here.tenant;
/** Thiên Long has a marketing site of its own; every other shop opens on its ordering page. */
export const isFlagship = here.flagship;

/** Address of an API action. More query parameters can follow in the same string: `posts&page=2`. */
export const apiUrl = (action: string) => '/api/index?action=' + action + (tenant ? '&tenant=' + tenant : '');

/** A link that stays with the current shop. One that leaves this site is left alone, so links typed by an owner can go through here too. */
export function withTenant(path: string) {
  if (!tenant || !/^\/(?!\/)/.test(path)) return path;
  const [address, hash] = path.split('#');
  return address + (address.includes('?') ? '&' : '?') + 'tenant=' + tenant + (hash ? '#' + hash : '');
}

/** Carts, past orders and dismissed notices belong to one shop, also when several share this host. */
export const tenantKey = (name: string) => (tenant && tenant !== FLAGSHIP ? name + ':' + tenant : name);
