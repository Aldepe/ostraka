const HOUR = 3_600_000;

/** Making one is slow, and the hours of a whole trip are read each time that somebody looks. */
const formats = new Map<string, Intl.DateTimeFormat>();

function formatOf(zone: string): Intl.DateTimeFormat {
  const known = formats.get(zone);
  if (known) return known;
  const made = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  formats.set(zone, made);
  return made;
}

/** Milliseconds that a zone is ahead of UTC at an instant. */
function ahead(zone: string, at: number): number {
  const parts = formatOf(zone).formatToParts(new Date(at));
  const of = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const wall = Date.UTC(
    of('year'),
    of('month') - 1,
    of('day'),
    of('hour'),
    of('minute'),
    of('second'),
  );
  return wall - Math.floor(at / 1000) * 1000;
}

/** The hours of a trip are always the same few, and they are asked for again and again. */
const instants = new Map<string, number>();

/** The instant of a time on the wall. A 27:00 is three in the morning of the next day. */
export function instant(zone: string, date: string, time: string): number {
  const key = `${zone} ${date} ${time}`;
  const known = instants.get(key);
  if (known !== undefined) return known;
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const found = wall - ahead(zone, wall - ahead(zone, wall));
  instants.set(key, found);
  return found;
}

/** The day somebody is living. It ends at five in the morning and not at midnight. */
export function livedDay(zone: string, at: number): string {
  return new Date(at + ahead(zone, at) - 5 * HOUR).toISOString().slice(0, 10);
}
