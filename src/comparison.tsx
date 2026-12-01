import { useMemo, useRef, useState } from 'preact/hooks';
import { calendarDate, minuteMs, nextCalendarDate } from './clock';
import { timeInZone, type ReferenceTime } from './model';

function referenceInstant(date: string, time: string, mode: ReferenceTime): Date {
  return new Date(`${date}T${time}:00${mode === 'utc' ? 'Z' : ''}`);
}

const browserLocales = navigator.languages.length ? navigator.languages : navigator.language;
const dateFieldFormat = new Intl.DateTimeFormat(browserLocales, {
  calendar: 'gregory', timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
});

function ComparisonDate({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [useNative, setUseNative] = useState(() => typeof HTMLInputElement.prototype.showPicker !== 'function');
  const localizedDate = dateFieldFormat.format(new Date(`${date}T00:00:00Z`));

  function openCalendar() {
    const field = input.current;
    if (!field) return;

    try {
      field.showPicker();
    } catch {
      setUseNative(true);
      requestAnimationFrame(() => field.focus());
    }
  }

  return (
    <div class="comparison-field">
      <span id="comparison-date-label">Date</span>
      <div class="comparison-date">
        {!useNative && (
          <button
            type="button"
            class="comparison-date-button"
            aria-labelledby="comparison-date-label comparison-date-value"
            onClick={openCalendar}
          >
            <span id="comparison-date-value">{localizedDate}</span>
            <span class="calendar-icon" aria-hidden="true" />
          </button>
        )}
        <input
          ref={input}
          type="date"
          lang={navigator.language}
          class={useNative ? undefined : 'comparison-date-picker'}
          aria-labelledby={useNative ? 'comparison-date-label' : undefined}
          aria-hidden={useNative ? undefined : true}
          tabIndex={useNative ? undefined : -1}
          value={date}
          onInput={(event) => onChange(event.currentTarget.value)}
          onBlur={(event) => { event.currentTarget.value = date; }}
        />
      </div>
    </div>
  );
}

type ComparisonProps = {
  now: Date;
  instant: Date;
  mode: ReferenceTime;
  timeZone: string;
  zoneLabel?: string;
  onChange: (instant: Date) => void;
};

export function CompareTimes({ now, instant, mode, timeZone, zoneLabel, onChange }: ComparisonProps) {
  const [notice, setNotice] = useState('');
  const date = calendarDate(instant, timeZone);
  const time = timeInZone(instant, timeZone);
  const today = calendarDate(now, timeZone);
  const start = referenceInstant(date, '00:00', mode).getTime();
  const end = referenceInstant(nextCalendarDate(date), '00:00', mode).getTime();
  // Each slider position represents a real minute, including both passes through a repeated hour.
  const lastMinute = Math.ceil((end - start) / minuteMs) - 1;
  const minute = Math.floor((instant.getTime() - start) / minuteMs);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  }), [timeZone]);
  const dayLabel = date === today ? 'Today' : date === nextCalendarDate(today) ? 'Tomorrow' : dateFormat.format(instant);
  const modeLabel = mode === 'utc' ? 'UTC' : 'Your time';

  function changeDateTime(nextDate: string, nextTime: string) {
    if (!nextDate || !nextTime || (nextDate === date && nextTime === time)) return;

    const next = referenceInstant(nextDate, nextTime, mode);
    if (!Number.isFinite(next.getTime()) || !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
      setNotice('Choose a valid date with a four-digit year.');
      return;
    }

    const adjustedDate = calendarDate(next, timeZone);
    const adjustedTime = timeInZone(next, timeZone);
    const adjusted = adjustedDate !== nextDate || adjustedTime !== nextTime;
    setNotice(adjusted
      ? `The clock change skips ${nextTime} on ${nextDate}. Showing ${adjustedTime} on ${adjustedDate}.`
      : '');
    onChange(next);
  }

  return (
    <section class="comparison" id="compare-times" aria-label="Compare times">
      <p class="comparison-instant">
        <strong>{dayLabel}, {time}</strong>
        <span>{modeLabel}</span>
      </p>
      <div class="comparison-controls">
        <div class="comparison-fields">
          <ComparisonDate date={date} onChange={(nextDate) => changeDateTime(nextDate, time)} />
          <label class="comparison-field">
            <span>Time</span>
            <input
              type="time"
              value={time}
              onInput={(event) => changeDateTime(date, event.currentTarget.value)}
              onBlur={(event) => { event.currentTarget.value = time; }}
            />
          </label>
        </div>
        <label class="comparison-slider">
          <span>Time of day</span>
          <input
            type="range"
            min={0}
            max={lastMinute}
            value={minute}
            aria-valuetext={[time, zoneLabel].filter(Boolean).join(' ')}
            onInput={(event) => {
              setNotice('');
              onChange(new Date(start + event.currentTarget.valueAsNumber * minuteMs));
            }}
          />
          <span class="comparison-endpoints" aria-hidden="true">
            <span>{timeInZone(new Date(start), timeZone)}</span>
            <span>{timeInZone(new Date(start + lastMinute * minuteMs), timeZone)}</span>
          </span>
        </label>
      </div>
      {notice && <p class="comparison-notice" role="status">{notice}</p>}
    </section>
  );
}
