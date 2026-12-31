import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Api, NotAllowed, NotIn } from './api';
import { Slips } from './slips';

const soon = () => new Promise((resolve) => setTimeout(resolve));

function open(isIn = true) {
  const sent: string[] = [];
  const api = {
    isIn: signal(isIn),
    isDown: false,
    slip({ what }: { what: string }) {
      if (api.isDown) return Promise.reject(new TypeError('Failed to fetch'));
      sent.push(what);
      return Promise.resolve();
    },
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
  return { slips: TestBed.inject(Slips), api, sent };
}

const broken = (message: string, stack = '') => Object.assign(new Error(message), { stack });

beforeEach(() => localStorage.clear());

describe('what breaks in this phone', () => {
  it('is said once, with where it was', async () => {
    const { slips, sent } = open();
    slips.note(broken('x is not a function'), 'page');
    slips.note(broken('x is not a function'), 'page');
    await soon();
    expect(sent).toEqual(['page: Error: x is not a function']);
  });

  it('does not say the addresses, that may open something', async () => {
    const { slips, sent } = open();
    const stack = [
      'Error: x',
      'at a (https://app.example/ostraka/main-ABC.js?v=1:2:345)',
      'at https://app.example/#/entrar/a-secret-link',
      'at https://store.example/media/photo.jpg?token=a-secret-token',
    ].join('\n');
    slips.note(broken('x', stack), 'page');
    await soon();
    expect(sent[0]).toContain('main-ABC.js');
    expect(sent[0]).not.toContain('secret');
    expect(sent[0]).not.toContain('https');
  });

  it.each([
    new TypeError('Failed to fetch'),
    new TypeError('Load failed'),
    new DOMException('', 'TimeoutError'),
    new DOMException('', 'AbortError'),
    Object.assign(new Error('Load failed'), { name: 'StorageUnknownError' }),
    new NotAllowed('taken'),
    new NotIn(),
  ])('is not being without coverage, nor what the rules refuse: %s', async (error) => {
    const { slips, sent } = open();
    slips.note(error, 'queue');
    await soon();
    expect(sent).toEqual([]);
  });

  it('waits for the server, even with the app closed', async () => {
    const before = open();
    before.api.isDown = true;
    before.slips.note(broken('one'), 'page');
    await soon();
    expect(before.sent).toEqual([]);
    const after = open();
    await after.slips.send();
    expect(after.sent).toEqual(['page: Error: one']);
    await after.slips.send();
    expect(after.sent).toHaveLength(1);
  });

  it('waits until somebody is inside', async () => {
    const { slips, api, sent } = open(false);
    slips.note(broken('one'), 'page');
    await soon();
    expect(sent).toEqual([]);
    api.isIn.set(true);
    await slips.send();
    expect(sent).toHaveLength(1);
  });

  it('is not said for ever', async () => {
    const { slips, sent } = open();
    for (let i = 0; i < 60; i++) slips.note(broken(`number ${i}`), 'page');
    await soon();
    await soon();
    expect(sent.length).toBeLessThanOrEqual(20);
  });
});
