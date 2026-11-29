import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadCityIndex, searchCities, type SearchCity } from './city-search';
import { cityLabel, timeInZone, type City, type Teammate } from './model';

type EditorProps = {
  roster: Teammate[];
  onChange: (roster: Teammate[]) => boolean;
  onClose: () => void;
};

export function TeamEditor({ roster, onChange, onClose }: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [index, setIndex] = useState<SearchCity[]>([]);
  const [indexState, setIndexState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [error, setError] = useState('');
  const matches = useMemo(() => focused && !city ? searchCities(index, query) : [], [focused, city, index, query]);
  const showList = matches.length > 0;

  useLayoutEffect(() => {
    dialog.current?.showModal();
    nameInput.current?.focus();
  }, []);

  useEffect(() => {
    let current = true;
    loadCityIndex().then((cities) => {
      if (!current) return;
      setIndex(cities);
      setIndexState('ready');
    }).catch(() => {
      if (current) setIndexState('error');
    });
    return () => { current = false; };
  }, [attempt]);

  function selectCity(selected: City) {
    setCity({
      id: selected.id, name: selected.name, region: selected.region, country: selected.country,
      latitude: selected.latitude, longitude: selected.longitude, timeZone: selected.timeZone,
    });
    setQuery(cityLabel(selected));
    setActiveIndex(-1);
    setError('');
  }

  function handleCityKeys(event: KeyboardEvent) {
    if (!showList) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setFocused(false);
      setActiveIndex(-1);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = activeIndex < 0
        ? (step === 1 ? 0 : matches.length - 1)
        : (activeIndex + step + matches.length) % matches.length;
      setActiveIndex(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      selectCity(matches[activeIndex]);
    }
  }

  function resetForm() {
    setName('');
    setCity(null);
    setQuery('');
    setEditingId(null);
    setActiveIndex(-1);
    setError('');
  }

  function saveTeammate(event: SubmitEvent) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter a teammate’s name.');
      nameInput.current?.focus();
      return;
    }
    if (!city) {
      setError('Choose a city from the search results.');
      return;
    }
    try {
      timeInZone(new Date(0), city.timeZone);
    } catch {
      setError('This browser doesn’t support the selected time zone.');
      return;
    }

    const teammate = { id: editingId ?? crypto.randomUUID(), name: cleanName, city };
    const next = editingId
      ? roster.map((person) => person.id === editingId ? teammate : person)
      : [...roster, teammate];
    if (!onChange(next)) {
      setError('The browser couldn’t save your team. Check whether site storage is enabled.');
      return;
    }
    resetForm();
    nameInput.current?.focus();
  }

  function edit(person: Teammate) {
    setEditingId(person.id);
    setName(person.name);
    selectCity(person.city);
    nameInput.current?.focus();
  }

  function remove(person: Teammate) {
    if (!onChange(roster.filter(({ id }) => id !== person.id))) {
      setError('The browser couldn’t save your change.');
      return;
    }
    if (editingId === person.id) resetForm();
    setError('');
    nameInput.current?.focus();
  }

  return (
    <dialog class="editor" ref={dialog} aria-labelledby="editor-title" aria-describedby="editor-privacy" onClose={onClose}>
      <div class="editor-heading">
        <h2 id="editor-title">Edit team</h2>
        <button class="icon-button" type="button" aria-label="Close editor" onClick={() => dialog.current?.close()}>×</button>
      </div>
      <p class="editor-privacy" id="editor-privacy">Your teammates’ names and cities are saved only in this browser.</p>
      <form class="editor-form" onSubmit={saveTeammate}>
        <label class="field">
          <span>Teammate name</span>
          <input ref={nameInput} value={name} maxLength={60} autoComplete="off" placeholder="e.g. Maya" onInput={(event) => setName(event.currentTarget.value)} />
        </label>
        <div class="field city-field">
          <label for={`${listId}-input`}>City</label>
          <input
            id={`${listId}-input`}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls={showList ? listId : undefined}
            aria-activedescendant={showList && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off"
            placeholder="Search by city or country"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => { setFocused(false); setActiveIndex(-1); }}
            onKeyDown={handleCityKeys}
            onInput={(event) => {
              setCity(null);
              setQuery(event.currentTarget.value);
              setFocused(true);
              setActiveIndex(-1);
              setError('');
            }}
          />
          {showList && (
            <ul class="city-options" id={listId} role="listbox" aria-label="Matching cities">
              {matches.map((result, index) => (
                <li
                  key={result.id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectCity(result)}
                >
                  {cityLabel(result)}
                </li>
              ))}
            </ul>
          )}
          {indexState === 'loading' && <small role="status">Loading cities…</small>}
          {indexState === 'error' && (
            <small role="status">
              City search is unavailable.{' '}
              <button type="button" class="text-button" onClick={() => { setIndexState('loading'); setAttempt(attempt + 1); }}>Retry</button>
            </small>
          )}
          {focused && !city && query.trim().length > 0 && indexState === 'ready' && !showList && (
            <small role="status">No cities found. Try a city or country name.</small>
          )}
        </div>
        {error && <p class="form-error" role="alert">{error}</p>}
        <div class="form-actions">
          <button class="primary-button" type="submit">{editingId ? 'Save changes' : 'Add teammate'}</button>
          {editingId && <button class="secondary-button" type="button" onClick={resetForm}>Cancel edit</button>}
        </div>
      </form>
      {roster.length > 0 && (
        <ul class="roster" aria-label="Teammates">
          {roster.map((person) => (
            <li key={person.id}>
              <div class="roster-person">
                <strong>{person.name}</strong>
                <span>{cityLabel(person.city)}</span>
              </div>
              <button class="text-button" type="button" aria-label={`Edit ${person.name}`} onClick={() => edit(person)}>Edit</button>
              <button class="text-button remove-button" type="button" aria-label={`Remove ${person.name}`} onClick={() => remove(person)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
}
