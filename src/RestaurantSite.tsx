// Frame of the public website: header, holiday notice, footer. The pages themselves are in site-pages.tsx.
import {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {MapPin, ShoppingBag} from 'lucide-react';
import {Select, SelectTrigger, SelectValue, SelectContent, SelectItem} from '@/components/ui/select';
import {copy, paths, restaurant, type Language} from './landing-content';
import {openConsent} from './consent';
import {ImprintPage, PrivacyPage} from './legal-pages';
import {ContactPage, HomePage, MenuPage, NotFoundPage, ReservePage, SushiPage} from './site-pages';
import {Hours, Social} from './site-parts';
import {meta, pageAt, type PageId} from './site-routes';
import './restaurant-home.css';

const languages: Language[] = ['de', 'vi', 'en'];
const noticeActive = () => new Date().toLocaleDateString('sv-SE') <= restaurant.closedDates[restaurant.closedDates.length - 1];

export function RestaurantSite({path}: {path: string}) {
  const {i18n} = useTranslation();
  const language = languages.find(value => value === i18n.resolvedLanguage) ?? 'de';
  const c = copy[language];
  const page = pageAt(path);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Starts as the finished HTML shows it, then the effect drops a notice that has expired since the build.
  const [notice, setNotice] = useState(() => noticeActive() || (typeof document !== 'undefined' && document.querySelector('.rh-notice') !== null));

  useEffect(() => setNotice(noticeActive()), []);

  useEffect(() => {
    document.title = language === 'de' ? meta[page].title : `${localTitle(page, language)} | ${restaurant.name}`;
    document.documentElement.lang = page === 'imprint' || page === 'privacy' ? 'de' : language;
  }, [language, page]);

  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 40);
    onScroll();
    addEventListener('scroll', onScroll, {passive: true});
    return () => removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    const desktop = matchMedia('(min-width: 1001px)');
    document.body.style.overflow = 'hidden';
    addEventListener('keydown', onKey);
    desktop.addEventListener('change', close);
    return () => {
      document.body.style.overflow = '';
      removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', close);
    };
  }, [menuOpen]);

  const links = [
    {href: paths.home, label: c.nav.home},
    {href: paths.menu, label: c.nav.menu},
    {href: paths.sushi, label: c.nav.sushi},
  ].map(link => ({...link, 'aria-current': page !== 'notFound' && paths[page] === link.href ? 'page' as const : undefined}));
  const pageProps = {c, language};

  return <div className="restaurant-home">
    <a className="rh-skip" href="#inhalt">{c.skip}</a>
    <header className={`rh-header${scrolled || page !== 'home' ? ' is-compact' : ''}`}>
      <a className="rh-brand" href={paths.home} aria-label={restaurant.name}><img src="/restaurant/logo-thien-long-tile.svg" width="130" height="165" alt=""/></a>
      <nav className="rh-nav" aria-label={c.navigation}>{links.map(({label, ...link}) => <a key={link.href} {...link}>{label}</a>)}</nav>
      <Select value={language} onValueChange={value => void i18n.changeLanguage(value)}>
        <SelectTrigger aria-label="Language / Sprache / Ngôn ngữ" className="rh-language"><SelectValue>{language.toUpperCase()}</SelectValue></SelectTrigger>
        <SelectContent>{languages.map(value => <SelectItem key={value} value={value}>{value.toUpperCase()}</SelectItem>)}</SelectContent>
      </Select>
      <a className="rh-button rh-header-order" href={paths.order}>{c.order}</a>
      <a className="rh-button rh-button-plain rh-header-reserve" href={paths.reserve}>{c.reserve}</a>
      <button type="button" className="rh-burger" aria-label={menuOpen ? c.closeMenu : c.openMenu} aria-expanded={menuOpen} aria-controls="rh-mobile-menu" onClick={() => setMenuOpen(open => !open)}><span/><span/></button>
    </header>
    {menuOpen && <nav id="rh-mobile-menu" className="rh-mobile-menu" aria-label={c.navigation}>
      {links.map(({label, ...link}) => <a key={link.href} {...link}>{label}</a>)}
      <a className="rh-button" href={paths.order}>{c.order}</a>
      <a className="rh-button rh-button-plain" href={paths.reserve}>{c.reserve}</a>
    </nav>}

    <main id="inhalt" inert={menuOpen}>
      {page === 'home' && <HomePage {...pageProps}/>}
      {page === 'menu' && <MenuPage {...pageProps}/>}
      {page === 'sushi' && <SushiPage {...pageProps}/>}
      {page === 'reserve' && <ReservePage {...pageProps}/>}
      {page === 'contact' && <ContactPage {...pageProps}/>}
      {page === 'imprint' && <ImprintPage/>}
      {page === 'privacy' && <PrivacyPage/>}
      {page === 'notFound' && <NotFoundPage {...pageProps}/>}
    </main>
    {notice && <aside className="rh-notice" inert={menuOpen}><p>{c.closedNotice}</p></aside>}

    <footer className="rh-footer" inert={menuOpen}>
      <div className="rh-footer-grid">
        <a className="rh-footer-logo" href={paths.home} aria-label={restaurant.name}><img src="/restaurant/logo-thien-long-tile.svg" width="130" height="165" alt="" loading="lazy"/></a>
        <address>{restaurant.street}<br/>{restaurant.city}<br/><a href={restaurant.route} target="_blank" rel="noopener noreferrer">{c.directions}</a></address>
        <Hours title={c.hours} days={c.days}/>
        <div className="rh-footer-contact">
          <a href={restaurant.phoneHref}>{restaurant.phone}</a>
          <span>{c.fax}: {restaurant.fax}</span>
          <a href={`mailto:${restaurant.email}`}>{restaurant.email}</a>
          <Social/>
        </div>
      </div>
      <p className="rh-legal-line"><span>© <span suppressHydrationWarning>{new Date().getFullYear()}</span> {restaurant.name}</span> {links.slice(1).map(({label, href}) => <a key={href} href={href}>{label}</a>)} <a href={paths.order}>{c.order}</a> <a href={paths.reserve}>{c.reserve}</a> <a href={paths.contact}>{c.contact}</a> <a href={paths.imprint}>{c.legal}</a> <a href={paths.privacy}>{c.privacy}</a> <button type="button" className="rh-link" onClick={openConsent}>{c.cookies}</button> <span>Coded by <a href="https://tuttylab.vn/" target="_blank" rel="noopener noreferrer">tuttylab</a></span></p>
    </footer>
    <div className="rh-quick" inert={menuOpen}>
      <a href={paths.order}><ShoppingBag size={20} aria-hidden="true"/>{c.order}</a>
      <a href={restaurant.route} target="_blank" rel="noopener noreferrer"><MapPin size={20} aria-hidden="true"/>Google Maps</a>
    </div>
  </div>;
}

function localTitle(page: PageId, language: Language) {
  const c = copy[language];
  return {home: c.nav.home, menu: c.menuPage.title, sushi: c.sushiPage.title, order: c.order, reserve: c.reservePage.title, contact: c.contact, imprint: c.legal, privacy: c.privacy, notFound: c.notFound.title}[page];
}
