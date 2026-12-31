import { TestBed } from '@angular/core/testing';
import type { Action } from '@game/act';
import type { View } from '@game/view';
import { Api, type Ready } from './api';
import { Queue } from './queue';

const photo = (id: string): Ready => ({
  id,
  media: 'photo',
  ext: 'jpg',
  file: new Blob(['full']),
  thumb: new Blob(['small']),
});

/** A server that does not take some of the files. */
class PickyApi {
  readonly taken: string[] = [];
  readonly tried: string[] = [];
  readonly slips: string[] = [];
  readonly isIn = () => true;
  refuses: (id: string) => boolean = () => false;

  slip({ what }: { what: string }): Promise<void> {
    this.slips.push(what);
    return Promise.resolve();
  }

  upload({ id }: Ready): Promise<void> {
    this.tried.push(id);
    return this.refuses(id) ? Promise.reject(new Error('The store said 400.')) : Promise.resolve();
  }

  act(action: Action): Promise<View> {
    if (action.do === 'deliver') this.taken.push(action.entry.id);
    return Promise.resolve({} as View);
  }
}

function open(api: PickyApi): Queue {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
  return TestBed.inject(Queue);
}

beforeEach(() => {
  localStorage.clear();
  // The page of the tests does not have addresses for files.
  URL.createObjectURL = () => 'blob:thumb';
  URL.revokeObjectURL = () => undefined;
});

describe('the files that wait for their turn', () => {
  it('do not wait for one that does not get through', async () => {
    const api = new PickyApi();
    api.refuses = (id) => id === 'odd';
    const queue = open(api);
    await queue.add('ada', 'doors/door/ada', photo('odd'), '');
    await queue.add('ada', 'together2/pose', photo('good'), '');
    await queue.add('ada', 'statues2/pose', photo('better'), '');
    await vi.waitFor(() => expect(api.taken).toEqual(['good', 'better']));
    expect(Object.keys(queue.pending())).toEqual(['doors/door/ada']);
    // Nobody would know why it does not arrive.
    expect(api.slips[0]).toMatch(/^queue jpg 4: Error: The store said 400\./);
  });

  it('are not tried again and again without a rest', async () => {
    const api = new PickyApi();
    api.refuses = () => true;
    const queue = open(api);
    await queue.add('ada', 'doors/door/ada', photo('one'), '');
    await queue.add('ada', 'together2/pose', photo('two'), '');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(api.tried.length).toBeLessThanOrEqual(6);
  });

  it('all go when the coverage comes back', async () => {
    const api = new PickyApi();
    api.refuses = () => true;
    const queue = open(api);
    await queue.add('ada', 'doors/door/ada', photo('one'), '');
    await queue.add('ada', 'together2/pose', photo('two'), '');
    await vi.waitFor(() => expect(api.tried).toContain('two'));
    await new Promise((resolve) => setTimeout(resolve));
    expect(Object.keys(queue.pending())).toHaveLength(2);
    api.refuses = () => false;
    dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect([...api.taken].sort()).toEqual(['one', 'two']));
    expect(queue.pending()).toEqual({});
  });
});
