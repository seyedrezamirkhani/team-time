import { render } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { calendarDate, calendarDay, minuteMs, useCurrentMinute } from './clock';
import { CompareTimes } from './comparison';
import { TeamEditor } from './editor';
import { TeamClocks } from './map';
import {
  groupByCity, readDisplaySettings, readRoster, sampleTeam, timeInZone,
  writeDisplaySetting, writeRoster, type DisplaySettings, type ReferenceTime, type Teammate,
} from './model';
import './style.css';

function ReferenceClock({ instant, mode, timeZone, zoneLabel, comparing, onChange, onToggleComparison }: {
  instant: Date;
  mode: ReferenceTime;
  timeZone: string;
  zoneLabel?: string;
  comparing: boolean;
  onChange: (mode: ReferenceTime) => void;
  onToggleComparison: () => void;
}) {
  const dateFormat = useMemo(() => new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', day: 'numeric', month: 'short',
  }), [timeZone]);

  return (
    <div class="reference-clock">
      <span class="reference-date">{dateFormat.format(instant)}</span>
      <time dateTime={instant.toISOString()}>
        {timeInZone(instant, timeZone)}
        {zoneLabel && <> <span>{zoneLabel}</span></>}
      </time>
      <div class="reference-actions">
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
        <button
          type="button"
          class="compare-button"
          aria-expanded={comparing}
          aria-controls={comparing ? 'compare-times' : undefined}
          onClick={onToggleComparison}
        >
          {comparing ? 'Back to now' : 'Compare times'}
        </button>
      </div>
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
  const [comparison, setComparison] = useState<Date | null>(null);
  const instant = comparison ?? now;
  const referenceZone = referenceTime === 'utc' ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zoneFormat = useMemo(() => new Intl.DateTimeFormat('en-GB', {
    timeZone: referenceZone, timeZoneName: 'short',
  }), [referenceZone]);
  const zoneLabel = referenceTime === 'utc'
    ? 'UTC'
    : zoneFormat.formatToParts(instant).find(({ type }) => type === 'timeZoneName')?.value;
  const comparisonDay = comparison ? calendarDay(calendarDate(comparison, referenceZone)) : undefined;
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
              <h2 id="map-title">{comparison ? 'Compare team times' : 'The team right now'}</h2>
              <div class="team-summary">
                {savedRoster === null && <span class="sample-badge">Sample team</span>}
                <span>{groups.length} {groups.length === 1 ? 'city' : 'cities'} · {roster.length} {roster.length === 1 ? 'teammate' : 'teammates'}</span>
              </div>
            </div>
            <ReferenceClock
              instant={instant}
              mode={referenceTime}
              timeZone={referenceZone}
              zoneLabel={zoneLabel}
              comparing={comparison !== null}
              onChange={(mode) => updateDisplay('reference-time', mode)}
              onToggleComparison={() => setComparison(comparison ? null : new Date(Math.floor(now.getTime() / minuteMs) * minuteMs))}
            />
          </header>

          {comparison && (
            <CompareTimes
              key={referenceTime}
              now={now}
              instant={comparison}
              mode={referenceTime}
              timeZone={referenceZone}
              zoneLabel={zoneLabel}
              onChange={setComparison}
            />
          )}
          <TeamClocks groups={groups} instant={instant} showNames={showNames} showMap={showMap} comparisonDay={comparisonDay} />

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
