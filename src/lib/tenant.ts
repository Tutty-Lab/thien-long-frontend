// One deployment serves every shop. A shop's own domain needs nothing extra; on any other host
// `?tenant=<slug>` names the shop, and it has to travel with every link and API call of that page.
export const FLAGSHIP = 'thien-long';
/** Hosts that belong to Thiên Long or to nobody in particular (deployments, a developer's machine). */
const SHARED_HOSTS = /(^|\.)(thien-long\.de|thienlongparadies\.de|pages\.dev|workers\.dev|localhost)$|^[\d.]+$|^\[/;

/** The shop an address belongs to. functions/_middleware.ts asks the same question on the edge. */
export function shopAt({hostname, search}: Pick<URL, 'hostname' | 'search'>) {
  const value = (new URLSearchParams(search).get('tenant') ?? '').toLowerCase();
  const tenant = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(value) ? value : '';
  return {tenant, flagship: tenant ? tenant === FLAGSHIP : SHARED_HOSTS.test(hostname)};
}
const here = typeof location === 'undefined' ? {tenant: '', flagship: true} : shopAt(location);
export const tenant = here.tenant;
/** Thiên Long has a marketing site of its own; every other shop opens on its ordering page. */
export const isFlagship = here.flagship;

/** Address of an API action. More query parameters can follow in the same string: `posts&page=2`. */
export const apiUrl = (action: string) => '/api/index?action=' + action + (tenant ? '&tenant=' + tenant : '');

/** A link to one of our own pages that stays with the current shop. */
export function withTenant(path: string) {
  if (!tenant) return path;
  const [address, hash] = path.split('#');
  return address + (address.includes('?') ? '&' : '?') + 'tenant=' + tenant + (hash ? '#' + hash : '');
}

/** Carts, past orders and dismissed notices belong to one shop, also when several share this host. */
export const tenantKey = (name: string) => (tenant && tenant !== FLAGSHIP ? name + ':' + tenant : name);
