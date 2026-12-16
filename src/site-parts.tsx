// Building blocks shared by the public pages.
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ChevronLeft, ChevronRight, Facebook, Instagram, Mail, MapPin, Phone} from 'lucide-react';
import {Dialog, DialogContent, DialogTitle, DialogTrigger} from '@/components/ui/dialog';
import menuData from './data/speisekarte.json';
import {cravings, lunchMenus, paths, restaurant, type Copy, type Language} from './landing-content';

export type PageProps = {c: Copy; language: Language};

export function Photo({src, alt, area}: {src: string; alt: string; area?: string}) {
  return <div className="rh-photo" style={{gridArea: area}}><img src={src} width="1400" height="1400" alt={alt} loading="lazy"/></div>;
}

export function Hours({title, days}: {title: string; days: string[]}) {
  return <div className="rh-hours"><strong>{title}</strong><dl>{restaurant.openings.map(({times}, index) => <div key={index}><dt>{days[index]}</dt><dd>{times.map(range => range.join('–')).join(', ')}</dd></div>)}</dl></div>;
}

export function ContactLinks() {
  return <div className="rh-contact-links">
    <a href={restaurant.route} target="_blank" rel="noopener noreferrer"><MapPin size={17} aria-hidden="true"/>{restaurant.street}, {restaurant.city}</a>
    <a href={`mailto:${restaurant.email}`}><Mail size={17} aria-hidden="true"/>{restaurant.email}</a>
    <a href={restaurant.phoneHref}><Phone size={17} aria-hidden="true"/>{restaurant.phone}</a>
    <Social/>
  </div>;
}

export function Social() {
  return <div className="rh-social">
    <a href={restaurant.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Instagram size={21}/></a>
    <a href={restaurant.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={21}/></a>
  </div>;
}

/** Three cards per view on desktop; the rest is reached by swiping or with the arrows. */
export function CardRow({id, title, note, c, children}: {id?: string; title: string; note?: string; c: Copy; children: ReactNode}) {
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({start: true, end: true});

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const update = () => setEdge({
      start: element.scrollLeft < 8,
      end: element.scrollLeft + element.clientWidth > element.scrollWidth - 8,
    });
    update();
    element.addEventListener('scroll', update, {passive: true});
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => { element.removeEventListener('scroll', update); observer.disconnect(); };
  }, []);

  const move = (direction: number) => track.current?.scrollBy({left: direction * track.current.clientWidth});

  return <section id={id} className="rh-cards">
    <header><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{!(edge.start && edge.end) && <div className="rh-arrows">
      <button type="button" aria-label={c.previous} disabled={edge.start} onClick={() => move(-1)}><ChevronLeft/></button>
      <button type="button" aria-label={c.next} disabled={edge.end} onClick={() => move(1)}><ChevronRight/></button>
    </div>}</header>
    <ul ref={track}>{children}</ul>
  </section>;
}

export function LunchRow({c}: {c: Copy}) {
  return <CardRow id="mittagstisch" title={c.lunchTitle} note={c.lunchNote} c={c}>
    {lunchMenus.map(menu => <li key={menu.title} className="rh-card" lang="de"><Dialog>
      <DialogTrigger asChild><button type="button" className="rh-poster" aria-label={`${menu.title}, ${c.enlarge}`}><img src={menu.src} width="1080" height="1920" alt={`${menu.title}: ${menu.text}`} loading="lazy"/></button></DialogTrigger>
      <DialogContent className="rh-lightbox" aria-describedby={undefined}><DialogTitle className="sr-only">{menu.title}</DialogTitle><img src={menu.src} width="1080" height="1920" alt={menu.text}/></DialogContent>
    </Dialog></li>)}
  </CardRow>;
}

/** Large category names; the photo beside them follows the pointer. On small screens each row has its own photo. */
export function Cravings({c, language}: PageProps) {
  return <section className="rh-cravings">
    <h2>{c.cravingsTitle}</h2>
    <ul>{cravings.map(({src, category}) => <li key={category}><a href={`${paths.menu}#${category}`}>
      <img src={src} width="1200" height="1200" alt="" loading="lazy"/>
      {menuData.categories.find(entry => entry.id === category)?.title[language]}
    </a></li>)}</ul>
  </section>;
}
