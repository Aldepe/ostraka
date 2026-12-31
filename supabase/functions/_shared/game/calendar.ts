/** A day to remember. */
export interface Memo {
  title: string;
  /** YYYY-MM-DD */
  date: string;
}

/** A calendar does not read lines that are longer than this, and it counts bytes. */
const LONGEST = 75;

/** The day as the calendar of a phone reads it: an event at noon, wherever each one is, that also rings. */
export function eventFile({ title, date }: Memo, now: number): string {
  const name = clean(title.toLocaleLowerCase('es'));
  const day = date.replaceAll('-', '');
  const says = `${name}: ya se puede abrir`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ostraka//ES',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${date}-${plain(title)}@ostraka`,
    `DTSTAMP:${new Date(now).toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${day}T120000`,
    `DTEND:${day}T130000`,
    `SUMMARY:${says}`,
    `DESCRIPTION:${clean('Abre Ostraka desde el icono del móvil. Si ya no la tienes, pide otro enlace.')}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${says}`,
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .flatMap(fold)
    .join('\r\n');
}

const clean = (text: string) => text.replace(/\s+/g, ' ').replace(/[\\;,]/g, (sign) => `\\${sign}`);

const plain = (text: string) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

/** A line that is too long goes on in the next one, that starts with a space. */
function fold(line: string): string[] {
  const lines = [''];
  let length = 0;
  for (const letter of line) {
    const weight = new TextEncoder().encode(letter).length;
    if (length + weight > LONGEST) {
      lines.push(' ');
      length = 1;
    }
    lines[lines.length - 1] += letter;
    length += weight;
  }
  return lines;
}
