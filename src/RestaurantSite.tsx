import { Button } from '@/components/ui/button';
// Frame of the public website: header, holiday notice, footer. The pages themselves are in site-pages.tsx.
import {SiteNotices} from './SiteNotices';
import {ContactForm} from './ContactForm';
import {LivePost} from './LiveBlog';
import type {Article} from './domain/posts-contract';
import {pageSlugs,PublicBlocks,seo,translate,usePublic} from './PublicBlocks';
import type {SitePage} from './domain/pages-contract';
import {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {MapPin, Phone} from 'lucide-react';
import {Select, SelectTrigger, SelectValue, SelectContent, SelectItem} from '@/components/ui/select';
import {copy, paths, restaurant, type Language} from './landing-content';
import {openConsent} from './consent';
import {ImprintPage, PrivacyPage} from './legal-pages';
import {BlogPage, PostPage} from './blog-pages';
import {ContactPage, HomePage, MenuPage, NotFoundPage, ReservePage, SushiPage} from './site-pages';
import {Hours, Social} from './site-parts';
import {useReveal} from './reveal';
import {siteUrl,pageInfo, type PageId} from './site-routes';
import './restaurant-home.css';

const languages: Language[] = ['de', 'vi', 'en'];
const noticeActive = () => new Date().toLocaleDateString('sv-SE') <= restaurant.closedDates[restaurant.closedDates.length - 1];

export type Snapshot={page?:SitePage;post?:Article;posts?:Article[]};
export function RestaurantSite({path,snapshot}: {path: string;snapshot?:Snapshot}) {
  const {i18n} = useTranslation();
  const language = languages.find(value => value === i18n.resolvedLanguage) ?? 'de';
  const c = copy[language];
  const {page, post, title} = pageInfo(path);
  const slug=pageSlugs[page];
  const published=usePublic<SitePage>(slug?'page&slug='+slug:'',snapshot?.page);
  const preview=typeof window!=='undefined'&&new URLSearchParams(location.search).get('preview')==='1';
  const draft=usePublic<SitePage>(slug&&preview?'admin-pages&slug='+slug:'');
  const cms=draft||published;
  const postSlug=/^\/blog\/([a-z0-9-]+)$/.exec(path)?.[1];
  const articles=usePublic<Article[]>(page==='blog'?'posts':'',snapshot?.posts);
  const article=usePublic<Article>(postSlug?'posts&slug='+postSlug:'',snapshot?.post);
  const content=cms?.blocks.length?<PublicBlocks page={cms} language={language}/>:undefined;
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Starts as the finished HTML shows it, then the effect drops a notice that has expired since the build.
  const [notice, setNotice] = useState(() => noticeActive() || (typeof document !== 'undefined' && document.querySelector('.rh-notice') !== null));

  useEffect(() => setNotice(noticeActive()), []);
  useReveal();

  useEffect(() => {
    document.title = language === 'de' || post ? title : `${localTitle(page as Exclude<PageId, 'post'>, language)} | ${restaurant.name}`;
    if(article&&postSlug){
      const canonical=document.querySelector<HTMLLinkElement>('link[rel="canonical"]')??document.head.appendChild(document.createElement('link'));
      canonical.rel='canonical';canonical.href=siteUrl+'/blog/'+article.slug+'/';
    }
    if(article)seo(translate(article.seo_title,language)||translate(article.title,language),translate(article.seo_description,language)||translate(article.excerpt,language));
    if(cms)seo(translate(cms.seo_title,language)||translate(cms.title,language),translate(cms.seo_description,language));
    document.documentElement.lang = page === 'imprint' || page === 'privacy' ? 'de' : language;
  }, [language, page, post, title,cms,article]);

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
    {href: paths.blog, label: c.nav.blog},
  ].map(link => ({...link, 'aria-current': link.href === (post ? paths.blog : paths[page as keyof typeof paths]) ? 'page' as const : undefined}));
  const pageProps = {c, language};

  return <div className="restaurant-home">
    <a className="rh-skip" href="#inhalt">{c.skip}</a>
    {draft&&<aside className="site-notice">Xem trước · {slug}</aside>}
    <SiteNotices language={language}/>
    <header className={`rh-header${scrolled || page !== 'home' ? ' is-compact' : ''}`}>
      <a className="rh-brand" href={paths.home} aria-label={restaurant.name}><img src="/restaurant/logo-thien-long-tile.svg" width="130" height="165" alt=""/></a>
      <nav className="rh-nav" aria-label={c.navigation}>{links.map(({label, ...link}) => <a key={link.href} {...link}>{label}</a>)}</nav>
      <Select value={language} onValueChange={value => void i18n.changeLanguage(value)}>
        <SelectTrigger aria-label="Language / Sprache / Ngôn ngữ" className="rh-language"><SelectValue>{language.toUpperCase()}</SelectValue></SelectTrigger>
        <SelectContent className="rh-language-menu" position="popper" align="end" sideOffset={2} collisionPadding={8}>
          {languages.map(value => <SelectItem key={value} value={value}>{value.toUpperCase()}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button asChild><a className="rh-button rh-header-order" href={paths.order}>{c.order}</a></Button>
      <Button asChild variant="outline"><a className="rh-button rh-button-plain rh-header-reserve" href={paths.reserve}>{c.reserve}</a></Button>
      <Button variant="ghost" type="button" className="rh-burger" aria-label={menuOpen ? c.closeMenu : c.openMenu} aria-expanded={menuOpen} aria-controls="rh-mobile-menu" onClick={() => setMenuOpen(open => !open)}><span/><span/></Button>
    </header>
    {menuOpen && <nav id="rh-mobile-menu" className="rh-mobile-menu" aria-label={c.navigation}>
      {links.map(({label, ...link}) => <a key={link.href} {...link}>{label}</a>)}
      <a href={paths.contact} aria-current={page === 'contact' ? 'page' : undefined}>{c.contact}</a>
      <div className="rh-actions">
        <Button asChild><a className="rh-button" href={paths.order}>{c.order}</a></Button>
        <Button asChild variant="outline"><a className="rh-button rh-button-plain" href={paths.reserve}>{c.reserve}</a></Button>
        <Button asChild variant="outline"><a className="rh-button rh-button-plain" href={restaurant.phoneHref}><Phone size={18} aria-hidden="true"/>{restaurant.phone}</a></Button>
      </div>
    </nav>}

    <main id="inhalt" inert={menuOpen}>
      {content&&page!=='menu'?content:<>
      {page === 'home' && <HomePage {...pageProps}/>}
      {page === 'menu' && <MenuPage {...pageProps} header={content}/>}
      {page === 'sushi' && <SushiPage {...pageProps}/>}
      {page === 'blog' && <BlogPage {...pageProps} articles={articles}/>}
      {article?<LivePost p={article} lang={language}/>:post && <PostPage {...pageProps} post={post}/>}
      {page === 'reserve' && <ReservePage {...pageProps}/>}
      {page === 'contact' && <ContactPage {...pageProps}/>}
      {page === 'imprint' && <ImprintPage/>}
      {page === 'privacy' && <PrivacyPage/>}
      {page === 'notFound' && !article && <NotFoundPage {...pageProps}/>}
      </>}
      {page==='contact'&&<ContactForm {...pageProps}/>}
    </main>
    {notice && <aside className="rh-notice" inert={menuOpen}><p>{c.closedNotice}</p></aside>}

    <footer className={`rh-footer is-${page}`} inert={menuOpen}>
      <div className="rh-footer-grid">
        <a className="rh-footer-logo" href={paths.home} aria-label={restaurant.name}><img src="/restaurant/logo-thien-long-tile.svg" width="130" height="165" alt="" loading="lazy"/></a>
        <address>
          <p>{restaurant.street}<br/>{restaurant.city}</p>
          <a href={restaurant.phoneHref}>{restaurant.phone}</a>
          <a href={`mailto:${restaurant.email}`}>{restaurant.email}</a>
          <span>{c.fax}: {restaurant.fax}</span>
          <Social/>
        </address>
        <Hours title={c.hours} days={c.days}/>
        <ul className="rh-footer-pages">{[...links.slice(1), {href: paths.order, label: c.order}, {href: paths.reserve, label: c.reserve}, {href: paths.contact, label: c.contact}].map(({href, label}) => <li key={href}><a href={href}>{label}</a></li>)}</ul>
      </div>
      <div className="rh-legal-line">
        <span>© <span suppressHydrationWarning>{new Date().getFullYear()}</span> {restaurant.name}</span>
        <div><a href={paths.imprint}>{c.legal}</a><a href={paths.privacy}>{c.privacy}</a><Button variant="ghost" type="button" onClick={openConsent}>{c.cookies}</Button></div>
        <span>Made by <a href="https://tuttylab.vn/" target="_blank" rel="noopener noreferrer">tuttylab</a></span>
      </div>
    </footer>
    <div className="rh-quick" inert={menuOpen}>
      <a href={paths.order}>{c.order}</a>
      <a href={paths.reserve}>{c.reserve}</a>
      <a href={restaurant.route} target="_blank" rel="noopener noreferrer" aria-label="Google Maps"><MapPin size={22} aria-hidden="true"/></a>
    </div>
  </div>;
}

function localTitle(page: Exclude<PageId, 'post'>, language: Language) {
  const c = copy[language];
  return {home: c.nav.home, menu: c.menuPage.title, sushi: c.sushiPage.title, blog: c.blogPage.title, order: c.order, reserve: c.reservePage.title, contact: c.contact, imprint: c.legal, privacy: c.privacy, notFound: c.notFound.title}[page];
}
