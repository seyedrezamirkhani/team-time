import { render } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { useCurrentMinute } from './clock';
import { TeamEditor } from './editor';
import { TeamMap } from './map';
import {
  groupByCity, readRoster, readShowNames, sampleTeam, timeInZone,
  writeRoster, writeShowNames, type Teammate,
} from './model';
import './style.css';

const utcDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });

function App() {
  const now = useCurrentMinute();
  const [savedRoster, setSavedRoster] = useState(readRoster);
  const [showNames, setShowNames] = useState(readShowNames);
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

  function toggleNames() {
    setShowNames(!showNames);
    try {
      writeShowNames(!showNames);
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
          <label class="names-control">
            <input type="checkbox" role="switch" checked={showNames} onChange={toggleNames} />
            <span class="switch-track" aria-hidden="true" />
            <span>Show names</span>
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
            <div class="utc-clock">
              <span>{utcDate.format(now)}</span>
              <time dateTime={now.toISOString()}>{timeInZone(now, 'UTC')} <span>UTC</span></time>
            </div>
          </header>

          <TeamMap groups={groups} now={now} showNames={showNames} />

          <footer class="map-footer">
            {groups.length === 0
              ? <p>Add a teammate to light up their city.</p>
              : <span class="map-key"><span class="key-pin" aria-hidden="true" /> Team city</span>}
            <span class="map-key"><span class="key-night" aria-hidden="true" /> Night</span>
          </footer>
        </section>
      </main>

      <footer class="site-footer">
        <a href="https://www.geonames.org/">City data by GeoNames</a>
        <span aria-hidden="true"> · </span>
        <a href="https://www.naturalearthdata.com/">Map by Natural Earth</a>
      </footer>

      {editing && <TeamEditor roster={savedRoster ?? []} onChange={updateRoster} onClose={() => setEditing(false)} />}
    </div>
  );
}

render(<App />, document.getElementById('app')!);
