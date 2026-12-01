import { geoCircle, geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import type { ComponentProps } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { century, declination, equationOfTime } from 'solar-calculator';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldData from 'world-atlas/land-110m.json';
import { calendarDate, calendarDay } from './clock';
import { timeInZone, type CityGroup } from './model';

const world = worldData as unknown as Topology<{ land: GeometryCollection }>;
const land = feature(world, world.objects.land);
const graticule = geoGraticule10();
const sphere = { type: 'Sphere' } as const;
const dayMs = 86_400_000;
const cityAccents = [
  '#dcf991', '#f4d572', '#c5b1ff', '#ff9393',
  '#7be2c0', '#f6a8ce', '#ffb783', '#87cdfa',
];

type Point = [number, number];
type ColouredCity = { group: CityGroup; accent: string };
type Pin = ColouredCity & { point: Point };
type ClockDisplay = { instant: Date; showNames: boolean; comparisonDay?: number };
type Rect = { x: number; y: number; width: number; height: number };
type Label = { pin: Pin; box: Rect; edge: Point };

function assignCityAccents(groups: CityGroup[]): ColouredCity[] {
  const used = new Set<number>();

  return groups.map((group) => {
    let slot = Math.abs(group.city.id) % cityAccents.length;
    while (used.size < cityAccents.length && used.has(slot)) {
      slot = (slot + 1) % cityAccents.length;
    }
    used.add(slot);
    return { group, accent: cityAccents[slot] };
  });
}

function nightAt(instant: Date) {
  const t = century(instant);
  const utcMinutes = ((instant.getTime() % dayMs) + dayMs) % dayMs / 60_000;
  const longitude = ((720 - utcMinutes - equationOfTime(t)) / 4 + 540) % 360 - 180;
  const nightLongitude = (longitude + 360) % 360 - 180;
  return geoCircle().center([nightLongitude, -declination(t)]).radius(90)();
}

function intersects(a: Rect, b: Rect, gap: number) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
}

function placeLabels(pins: Pin[], width: number, height: number, showNames: boolean): Label[] | null {
  if (width < 720) return null;

  const labels: Label[] = [];
  for (const pin of pins) {
    if (pin.group.city.name.length > 18) return null;

    const names = pin.group.teammates.map(({ name }) => name).join(', ');
    if (showNames && names.length > 30) return null;

    const [x, y] = pin.point;
    const w = 152;
    const h = showNames ? 91 : 65;
    const gap = 15;
    const options: [Point, Point][] = [
      [[x - w / 2, y + gap], [x, y + gap]],
      [[x + gap, y - h / 2], [x + gap, y]],
      [[x - w - gap, y - h / 2], [x - gap, y]],
      [[x - w / 2, y - h - gap], [x, y - gap]],
    ];

    const candidate = options
      .map(([[left, top], edge]) => ({ pin, edge, box: { x: left, y: top, width: w, height: h } }))
      .find(({ box }) => (
        box.x >= 3 && box.y >= 3 && box.x + w <= width - 3 && box.y + h <= height - 3 &&
        !labels.some((label) => intersects(box, label.box, 7)) &&
        !pins.some((other) => other !== pin && intersects(
          box, { x: other.point[0], y: other.point[1], width: 0, height: 0 }, 12,
        ))
      ));
    if (!candidate) return null;
    labels.push(candidate);
  }
  return labels;
}

function CityClock({ group, instant, showNames, comparisonDay }: ClockDisplay & { group: CityGroup }) {
  const { city, teammates } = group;
  const dayOffset = comparisonDay === undefined
    ? 0
    : calendarDay(calendarDate(instant, city.timeZone)) - comparisonDay;

  return (
    <>
      <span class="city-name">{city.name}</span>
      <span class="city-readout">
        <time class="city-time" dateTime={instant.toISOString()}>{timeInZone(instant, city.timeZone)}</time>
        {dayOffset !== 0 && Number.isFinite(dayOffset) && (
          <span class="city-day-offset">
            {dayOffset > 0 ? '+' : '−'}{Math.abs(dayOffset)} {Math.abs(dayOffset) === 1 ? 'day' : 'days'}
          </span>
        )}
      </span>
      {showNames && <span class="city-names">{teammates.map(({ name }) => name).join(', ')}</span>}
    </>
  );
}

type CityDisplay = ClockDisplay & { cities: ColouredCity[] };

function CityList({ cities, instant, showNames, comparisonDay, clockProps }: CityDisplay & {
  clockProps?: (cityId: number) => ComponentProps<'li'>;
}) {
  if (cities.length === 0) return null;

  return (
    <ul class="city-list" aria-label="Team city clocks">
      {cities.map(({ group, accent }) => (
        <li key={group.city.id} style={{ '--city-accent': accent }} {...clockProps?.(group.city.id)}>
          <CityClock group={group} instant={instant} showNames={showNames} comparisonDay={comparisonDay} />
        </li>
      ))}
    </ul>
  );
}

export function TeamClocks({ groups, instant, showNames, showMap, comparisonDay }: ClockDisplay & {
  groups: CityGroup[];
  showMap: boolean;
}) {
  const cities = useMemo(() => assignCityAccents(groups), [groups]);
  return showMap
    ? <TeamMap cities={cities} instant={instant} showNames={showNames} comparisonDay={comparisonDay} />
    : <CityList cities={cities} instant={instant} showNames={showNames} comparisonDay={comparisonDay} />;
}

function TeamMap({ cities, instant, showNames, comparisonDay }: CityDisplay) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hoveredCityId, setHoveredCityId] = useState<number | null>(null);
  const [focusedCityId, setFocusedCityId] = useState<number | null>(null);
  const highlightedCityId = hoveredCityId ?? focusedCityId;

  function highlightProps(cityId: number) {
    return {
      'data-highlighted': cityId === highlightedCityId ? 'true' : undefined,
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType !== 'touch') setHoveredCityId(cityId);
      },
      onPointerLeave: () => setHoveredCityId(null),
    };
  }

  function clockProps(cityId: number) {
    return {
      ...highlightProps(cityId),
      tabIndex: 0,
      onFocus: () => {
        setHoveredCityId(null);
        setFocusedCityId(cityId);
      },
      onBlur: () => setFocusedCityId(null),
    };
  }

  useLayoutEffect(() => {
    const element = mapRef.current;
    if (!element) return;

    const resize = () => setWidth(element.clientWidth);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const height = Math.max(155, Math.min(475, Math.round(width * 0.46)));
  const projection = useMemo(() => geoNaturalEarth1().fitExtent(
    [[10, 8], [Math.max(11, width - 10), height - 8]],
    sphere,
  ), [width, height]);
  const path = useMemo(() => geoPath(projection), [projection]);
  const worldPaths = useMemo(() => ({
    ocean: path(sphere) ?? '',
    land: path(land) ?? '',
    grid: path(graticule) ?? '',
  }), [path]);
  const nightPath = useMemo(() => path(nightAt(instant)) ?? '', [path, instant]);
  const pins = useMemo(() => cities.map(({ group, accent }) => ({
    group,
    accent,
    point: projection([group.city.longitude, group.city.latitude]) as Point,
  })), [cities, projection]);
  const labels = useMemo(() => placeLabels(pins, width, height, showNames), [pins, width, height, showNames]);
  const labelsOnMap = labels !== null;

  useLayoutEffect(() => {
    setHoveredCityId(null);
    setFocusedCityId(null);
  }, [labelsOnMap]);

  return (
    <>
      <div class="map-stage" ref={mapRef} style={{ height: height + 'px' }}>
        {width > 0 && (
          <svg class="world-map" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <path class="map-ocean" d={worldPaths.ocean} />
            <path class="map-grid" d={worldPaths.grid} />
            <path class="map-land" d={worldPaths.land} />
            <path class="map-night" d={nightPath} />
            {labels?.map(({ pin, edge }) => (
              <line
                class="pin-leader"
                key={pin.group.city.id}
                data-highlighted={pin.group.city.id === highlightedCityId ? 'true' : undefined}
                style={{ '--city-accent': pin.accent }}
                x1={pin.point[0]}
                y1={pin.point[1]}
                x2={edge[0]}
                y2={edge[1]}
              />
            ))}
            {pins.map(({ group, point: [x, y], accent }) => (
              <g
                class="map-pin"
                key={group.city.id}
                transform={`translate(${x},${y})`}
                style={{ '--city-accent': accent }}
                {...highlightProps(group.city.id)}
              >
                <circle r="12" fill="transparent" />
                <circle r="11" class="pin-ring" />
                <circle r="8" class="pin-halo" />
                <circle r="4" class="pin-center" />
              </g>
            ))}
          </svg>
        )}
        {labels && (
          <ul class="map-labels" aria-label="Team city clocks">
            {labels.map(({ pin, box }) => (
              <li
                class="map-label"
                key={pin.group.city.id}
                style={{ left: box.x + 'px', top: box.y + 'px', width: box.width + 'px', '--city-accent': pin.accent }}
                {...clockProps(pin.group.city.id)}
              >
                <CityClock group={pin.group} instant={instant} showNames={showNames} comparisonDay={comparisonDay} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {!labels && <CityList cities={cities} instant={instant} showNames={showNames} comparisonDay={comparisonDay} clockProps={clockProps} />}
    </>
  );
}
