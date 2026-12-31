import type { Challenge, SlotView } from '@game/view';

/** One of the instructions of a challenge, as this player finds it right now. */
export interface Step {
  text: string;
  does: 'read' | 'tick' | 'point' | 'papers' | 'vote' | 'score' | 'deliver' | null;
  /** What is 'later' waits for something, and what is 'told' only has to be known. */
  state: 'done' | 'now' | 'later' | 'told';
  button: string;
  slot: SlotView | null;
}

/** What this phone knows and the server does not. */
export interface Known {
  /** Whether the card of this challenge has already been looked at here. */
  read: boolean;
  /** Whether something for this slot is on its way. */
  sending: (slot: string) => boolean;
}

export function stepsOf(challenge: Challenge, known: Known): Step[] {
  return (challenge.how?.steps ?? []).map(({ text, do: does, button }): Step => {
    const step = (state: Step['state'], more: Partial<Step> = {}): Step => ({
      text,
      does: does as Step['does'],
      state,
      button: button ?? '',
      slot: null,
      ...more,
    });
    const isPlaying = challenge.state === 'open' || challenge.state === 'voting';
    switch (does) {
      case null:
        return step('told');
      case 'read':
        if (!challenge.card) return step('told', { does: null });
        return step(known.read || !isPlaying ? 'done' : 'now');
      case 'tick': {
        const items = challenge.card?.items ?? [];
        const isOver = challenge.state !== 'open' || isDelivered(challenge);
        if (isOver || items.every((item) => item.done)) return step('done');
        return step(known.read ? 'now' : 'later');
      }
      case 'point':
        return step(challenge.state === 'open' ? 'now' : 'done', {
          button: challenge.pointing?.button ?? '',
        });
      case 'papers':
        if (challenge.papers.every((paper) => paper.body)) return step('done');
        return step(isPlaying ? 'now' : 'done');
      case 'vote':
        if (challenge.state === 'voting' && !canVote(challenge)) return step('later');
        if (challenge.state === 'voting' && challenge.ballot?.mine === null) return step('now');
        return step(challenge.state === 'open' ? 'later' : 'done');
      case 'score': {
        const score = challenge.slots.find((slot) => slot.entry?.score)?.entry?.score;
        if (!score || !challenge.scoring) return step(score?.count ? 'done' : 'later');
        return step(score.mine === null ? 'now' : 'done');
      }
      default: {
        const slot = challenge.slots.find((one) => one.key === does && (one.mine || !one.owner));
        const label = slot?.media === 'video' ? 'grabar vídeo' : 'subir foto';
        const more = { does: 'deliver', slot: slot ?? null, button: button ?? label } as const;
        if (!slot) return step('told', { does: null });
        if (slot.delivered || known.sending(slot.id)) return step('done', more);
        if (!slot.mine || challenge.state === 'done') return step('later', more);
        return step('now', more);
      }
    }
  });
}

/** The one to look at first. Once the vote is open nothing else is asked for, and pointing can always wait. */
export function currentOf(steps: Step[]): Step | null {
  const vote = steps.find((step) => step.does === 'vote');
  if (vote?.state === 'now') return vote;
  if (vote?.state === 'done') return null;
  const now = steps.filter((step) => step.state === 'now');
  return now.find((step) => step.does !== 'point') ?? now.at(0) ?? null;
}

/** With only their own to choose from, there is nothing to vote. */
const canVote = ({ ballot }: Challenge) =>
  ballot !== null && (ballot.on === 'form' || ballot.options.some((option) => !option.own));

const isDelivered = ({ slots }: Challenge) => {
  const mine = slots.filter((slot) => slot.mine);
  return mine.length > 0 && mine.every((slot) => slot.delivered);
};
