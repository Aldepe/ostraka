import { sample } from './game/sample.ts';
import { seal, unseal } from './seal.ts';

const KEY = btoa('0123456789abcdef0123456789abcdef');
const OTHER = btoa('fedcba9876543210fedcba9876543210');

async function closed() {
  const content = structuredClone(sample);
  const stage = content.stages[3];
  const { deal, papers, vote, ...rest } = stage.challenges[0];
  stage.challenges[0] = { ...rest, sealed: await seal({ deal, papers, vote }, KEY) };
  return content;
}

describe('what is sealed', () => {
  it('comes back as it was', async () => {
    expect(await unseal(await closed(), KEY)).toEqual(sample);
  });
  it('cannot be read in the file', async () => {
    expect(JSON.stringify(await closed())).not.toContain('The gate was open');
  });
  it('does not open with another key', async () => {
    await expect(unseal(await closed(), OTHER)).rejects.toThrow();
  });
  it('leaves the rest untouched', async () => {
    expect((await unseal(await closed(), KEY)).stages[0]).toEqual(sample.stages[0]);
  });
});
