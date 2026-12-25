// The sheet that opens from a dish: photo, description, choices and the button that puts it into the basket.
import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {QuantityControl} from './QuantityControl';
import type {OptionGroup} from './domain/options';
import {additiveText, allergenText, FACTS, markText} from './lib/allergens';
import {hasChoice, MAX_QUANTITY, presetOptions, price, startingPrice, type CartLine} from './lib/cart';
import {HEAT_NOTE, localize, money, spiceLabel, spiceOf} from './lib/dish';
import {berlinDate, dayLabel, langOf, type Lang} from './lib/guest-time';
import type {PublicMenuItem} from './lib/menu';
import {translateMenuText} from './lib/menu-translations';
import {phoneHref} from './lib/shop';

export const DISH_TEXT: Record<Lang, {
  required: string; optional: string; choose: (n: number) => string; between: (from: number, to: number) => string; upTo: (n: number) => string; atLeast: (n: number) => string;
  missing: string; soldOut: string; back: (day: string) => string; from: string; update: string; paused: string;
}> = {
  de: {
    required: 'Pflicht', optional: 'Optional', choose: n => `${n} wählen`, between: (from, to) => `${from} bis ${to} wählen`, upTo: n => `bis zu ${n}`, atLeast: n => `mindestens ${n}`,
    missing: 'Bitte wählen', soldOut: 'Ausverkauft', back: day => `Wieder da: ${day}`, from: 'ab', update: 'Übernehmen', paused: 'Zurzeit nicht bestellbar',
  },
  vi: {
    required: 'Bắt buộc', optional: 'Không bắt buộc', choose: n => `chọn ${n}`, between: (from, to) => `chọn ${from} đến ${to}`, upTo: n => `tối đa ${n}`, atLeast: n => `ít nhất ${n}`,
    missing: 'Mời bạn chọn', soldOut: 'Hết món', back: day => `Có lại: ${day}`, from: 'từ', update: 'Cập nhật', paused: 'Tạm ngừng nhận đơn',
  },
  en: {
    required: 'Required', optional: 'Optional', choose: n => `choose ${n}`, between: (from, to) => `choose ${from} to ${to}`, upTo: n => `up to ${n}`, atLeast: n => `at least ${n}`,
    missing: 'Please choose', soldOut: 'Sold out', back: day => `Back: ${day}`, from: 'from', update: 'Update', paused: 'Currently unavailable',
  },
};

function rule({minSelect: min, maxSelect: max}: OptionGroup, lang: Lang): string {
  const T = DISH_TEXT[lang];
  if (!min) return max > 1 ? `${T.optional}, ${T.upTo(max)}` : T.optional;
  if (min === max) return min === 1 ? T.required : `${T.required}, ${T.choose(min)}`;
  return `${T.required}, ${max ? T.between(min, max) : T.atLeast(min)}`;
}

/** What the shop states is in the dish, or that it has said nothing yet: silence must not read like "none". */
function Facts({codes, lang, phone}: {codes: string[] | null; lang: Lang; phone: string}) {
  const F = FACTS[lang];
  const additives = codes && additiveText(codes, lang);
  return <div className="om-facts">
    {codes && <dl>
      <div><dt>{F.allergens}:</dt> <dd>{allergenText(codes, lang) || F.none}</dd></div>
      {additives && <div><dt>{F.additives}:</dt> <dd>{additives}</dd></div>}
    </dl>}
    <small>{codes ? F.source : F.unknown}{phone ? <>: <a href={phoneHref(phone)}>{phone}</a></> : '.'}</small>
  </div>;
}

export function DishSheet({item, offer, language, phone, image, line, inCart, paused, onStep, onAdd, onClose}: {
  item: PublicMenuItem;
  /** What an offer does for this dish, in a few words. */
  offer: string;
  language: string;
  /** Where a guest with an allergy can ask. */
  phone: string;
  image: {src: string; logo: boolean} | null;
  /** The basket line being changed, when the sheet was opened from the basket. */
  line?: CartLine;
  /** For a dish without choices: how many are in the basket already. */
  inCart: number;
  paused: boolean;
  onStep: (delta: number) => void;
  onAdd: (options: string[], quantity: number) => void;
  onClose: () => void;
}) {
  const {t} = useTranslation();
  const lang = langOf(language);
  const T = DISH_TEXT[lang];
  const groups = item.optionGroups;
  const card = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState(() => line ? line.options.map(option => option.id) : presetOptions(groups));
  const [quantity, setQuantity] = useState(line?.quantity ?? 1);
  const [missing, setMissing] = useState('');

  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const from = document.activeElement;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    card.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      if (from instanceof HTMLElement) from.focus({preventScroll: true});
    };
  }, []);

  const picked = (group: OptionGroup) => group.options.filter(option => chosen.includes(option.id));
  const toggle = (group: OptionGroup, id: string) => {
    const others = chosen.filter(value => !group.options.some(option => option.id === value));
    const mine = picked(group).map(option => option.id);
    setMissing('');
    if (group.maxSelect === 1) setChosen(mine.includes(id) && !group.minSelect ? others : [...others, id]);
    else if (mine.includes(id)) setChosen([...others, ...mine.filter(value => value !== id)]);
    else if (!group.maxSelect || mine.length < group.maxSelect) setChosen([...chosen, id]);
  };
  const extra = groups.flatMap(picked).reduce((sum, option) => sum + option.price_cents, 0) / 100;
  const each = price(item) + extra;
  const add = () => {
    const open = groups.find(group => picked(group).length < group.minSelect);
    if (!open) return onAdd(chosen, quantity);
    setMissing(open.id);
    document.getElementById('om-choice-' + open.id)?.scrollIntoView({block: 'center', behavior: 'smooth'});
  };

  const name = localize(item, 'name', language);
  const description = localize(item, 'description', language);
  const heat = spiceOf(item);
  const marks = markText(item.marks, lang);
  const choices = hasChoice(groups);
  const start = startingPrice(item);
  return <div className="om-sheet" role="dialog" aria-modal="true" aria-label={name}
    onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="om-sheet-card" ref={card} tabIndex={-1}>
      <button type="button" className="om-sheet-x" onClick={onClose} aria-label={t('close')}>✕</button>
      {image && <div className={'om-sheet-media' + (image.logo ? ' is-logo' : '')}>
        <img src={image.src} alt="" onError={event => { event.currentTarget.style.visibility = 'hidden'; }}/>
      </div>}
      <div className="om-sheet-body">
        <h2 className="om-sheet-title">{name}</h2>
        {offer && <span className="om-offer">{offer}</span>}
        {marks.length > 0 && <div className="om-sheet-marks">{marks.map(mark => <span key={mark}>{mark}</span>)}</div>}
        {heat > 0 && <div className="om-sheet-heat">
          <span className="om-heat-chip">{'🌶️'.repeat(heat)} {spiceLabel(heat, language)}</span>
          <p className="om-heat-note">{HEAT_NOTE[lang]}</p>
        </div>}
        {description && <p className="om-sheet-desc">{description}</p>}
        <Facts codes={item.allergens} lang={lang} phone={phone}/>
        {groups.map(group => {
          const single = group.minSelect === 1 && group.maxSelect === 1;
          const full = group.maxSelect > 1 && picked(group).length >= group.maxSelect;
          return <fieldset className="om-choice" id={'om-choice-' + group.id} key={group.id} data-missing={missing === group.id || undefined}>
            <legend>{translateMenuText(group.name, language)}<span>{missing === group.id ? T.missing : rule(group, lang)}</span></legend>
            {group.options.map(option => {
              const checked = chosen.includes(option.id);
              return <label key={option.id} data-checked={checked || undefined} data-soldout={option.soldOut || undefined}>
                <input type={single ? 'radio' : 'checkbox'} name={group.id} checked={checked}
                  disabled={option.soldOut || (full && !checked)} onChange={() => toggle(group, option.id)}/>
                <i className={single ? 'is-radio' : undefined} aria-hidden/>
                <span>{translateMenuText(option.name, language)}</span>
                <small>{option.soldOut ? T.soldOut : option.price_cents ? '+' + money(option.price_cents / 100) : ''}</small>
              </label>;
            })}
          </fieldset>;
        })}
      </div>
      <div className="om-sheet-foot">
        {item.soldOut || paused || !choices
          ? <>
              <div className="om-sheet-price"><strong>{start.varies && T.from + ' '}{money(start.amount)}</strong>{price(item) < item.price && <del>{money(item.price)}</del>}</div>
              {item.soldOut ? <span className="om-sheet-paused">{T.soldOut}{item.backAt && ' · ' + T.back(dayLabel(berlinDate(new Date(item.backAt)), lang))}</span>
                : paused ? <span className="om-sheet-paused">{T.paused}</span>
                : inCart > 0 ? <QuantityControl name={name} quantity={inCart} onChange={onStep}/>
                : <button type="button" className="om-sheet-add" onClick={() => onStep(1)}>{t('add')} · {money(start.amount)}</button>}
            </>
          : <>
              <QuantityControl name={name} quantity={quantity} onChange={delta => setQuantity(Math.min(MAX_QUANTITY, Math.max(1, quantity + delta)))}/>
              <button type="button" className="om-sheet-add is-wide" onClick={add}><span>{line ? T.update : t('add')}</span><b>{money(each * quantity)}</b></button>
            </>}
      </div>
    </div>
  </div>;
}
