import {useEffect, useRef, useState, type FormEvent} from 'react';
import menuData from './data/speisekarte.json';
import {ChevronDown} from 'lucide-react';
import {track} from './consent';
import {categoryPhotos, dishCards, nearby, paths, photos, restaurant, routeFrom, sushiGallery} from './landing-content';
import {photoProps, srcSet} from './photo-sizes';
import {CardRow, ContactLinks, Cravings, Hours, LunchRow, Photo, lowestPrice, type PageProps} from './site-parts';

export function HomePage({c, language}: PageProps) {
  return <>
    <section className="rh-hero" aria-label={restaurant.name}>
      <picture>
        <source media="(max-width: 700px)" srcSet={srcSet(photos.heroMobile)} sizes="100vw"/>
        <img {...photoProps(photos.hero, '100vw')} alt={c.heroAlt} fetchPriority="high"/>
      </picture>
      <a className="rh-button rh-hero-order" href={paths.order}>{c.order}</a>
    </section>

    <div className="rh-mosaic">
      <section className="rh-panel rh-welcome">
        {/* On phones the two food photos stand between these parts. */}
        <div>
          <h1>{restaurant.name}</h1>
          <p className="rh-slogan"><strong>{c.welcome}</strong><br/>{c.slogan}</p>
        </div>
        <div>
          {c.intro.map(text => <p key={text}>{text}</p>)}
          <Hours title={c.hours} days={c.days}/>
          <ContactLinks/>
          <a className="rh-button rh-button-plain" href={paths.reserve}>{c.reserve}</a>
        </div>
      </section>
      <Photo phone="60vw" src={photos.welcome} alt={c.welcomeAlt} area="welcome-photo"/>

      <Photo phone="60vw" src={photos.kitchen} alt={c.kitchen.alt} area="kitchen-photo"/>
      <section className="rh-panel rh-kitchen">
        <h2>{c.kitchen.title}</h2>
        {c.kitchen.text.map(text => <p key={text}>{text}</p>)}
        <a className="rh-button rh-button-plain" href={paths.menu}>{c.kitchen.action}</a>
      </section>

      <section className="rh-panel rh-sushi">
        <h2>{c.sushi.title}</h2>
        {c.sushi.text.map(text => <p key={text}>{text}</p>)}
        <a className="rh-button rh-button-plain" href={paths.sushi}>{c.sushi.action}</a>
      </section>
      <Photo src={photos.sushi} alt={c.sushi.alt} area="sushi-photo"/>

      <Photo src={photos.feast} alt={c.story.alt} area="feast-photo"/>
      <section className="rh-panel rh-feast">
        <h2>{c.story.title}</h2>
        {c.story.text.map(text => <p key={text}>{text}</p>)}
        <a className="rh-button rh-button-plain" href={paths.reserve}>{c.story.action}</a>
      </section>
    </div>

    <CardRow title={c.dishesTitle} c={c}>
      {c.dishes.map((dish, index) => <li key={dish.title} className="rh-card"><a href={dishCards[index].href}>
        <span className="rh-zoom"><img loading="lazy" {...photoProps(dishCards[index].src, '(max-width: 860px) min(74vw, 320px), 347px')} alt=""/></span>
        <h3>{dish.title}</h3><p>{dish.text}</p>
      </a></li>)}
    </CardRow>

    <LunchRow c={c}/>

    <section className="rh-team">
      <picture>
        <source media="(max-width: 860px)" srcSet={srcSet(photos.teamMobile)} sizes="100vw"/>
        <img loading="lazy" {...photoProps(photos.team, '100vw')} alt={c.team.alt}/>
      </picture>
      <div className="rh-team-text">
        <h2>{c.team.title}</h2>
        <div>
          {c.team.text.map(text => <p key={text}>{text}</p>)}
          <a className="rh-button" href={restaurant.route} target="_blank" rel="noopener noreferrer">{c.team.action}</a>
        </div>
      </div>
    </section>

    <Cravings c={c} language={language}/>
  </>;
}

/** /speisekarte/: head photo, category bar that stays in view, lunch posters, then every dish with its price.
    On phones the categories are folded up (about 250 dishes are too long to scroll) and open with a tap or from a link. */
export function MenuPage({c, language}: PageProps) {
  const [current, setCurrent] = useState('');
  const [open, setOpen] = useState<string[]>([]);
  const show = (id: string) => setOpen(list => list.includes(id) ? list : [...list, id]);
  const toggle = (id: string) => setOpen(list => list.includes(id) ? list.filter(entry => entry !== id) : [...list, id]);
  const bar = useRef<HTMLElement>(null);
  const kitchen = menuData.categories.filter(({page}) => page === 'menu');
  const sushi = menuData.categories.filter(({page}) => page === 'sushi');
  const tab = ({id, title}: Category) => ({id, label: title[language]});
  const tabs = [{id: 'mittagstisch', label: c.lunchTitle}, ...kitchen.map(tab), {id: 'sushi', label: c.nav.sushi}, ...sushi.map(tab)];

  useEffect(() => {
    const fromLink = () => show(location.hash.slice(1));
    fromLink();
    document.getElementById(location.hash.slice(1))?.scrollIntoView(); // the browser looked for it before the page was rendered
    addEventListener('hashchange', fromLink);
    return () => removeEventListener('hashchange', fromLink);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      const entry = entries.find(({isIntersecting}) => isIntersecting);
      if (entry) setCurrent(entry.target.id);
    }, {rootMargin: '-30% 0px -65%'});
    document.querySelectorAll('.rh-head, #mittagstisch, #sushi, .rh-category').forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const link = bar.current?.querySelector<HTMLElement>('[aria-current]');
    bar.current?.scrollTo({left: link ? link.offsetLeft - (bar.current.clientWidth - link.offsetWidth) / 2 : 0});
  }, [current]);

  return <>
    <section className="rh-head">
      <img {...photoProps(photos.menuHead, '(max-width: 860px) 100vw, 66vw')} alt={c.menuPage.alt} fetchPriority="high"/>
      <div><h1>{c.menuPage.title}</h1><p>{c.menuPage.intro}</p><div className="rh-actions"><a className="rh-button" href={paths.order}>{c.order}</a><a className="rh-button rh-button-plain" href="#sushi">{c.toSushi}</a></div></div>
    </section>
    <nav ref={bar} className="rh-tabs" aria-label={c.categories}>{tabs.map(({id, label}) => <a key={id} href={`#${id}`} onClick={() => show(id)} aria-current={current === id ? 'true' : undefined}>{label}</a>)}</nav>
    <LunchRow c={c}/>
    <div className="rh-dishes">
      {c.germanNames && <p className="rh-dishes-hint">{c.germanNames}</p>}
      {kitchen.map(category => <Dishes key={category.id} {...{category, c, language}} open={open.includes(category.id)} onToggle={() => toggle(category.id)}/>)}
      <section id="sushi" className="rh-dishes-sushi"><h2>{c.nav.sushi}</h2><a className="rh-button rh-button-plain" href={paths.sushi}>{c.toPhotos}</a></section>
      {sushi.map(category => <Dishes key={category.id} {...{category, c, language}} open={open.includes(category.id)} onToggle={() => toggle(category.id)}/>)}
      <p className="rh-codes" lang="de"><strong>{c.codes}</strong> A = Geschmacksverstärker, 1 = Weizen, 2 = koffeinhaltig, 3 = Eier, 4 = farbstoffhaltig, 5 = mit Konservierungsstoffen und Antioxidationsmittel, 6 = Soja, 7 = Milch/Laktose, 8 = Erdnüsse</p>
      <div className="rh-actions">
        <a className="rh-button" href={paths.order}>{c.order}</a>
        <a className="rh-button rh-button-plain" href={paths.reserve}>{c.reserve}</a>
      </div>
    </div>
  </>;
}

type Category = (typeof menuData.categories)[number];

function Dishes({category, c, language, open, onToggle}: PageProps & {category: Category; open: boolean; onToggle: () => void}) {
  return <section id={category.id} className={`rh-category${open ? ' is-open' : ''}`}>
    <header>
      <h2 id={`${category.id}-titel`}>{category.title[language]}</h2>
      <button type="button" className="rh-category-toggle" aria-expanded={open} aria-labelledby={`${category.id}-titel`} onClick={onToggle}>{c.from} {lowestPrice(category)} €<ChevronDown size={20} aria-hidden="true"/></button>
      {category.note && <p lang="de">{category.note}{category.codes && <Codes value={category.codes}/>}</p>}
      {categoryPhotos[category.id] && <img loading="lazy" {...photoProps(categoryPhotos[category.id], '(max-width: 860px) 100vw, 290px')} alt=""/>}
    </header>
    <ul lang="de">{category.items.map(item => <li key={item.no + item.name}>
      <span className="rh-dish-no">{item.no}</span>
      <div><h3>{item.name}{item.codes && <Codes value={item.codes}/>}</h3>{item.text && <p>{item.text}</p>}</div>
      <span className="rh-dish-price">{item.price} €</span>
    </li>)}</ul>
  </section>;
}

/** /sushi/ shows photos only. Dishes and prices are on /speisekarte/#sushi. */
export function SushiPage({c}: PageProps) {
  const {title, intro, alt, gallery, served} = c.sushiPage;
  return <>
    <section className="rh-head">
      <img {...photoProps(photos.sushiHead, '(max-width: 860px) 100vw, 66vw')} alt={alt} fetchPriority="high"/>
      <div><h1>{title}</h1><p>{intro}</p><div className="rh-actions"><a className="rh-button" href={`${paths.menu}#sushi`}>{c.toSushi}</a></div></div>
    </section>
    <div className="rh-gallery">
      {sushiGallery.map(({size, src}, index) => <figure key={src} className={`is-${size}${index === 2 || index === 5 ? ' is-right' : ''}`}>
        <img loading="lazy" {...photoProps(src, {third: index ? '(max-width: 860px) 50vw, 33vw' : '(max-width: 860px) 100vw, 33vw', half: '50vw', full: '100vw'}[size])} alt={gallery[index].alt}/>
        <figcaption><h2>{gallery[index].title}</h2><p>{gallery[index].text}</p></figcaption>
      </figure>)}
    </div>
    <div className="rh-mosaic rh-mosaic-visit rh-served">
      <Photo src={photos.sushiServed} alt={served.alt}/>
      <section className="rh-panel">
        <h2>{served.title}</h2>
        <p>{served.text}</p>
        <div className="rh-actions">
          <a className="rh-button" href={paths.order}>{c.order}</a>
          <a className="rh-button rh-button-plain" href={paths.reserve}>{c.reserve}</a>
        </div>
      </section>
    </div>
  </>;
}

function Codes({value}: {value: string}) {
  return <sup className="rh-dish-codes">{value}</sup>;
}

export function ReservePage({c}: PageProps) {
  const [today, setToday] = useState('');
  const [date, setDate] = useState('');
  const [sent, setSent] = useState(false);
  const f = c.form;
  useEffect(() => setToday(new Date().toLocaleDateString('sv-SE')), []);
  const closed = restaurant.closedDates.includes(date);
  const times = date && !closed ? slots(new Date(`${date}T12:00`).getDay()) : [];

  // No reservation API yet: the request goes out as an e-mail from the guest's own mail app, nothing is stored here.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = (name: string) => String(new FormData(event.currentTarget).get(name) ?? '').trim();
    const day = new Date(`${date}T12:00`).toLocaleDateString('de-DE', {weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric'});
    const lines = ['Guten Tag,', '', 'ich möchte gern einen Tisch reservieren:', '', `Datum: ${day}`, `Uhrzeit: ${value('time')} Uhr`, `Personen: ${value('people')}`, `Name: ${value('name')}`, `Telefon: ${value('phone')}`, ...(value('note') ? [`Wünsche: ${value('note')}`] : []), '', 'Bitte bestätigen Sie mir die Reservierung.'];
    location.href = `mailto:${restaurant.email}?subject=${encodeURIComponent(`Reservierung ${day}, ${value('time')} Uhr`)}&body=${encodeURIComponent(lines.join('\r\n'))}`;
    setSent(true);
    track('reserve');
  };

  return <>
    <div className="rh-reserve">
      <section className="rh-panel">
        <h1>{c.reservePage.title}</h1>
        <p>{c.reservePage.intro}</p>
        <a className="rh-button rh-call" href={restaurant.phoneHref}><span>{c.reserveCall}</span> {restaurant.phone}</a>
        <form onSubmit={submit}>
          <label>{f.date}<input type="date" name="date" required min={today || undefined} value={date} onChange={event => setDate(event.target.value)}/></label>
          <label>{f.time}<select name="time" required disabled={!times.length} key={date} defaultValue="">
            <option value="" disabled>{closed ? f.closed : date ? '–' : f.pickDate}</option>
            {times.map(time => <option key={time}>{time}</option>)}
          </select></label>
          <label>{f.people}<input type="number" name="people" required min="1" max="120" defaultValue="2" inputMode="numeric"/></label>
          <label>{f.phone}<input type="tel" name="phone" required autoComplete="tel"/></label>
          <label className="is-wide">{f.name}<input name="name" required autoComplete="name"/></label>
          <label className="is-wide">{f.note}<textarea name="note" rows={3}/></label>
          <button className="rh-button rh-button-plain is-wide">{f.submit}</button>
          <p className="is-wide" role="status">{sent ? <>{f.sent} <a href={restaurant.phoneHref}>{restaurant.phone}</a></> : f.hint}</p>
        </form>
      </section>
      <div className="rh-photo"><img {...photoProps(photos.reserve, '(max-width: 860px) 100vw, 50vw')} alt={c.reservePage.alt} fetchPriority="high"/></div>
    </div>
    <div className="rh-mosaic rh-mosaic-visit">
      <Photo src={photos.feast} alt={c.feast.alt}/>
      <section className="rh-panel">
        <Hours title={c.hours} days={c.days}/>
        <ContactLinks/>
        <h2>{c.feast.title}</h2>
        {c.feast.text.map(text => <p key={text}>{text}</p>)}
        <a className="rh-button rh-button-plain" href={restaurant.route} target="_blank" rel="noopener noreferrer">{c.directions}</a>
      </section>
    </div>
  </>;
}

export function ContactPage({c}: PageProps) {
  return <>
  <div className="rh-mosaic rh-mosaic-visit rh-contact">
    <section className="rh-panel">
      <h1>{c.contact}</h1>
      <ContactLinks/>
      <Hours title={c.hours} days={c.days}/>
      <div className="rh-actions">
        <a className="rh-button" href={paths.reserve}>{c.reserve}</a>
        <a className="rh-button rh-button-plain" href={restaurant.route} target="_blank" rel="noopener noreferrer">{c.directions}</a>
      </div>
    </section>
    <Photo src={photos.teamMobile} alt={c.team.alt}/>
  </div>
  <section className="rh-arrival">
    <div><h2>{c.arrival.title}</h2>{c.arrival.text.map(text => <p key={text}>{text}</p>)}</div>
    <div>
      <h3>{c.arrival.towns}</h3>
      <ul>{nearby.map(({name, km}) => <li key={name}><a href={routeFrom(name)} target="_blank" rel="noopener noreferrer">{name}<span>{km} km</span></a></li>)}</ul>
      <p>{c.arrival.note}</p>
    </div>
  </section>
  </>;
}

/** Every half hour while the restaurant is open, the last one an hour before closing. */
function slots(day: number) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const ranges = restaurant.openings.find(({days}) => days.includes(day))?.times ?? [];
  return ranges.flatMap(([from, to]) => {
    const list: string[] = [];
    for (let at = minutes(from); at <= minutes(to) - 60; at += 30) list.push(`${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`);
    return list;
  });
}

export function NotFoundPage({c}: PageProps) {
  return <section className="rh-legal">
    <h1>{c.notFound.title}</h1>
    <p>{c.notFound.text}</p>
    <div className="rh-actions">
      <a className="rh-button" href={paths.menu}>{c.nav.menu}</a>
      <a className="rh-button rh-button-plain" href={paths.sushi}>{c.nav.sushi}</a>
      <a className="rh-button rh-button-plain" href={paths.reserve}>{c.reserve}</a>
    </div>
  </section>;
}
