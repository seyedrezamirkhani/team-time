import { render } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { useCurrentMinute } from './clock';
import { TeamEditor } from './editor';
import { TeamClocks } from './map';
import {
  groupByCity, readDisplaySettings, readRoster, sampleTeam, timeInZone,
  writeDisplaySetting, writeRoster, type DisplaySettings, type ReferenceTime, type Teammate,
} from './model';
import './style.css';

function ReferenceClock({ now, mode, onChange }: {
  now: Date;
  mode: ReferenceTime;
  onChange: (mode: ReferenceTime) => void;
}) {
  const timeZone = mode === 'utc' ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateFormat = useMemo(() => new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', day: 'numeric', month: 'short',
  }), [timeZone]);
  const zoneFormat = useMemo(() => new Intl.DateTimeFormat('en-GB', {
    timeZone, timeZoneName: 'short',
  }), [timeZone]);
  const zoneLabel = mode === 'utc'
    ? 'UTC'
    : zoneFormat.formatToParts(now).find(({ type }) => type === 'timeZoneName')?.value;

  return (
    <div class="reference-clock">
      <span class="reference-date">{dateFormat.format(now)}</span>
      <time dateTime={now.toISOString()}>
        {timeInZone(now, timeZone)}
        {zoneLabel && <> <span>{zoneLabel}</span></>}
      </time>
      <fieldset class="reference-control" aria-label="Reference time">
        <label>
          <input type="radio" name="reference-time" value="local" checked={mode === 'local'} onChange={() => onChange('local')} />
          <span>Your time</span>
        </label>
        <label>
          <input type="radio" name="reference-time" value="utc" checked={mode === 'utc'} onChange={() => onChange('utc')} />
          <span>UTC</span>
        </label>
      </fieldset>
    </div>
  );
}

function App() {
  const now = useCurrentMinute();
  const [savedRoster, setSavedRoster] = useState(readRoster);
  const [display, setDisplay] = useState(readDisplaySettings);
  const { 'show-names': showNames, 'show-map': showMap, 'reference-time': referenceTime } = display;
  const [editing, setEditing] = useState(false);
  const [settingsError, setSettingsError] = useState(false);
  const roster = savedRoster ?? sampleTeam;
  const groups = useMemo(() => groupByCity(roster), [roster]);

  function updateRoster(next: Teammate[]): boolean {
    try {
      writeRoster(next);
      setSavedRoster(next);
      return true;
    } catch {
      return false;
    }
  }

  function updateDisplay<Key extends keyof DisplaySettings>(setting: Key, value: DisplaySettings[Key]) {
    setDisplay((current) => ({ ...current, [setting]: value }));
    try {
      writeDisplaySetting(setting, value);
      setSettingsError(false);
    } catch {
      setSettingsError(true);
    }
  }

  return (
    <div class="dashboard">
      <header class="site-header">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true"><span /></span>
          <h1>Team Time</h1>
        </div>
        <div class="controls">
          <label class="display-control">
            <input
              type="checkbox"
              role="switch"
              checked={showNames}
              onChange={(event) => updateDisplay('show-names', event.currentTarget.checked)}
            />
            <span class="switch-track" aria-hidden="true" />
            <span>Show names</span>
          </label>
          <label class="display-control">
            <input
              type="checkbox"
              role="switch"
              checked={showMap}
              onChange={(event) => updateDisplay('show-map', event.currentTarget.checked)}
            />
            <span class="switch-track" aria-hidden="true" />
            <span>Show map</span>
          </label>
          <button class="primary-button edit-button" type="button" onClick={() => setEditing(true)}>
            <span class="edit-mark" aria-hidden="true">+</span> Edit team
          </button>
        </div>
      </header>

      <main>
        {settingsError && <p class="settings-error" role="status">Your display preference couldn’t be saved in this browser.</p>}
        <section class="clock-panel" aria-labelledby="map-title">
          <header class="panel-header">
            <div>
              <h2 id="map-title">The team right now</h2>
              <div class="team-summary">
                {savedRoster === null && <span class="sample-badge">Sample team</span>}
                <span>{groups.length} {groups.length === 1 ? 'city' : 'cities'} · {roster.length} {roster.length === 1 ? 'teammate' : 'teammates'}</span>
              </div>
            </div>
            <ReferenceClock now={now} mode={referenceTime} onChange={(mode) => updateDisplay('reference-time', mode)} />
          </header>

          <TeamClocks groups={groups} now={now} showNames={showNames} showMap={showMap} />

          {showMap && (
            <footer class="map-footer">
              {groups.length === 0
                ? <p>Add a teammate to light up their city.</p>
                : <span class="map-key"><span class="key-pin" aria-hidden="true" /> Team city</span>}
              <span class="map-key"><span class="key-night" aria-hidden="true" /> Night</span>
            </footer>
          )}
          {!showMap && groups.length === 0 && (
            <p class="empty-clocks">Add a teammate to see their local time.</p>
          )}
        </section>
      </main>

      <footer class="site-footer">
        <details class="footer-privacy">
          <summary>Privacy</summary>
          <p>Your teammates’ names and cities are saved only in this browser. Clearing this site’s browser data removes your saved roster.</p>
        </details>
        <div>
          <a href="https://www.geonames.org/">City data by GeoNames</a>
          {showMap && (
            <>
              <span aria-hidden="true"> · </span>
              <a href="https://www.naturalearthdata.com/">Map by Natural Earth</a>
            </>
          )}
        </div>
      </footer>

      {editing && <TeamEditor roster={savedRoster ?? []} onChange={updateRoster} onClose={() => setEditing(false)} />}
    </div>
  );
}

render(<App />, document.getElementById('app')!);
