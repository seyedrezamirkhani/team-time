import { useEffect, useState } from 'preact/hooks';

export const minuteMs = 60_000;
const dayMs = 24 * 60 * minuteMs;
const calendarFormatters = new Map<string, Intl.DateTimeFormat>();

export function calendarDate(instant: Date, timeZone: string): string {
  let formatter = calendarFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    });
    calendarFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(instant);
  const year = parts.find(({ type }) => type === 'year')!.value.padStart(4, '0');
  const month = parts.find(({ type }) => type === 'month')!.value;
  const day = parts.find(({ type }) => type === 'day')!.value;
  return `${year}-${month}-${day}`;
}

export function calendarDay(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / dayMs;
}

export function nextCalendarDate(date: string): string {
  return new Date((calendarDay(date) + 1) * dayMs).toISOString().split('T')[0];
}

export function useCurrentMinute(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;

      const instant = new Date();
      setNow(instant);
      timer = window.setTimeout(refresh, minuteMs - instant.getTime() % minuteMs);
    }

    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return now;
}
