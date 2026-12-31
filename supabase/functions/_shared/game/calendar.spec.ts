import { eventFile } from './calendar.ts';

const NOW = Date.UTC(2027, 2, 5, 9, 30);
const linesOf = (text: string) => text.split('\r\n');

describe('a day for the calendar of a phone', () => {
  const text = eventFile({ title: 'THE LETTER', date: '2028-03-01' }, NOW);

  it('is an event at noon, wherever each one is', () => {
    expect(linesOf(text)).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Ostraka//ES',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:2028-03-01-the-letter@ostraka',
      'DTSTAMP:20270305T093000Z',
      // Without a zone, it is that hour in the place where the phone is.
      'DTSTART:20280301T120000',
      'DTEND:20280301T130000',
      'SUMMARY:the letter: ya se puede abrir',
      'DESCRIPTION:Abre Ostraka desde el icono del móvil. Si ya no la tienes\\, pi',
      ' de otro enlace.',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:the letter: ya se puede abrir',
      'TRIGGER:PT0S',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]);
  });

  it('has no line longer than what a calendar reads, counted in bytes', () => {
    const long = eventFile({ title: 'ÁÉÍÓÚÑ '.repeat(14).trim(), date: '2028-03-01' }, NOW);
    for (const line of linesOf(long)) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(long.replaceAll('\r\n ', '')).toContain(`SUMMARY:${'áéíóúñ '.repeat(14).trim()}: ya`);
  });

  it('does not let a title write lines of its own', () => {
    const odd = eventFile({ title: 'A;B,C\\D\r\nATTACH:x', date: '2028-03-01' }, NOW);
    expect(odd).toContain('SUMMARY:a\\;b\\,c\\\\d attach:x: ya se puede abrir');
    expect(linesOf(odd).some((line) => line.startsWith('ATTACH'))).toBe(false);
  });
});
