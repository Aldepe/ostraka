import type { ChallengeDef, Content } from './content.ts';

/** What fits in two lines of a phone. */
const LONGEST = 110;

/** Reads some content before it is used and says everything that is wrong, in plain words. */
export function check(content: Content): string[] {
  const wrong: string[] = [];
  const players = content.players.map((player) => player.key);
  const seen = new Set<string>();
  const series = new Set<string>();

  const challenge = (def: ChallengeDef) => {
    const say = (text: string) => wrong.push(`${def.key}: ${text}`);
    if (!/^[a-z0-9-]+$/.test(def.key))
      say('the key can only have small letters, numbers and dashes');
    if (seen.has(def.key)) say('the key is repeated');
    seen.add(def.key);
    if (def.series) series.add(def.series);
    if (def.title.length === 0) say('it has no title');
    if (!def.how && !def.model) say('it does not say what has to be done');
    if ((def.how?.length ?? 0) > LONGEST)
      say(`nobody is going to read ${def.how?.length} letters, and ${LONGEST} are enough`);
    if (def.model && !/^[\w-]{8,64}$/.test(def.model.id))
      say('the name of its picture needs between 8 and 64 letters or numbers');
    if (def.sealed) return;

    const audience = def.audience ?? players;
    for (const player of audience) if (!players.includes(player)) say(`${player} is not a player`);
    const slots = new Set((def.slots ?? []).map((slot) => slot.key));
    if (slots.size === 0) say('it asks for no photo and no video');
    if (slots.size !== (def.slots ?? []).length) say('two slots have the same key');

    const { deal, vote } = def;
    if (deal?.type === 'hand' && new Set(deal.items.from).size < deal.items.take * audience.length)
      say('there are not enough items for everybody');
    if (deal?.type === 'card' && deal.from.length < audience.length)
      say('there are not enough cards for everybody');
    if (deal?.type === 'ring' && audience.length < 2) say('a ring needs two players');
    if (deal?.type === 'parts') {
      if (deal.parts.length !== audience.length) say('there has to be one part for each player');
      if (deal.parts.filter((part) => part.canBe).length < 2)
        say('the answer needs at least two parts to choose from');
    }

    const facts: Record<string, string[]> =
      deal?.type === 'parts'
        ? { ...deal.facts, part: deal.parts.filter((part) => part.canBe).map((part) => part.key) }
        : {};
    for (const paper of def.papers ?? []) {
      if (!slots.has(paper.needs))
        say(`the paper ${paper.key} waits for a slot that does not exist`);
      if (Array.isArray(paper.body)) continue;
      const values = facts[paper.body.pick];
      if (!values) say(`the paper ${paper.key} depends on a fact that nobody draws`);
      for (const value of values ?? []) {
        if (!paper.body.bodies[value] && !paper.body.bodies['else'])
          say(`the paper ${paper.key} says nothing for ${value}`);
      }
    }
    if (vote?.on === 'players' && deal?.type !== 'one')
      say('voting for somebody needs a deal that chooses one');
    if (vote?.on === 'form') {
      for (const question of vote.questions) {
        const values = facts[question.fact];
        if (!values) say(`the question ${question.key} asks for a fact that nobody draws`);
        const options =
          question.options === 'parts'
            ? facts['part']
            : question.options.map((option) => option.key);
        for (const value of values ?? []) {
          if (!options?.includes(question.map?.[value] ?? value))
            say(`the question ${question.key} has no right option for ${value}`);
        }
      }
    }
    if (def.unlocks && Number.isNaN(Date.parse(def.unlocks)))
      say('the date when it opens cannot be read');
  };

  for (const stage of content.stages) stage.challenges.forEach(challenge);
  content.standing.forEach(challenge);
  const places = new Set([
    ...series,
    ...content.standing.map((def) => def.key),
    ...(content.counter ? ['counter'] : []),
  ]);
  for (const { title, to } of content.menu)
    if (!places.has(to)) wrong.push(`menu: the button ${title} goes nowhere`);
  if (content.collage && !seen.has(content.collage.after))
    wrong.push('collage: the challenge that opens it does not exist');
  if (content.counter && !players.includes(content.counter.subject))
    wrong.push('counter: its subject is not a player');
  return wrong;
}
