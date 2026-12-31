import type { ChallengeDef, Content, Doing } from './content.ts';

/** Reads some content before it is used and says everything that is wrong, in plain words. */
export function check(content: Content): string[] {
  const wrong: string[] = [];
  const players = content.players.map((player) => player.key);
  const seen = new Set<string>();

  const challenge = (def: ChallengeDef) => {
    const say = (text: string) => wrong.push(`${def.key}: ${text}`);
    if (!/^[a-z0-9-]+$/.test(def.key))
      say('the key can only have small letters, numbers and dashes');
    if (seen.has(def.key)) say('the key is repeated');
    seen.add(def.key);
    if (def.title.length === 0) say('it has no title');
    if (def.how.steps.length < 2 || !def.how.ends)
      say('it does not explain how it is played and when it ends');
    if (def.series && !content.series?.some((one) => one.key === def.series))
      say(`the series ${def.series} does not exist`);
    for (const player of Object.keys(def.how.roles ?? {}))
      if (!players.includes(player)) say(`${player} has a role and is not a player`);
    if (def.model && !/^[\w-]{8,64}$/.test(def.model.id))
      say('the name of its picture needs between 8 and 64 letters or numbers');
    if (def.sealed) return;

    const audience = def.audience ?? players;
    for (const player of audience) if (!players.includes(player)) say(`${player} is not a player`);
    const slots = new Set((def.slots ?? []).map((slot) => slot.key));
    if (slots.size === 0) say('it asks for no photo and no video');
    if (slots.size !== (def.slots ?? []).length) say('two slots have the same key');

    const { deal, vote } = def;
    const can: Record<Doing, boolean> = {
      read: deal !== undefined,
      tick: deal?.type === 'hand' && deal.items !== undefined,
      point: def.pointing !== undefined,
      papers: (def.papers ?? []).length > 0,
      vote: vote !== undefined,
      score: def.scores === true,
    };
    const steps = def.how.steps.filter((step) => typeof step !== 'string');
    for (const step of steps) {
      if (!slots.has(step.do) && !can[step.do as Doing])
        say(`a step asks for ${step.do} and there is nothing to do it with`);
      if (['read', 'tick'].includes(step.do) && !step.button)
        say(`the step to ${step.do} does not say what is in its button`);
    }
    for (const needed of [...slots, ...Object.keys(can).filter((key) => can[key as Doing])]) {
      // The photos that open a paper are asked for next to it.
      if (def.papers?.some((paper) => paper.needs === needed)) continue;
      if (!steps.some((step) => step.do === needed)) say(`no step says when to do ${needed}`);
    }
    if (deal?.type === 'hand') {
      for (const [name, pile] of [
        ['notes', deal.note],
        ['items', deal.items],
      ] as const) {
        if (pile && new Set(pile.from).size < pile.take * audience.length)
          say(`there are not enough ${name} for everybody`);
      }
    }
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
  if (content.collage && !seen.has(content.collage.after))
    wrong.push('collage: the challenge that opens it does not exist');
  if (content.counter && !players.includes(content.counter.subject))
    wrong.push('counter: its subject is not a player');
  return wrong;
}
