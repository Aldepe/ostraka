/** What a phone gives to be told things while nobody looks at it. */
export interface Phone {
  /** Where its push service listens. */
  address: string;
  /** With these, nobody else can read what is sent to it. */
  keys: { p256dh: string; auth: string };
}
