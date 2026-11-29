import type { City } from './model';

type CityRow = [number, string, string, string, number, number, string, string];
export type SearchCity = City & { searchText: string; nameSearchText: string };

function normalize(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

let indexRequest: Promise<SearchCity[]> | undefined;

export function loadCityIndex(): Promise<SearchCity[]> {
  indexRequest ??= fetch(`${import.meta.env.BASE_URL}cities.json`)
    .then(async (response) => {
      if (!response.ok) throw new Error('City index could not be loaded.');
      const rows: CityRow[] = await response.json();
      return rows.map(([id, name, region, country, latitude, longitude, timeZone, alternative]) => ({
        id, name, region, country, latitude, longitude, timeZone,
        searchText: normalize(`${name} ${alternative} ${region} ${country}`),
        nameSearchText: normalize(name),
      }));
    })
    .catch((error: unknown) => {
      indexRequest = undefined;
      throw error;
    });
  return indexRequest;
}

export function searchCities(index: SearchCity[], query: string): SearchCity[] {
  const text = normalize(query.trim());
  if (!text) return [];

  const terms = text.split(/[\s,]+/).filter(Boolean);
  if (!terms.length) return [];

  const exact: SearchCity[] = [];
  const prefix: SearchCity[] = [];
  const related: SearchCity[] = [];
  const limit = 7;
  for (const city of index) {
    if (!terms.every((term) => city.searchText.includes(term))) continue;

    const matches = city.nameSearchText === text
      ? exact
      : city.nameSearchText.startsWith(terms[0]) ? prefix : related;
    if (matches.length < limit) matches.push(city);
    if (exact.length === limit) break;
  }
  return [...exact, ...prefix, ...related].slice(0, limit);
}
