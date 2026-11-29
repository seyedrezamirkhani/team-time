export type City = {
  id: number;
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  timeZone: string;
};

export type Teammate = { id: string; name: string; city: City };
export type CityGroup = { city: City; teammates: Teammate[] };

export type ReferenceTime = 'local' | 'utc';
export type DisplaySettings = {
  'show-names': boolean;
  'show-map': boolean;
  'reference-time': ReferenceTime;
};

const storagePrefix = 'team-time:v1:';
const rosterKey = storagePrefix + 'roster';

const sampleLocations: [City, string[]][] = [
  [
    { id: 5391959, name: 'San Francisco', region: 'California', country: 'United States', latitude: 37.7749, longitude: -122.4194, timeZone: 'America/Los_Angeles' },
    ['Avery'],
  ],
  [
    { id: 5128581, name: 'New York', region: 'New York', country: 'United States', latitude: 40.7143, longitude: -74.006, timeZone: 'America/New_York' },
    ['Alex', 'Jordan'],
  ],
  [
    { id: 2643743, name: 'London', region: 'England', country: 'United Kingdom', latitude: 51.5085, longitude: -0.1257, timeZone: 'Europe/London' },
    ['Maya', 'Tom', 'Sam'],
  ],
  [
    { id: 1277333, name: 'Bengaluru', region: 'Karnataka', country: 'India', latitude: 12.9719, longitude: 77.5937, timeZone: 'Asia/Kolkata' },
    ['Priya'],
  ],
  [
    { id: 2147714, name: 'Sydney', region: 'New South Wales', country: 'Australia', latitude: -33.8679, longitude: 151.2073, timeZone: 'Australia/Sydney' },
    ['Jamie'],
  ],
];

export const sampleTeam = sampleLocations.flatMap(([city, names]) =>
  names.map((name, index) => ({ id: `sample-${city.id}-${index}`, name, city })),
);

export function groupByCity(roster: Teammate[]): CityGroup[] {
  const groups = new Map<number, CityGroup>();
  for (const teammate of roster) {
    const group = groups.get(teammate.city.id);
    if (group) {
      group.teammates.push(teammate);
    } else {
      groups.set(teammate.city.id, { city: teammate.city, teammates: [teammate] });
    }
  }
  return [...groups.values()].sort((a, b) => a.city.longitude - b.city.longitude);
}

export function cityLabel(city: City): string {
  return [...new Set([city.name, city.region, city.country].filter(Boolean))].join(', ');
}

const formatters = new Map<string, Intl.DateTimeFormat>();

export function timeInZone(instant: Date, timeZone: string): string {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter.format(instant);
}

function isCity(value: unknown): value is City {
  if (value === null || typeof value !== 'object') return false;
  const city = value as Partial<City>;
  if (
    typeof city.id !== 'number' || !Number.isSafeInteger(city.id) ||
    typeof city.name !== 'string' || !city.name.trim() ||
    typeof city.region !== 'string' || typeof city.country !== 'string' ||
    typeof city.latitude !== 'number' || !Number.isFinite(city.latitude) || Math.abs(city.latitude) > 90 ||
    typeof city.longitude !== 'number' || !Number.isFinite(city.longitude) || Math.abs(city.longitude) > 180 ||
    typeof city.timeZone !== 'string'
  ) return false;

  try {
    timeInZone(new Date(0), city.timeZone);
    return true;
  } catch {
    return false;
  }
}

function isTeammate(value: unknown): value is Teammate {
  if (value === null || typeof value !== 'object') return false;
  const person = value as Partial<Teammate>;
  return typeof person.id === 'string' && !!person.id &&
    typeof person.name === 'string' && !!person.name.trim() && isCity(person.city);
}

export function readRoster(): Teammate[] | null {
  try {
    const saved = localStorage.getItem(rosterKey);
    if (saved === null) return null;

    const value: unknown = JSON.parse(saved);
    if (Array.isArray(value)) return value.filter(isTeammate);
  } catch {
    // The sample is usable with a fresh or restricted browser profile.
  }
  return null;
}

export function readDisplaySettings(): DisplaySettings {
  try {
    return {
      'show-names': localStorage.getItem(storagePrefix + 'show-names') !== 'false',
      'show-map': localStorage.getItem(storagePrefix + 'show-map') !== 'false',
      'reference-time': localStorage.getItem(storagePrefix + 'reference-time') === 'utc' ? 'utc' : 'local',
    };
  } catch {
    return { 'show-names': true, 'show-map': true, 'reference-time': 'local' };
  }
}

export function writeRoster(roster: Teammate[]): void {
  localStorage.setItem(rosterKey, JSON.stringify(roster));
}

export function writeDisplaySetting<Key extends keyof DisplaySettings>(setting: Key, value: DisplaySettings[Key]): void {
  localStorage.setItem(storagePrefix + setting, String(value));
}
