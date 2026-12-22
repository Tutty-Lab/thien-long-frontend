import { Button } from '@/components/ui/button';
// Building blocks shared by the public pages.
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ChevronLeft, ChevronRight, Facebook, Instagram, Mail, MapPin, Phone} from 'lucide-react';
import {Dialog, DialogContent, DialogTitle, DialogTrigger} from '@/components/ui/dialog';
import menuData from './data/speisekarte.json';
import {cravings, lunchMenus, paths, restaurant, type Copy, type Language} from './landing-content';
import {photoProps} from './photo-sizes';

export type PageProps = {c: Copy; language: Language};

/** `phone`: how wide the photo is on phones. */
export function Photo({src, alt, area, phone = '100vw'}: {src: string; alt: string; area?: string; phone?: string}) {
  return <div className="rh-photo" style={{gridArea: area}}><img loading="lazy" {...photoProps(src, `(max-width: 860px) ${phone}, 50vw`)} alt={alt}/></div>;
}

export function Hours({title, days}: {title: string; days: string[]}) {
  return <div className="rh-hours"><strong>{title}</strong><dl>{restaurant.openings.map(({times}, index) => <div key={index}><dt>{days[index]}</dt><dd>{times.map((range, slot) => <span key={slot}>{range.join('–')}{slot < times.length - 1 && <i>, </i>}</span>)}</dd></div>)}</dl></div>;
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
export function CardRow({id, title, note, c, className = '', children}: {id?: string; title: string; note?: string; c: Copy; className?: string; children: ReactNode}) {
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

  return <section id={id} className={`rh-cards ${className}`}>
    <header><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{!(edge.start && edge.end) && <div className="rh-arrows">
      <Button variant="ghost" size="icon" type="button" aria-label={c.previous} disabled={edge.start} onClick={() => move(-1)}><ChevronLeft/></Button>
      <Button variant="ghost" size="icon" type="button" aria-label={c.next} disabled={edge.end} onClick={() => move(1)}><ChevronRight/></Button>
    </div>}</header>
    <ul ref={track}>{children}</ul>
  </section>;
}

export function LunchRow({c}: {c: Copy}) {
  return <CardRow id="mittagstisch" title={c.lunchTitle} note={c.lunchNote} c={c}>
    {lunchMenus.map(menu => <li key={menu.title} className="rh-card" lang="de"><Dialog>
      <DialogTrigger asChild><Button variant="ghost" type="button" className="rh-poster" aria-label={`${menu.title}, ${c.enlarge}`}><img loading="lazy" {...photoProps(menu.src, '(max-width: 860px) min(74vw, 320px), 347px')} alt={`${menu.title}: ${menu.text}`}/></Button></DialogTrigger>
      <DialogContent className="rh-lightbox" aria-describedby={undefined}><DialogTitle className="sr-only">{menu.title}</DialogTitle><img {...photoProps(menu.src, '(max-width: 860px) 100vw, 600px')} alt={menu.text}/></DialogContent>
    </Dialog></li>)}
  </CardRow>;
}

/** Wide slides to swipe through: the photo fades to the right, where title, text and lowest price stand on it. */
export function Cravings({c, language}: PageProps) {
  return <CardRow title={c.cravingsTitle} c={c} className="rh-slides">
    {cravings.map(({src, category}, index) => {
      const entry = menuData.categories.find(({id}) => id === category)!;
      return <li key={category} className="rh-slide"><a href={`${paths.menu}#${category}`}>
        <img loading="lazy" {...photoProps(src, '(max-width: 860px) 95vw, 60vw')} alt=""/>
        <div>
          <h3>{entry.title[language]}</h3>
          <p>{c.cravings[index]}</p>
          <p className="rh-slide-price">{c.from} {lowestPrice(entry)} €</p>
          <span className="rh-button">{c.kitchen.action}</span>
        </div>
      </a></li>;
    })}
  </CardRow>;
}

/** "9,50" for a category from data/speisekarte.json. */
export function lowestPrice({items}: {items: {price: string}[]}) {
  const value = (price: string) => Number(price.replace(',', '.'));
  return items.reduce((lowest, {price}) => value(price) < value(lowest) ? price : lowest, items[0].price);
}
