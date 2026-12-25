// "When would you like to pick up?", or have it brought, on the checkout: as soon as possible, or a time the shop still has free.
import {NativeSelect, NativeSelectOption} from '@/components/ui/native-select';
import {Label} from '@/components/ui/label';
import {clockTime, dayLabel, type Lang} from './lib/guest-time';
import type {PickupDay} from './lib/shop';

const TEXT: Record<Lang, {title: string; home: string; now: string; ready: (minutes: number) => string; there: (minutes: number) => string; later: string; choose: string; day: string; time: string}> = {
  de: {title: 'Abholzeit', home: 'Lieferzeit', now: 'So schnell wie möglich', ready: n => `Fertig in etwa ${n} Minuten`, there: n => `Bei dir in etwa ${n} Minuten`, later: 'Für später bestellen', choose: 'Tag und Uhrzeit wählen', day: 'Tag', time: 'Uhrzeit'},
  vi: {title: 'Giờ lấy món', home: 'Giờ giao', now: 'Càng sớm càng tốt', ready: n => `Xong sau khoảng ${n} phút`, there: n => `Tới nơi sau khoảng ${n} phút`, later: 'Hẹn giờ khác', choose: 'Chọn ngày và giờ', day: 'Ngày', time: 'Giờ'},
  en: {title: 'Pickup time', home: 'Delivery time', now: 'As soon as possible', ready: n => `Ready in about ${n} minutes`, there: n => `With you in about ${n} minutes`, later: 'Order for later', choose: 'Choose a day and time', day: 'Day', time: 'Time'},
};

export function PickupTime({days, value, soon, minutes, home = false, lang, onChange}: {
  days: PickupDay[];
  /** The chosen time; null for as soon as possible. */
  value: string | null;
  /** Whether an order right now is possible at all. */
  soon: boolean;
  minutes: number;
  /** The time is when a driver arrives. */
  home?: boolean;
  lang: Lang;
  onChange: (value: string | null) => void;
}) {
  const T = TEXT[lang];
  const day = days.find(({times}) => value && times.includes(value)) ?? days[0];
  const pickDay = (date: string) => {
    const next = days.find(entry => entry.date === date)!;
    // Keep the time of day when the other day has it too.
    onChange(next.times.find(time => clockTime(time, lang) === clockTime(value!, lang)) ?? next.times[0]);
  };
  return <section className="pc-section" aria-labelledby="pc-time-title">
    <h2 id="pc-time-title">{home ? T.home : T.title}</h2>
    {soon && <div className="pc-options" role="radiogroup" aria-labelledby="pc-time-title">
      <label className="pc-option" data-checked={!value || undefined}>
        <input type="radio" name="pc-time" checked={!value} onChange={() => onChange(null)}/>
        <span className="pc-radio" aria-hidden/>
        <span className="pc-option-copy"><b>{T.now}</b><small>{(home ? T.there : T.ready)(minutes)}</small></span>
      </label>
      {day && <label className="pc-option" data-checked={!!value || undefined}>
        <input type="radio" name="pc-time" checked={!!value} onChange={() => onChange(day.times[0])}/>
        <span className="pc-radio" aria-hidden/>
        <span className="pc-option-copy"><b>{T.later}</b><small>{T.choose}</small></span>
      </label>}
    </div>}
    {value && day && <div className="pc-fields pc-time">
      <Label>{T.day}
        <NativeSelect value={day.date} onChange={event => pickDay(event.target.value)}>
          {days.map(({date}) => <NativeSelectOption key={date} value={date}>{dayLabel(date, lang)}</NativeSelectOption>)}
        </NativeSelect>
      </Label>
      <Label>{T.time}
        <NativeSelect value={value} onChange={event => onChange(event.target.value)}>
          {day.times.map(time => <NativeSelectOption key={time} value={time}>{clockTime(time, lang)}</NativeSelectOption>)}
        </NativeSelect>
      </Label>
    </div>}
  </section>;
}
