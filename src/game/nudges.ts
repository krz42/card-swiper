// The playful cards shown after a "no" to a new game. The words are in src/i18n (nudge.<id>).

/** `startsOn`: the answer that starts a game; "no" on a negated question ("Are you sure you don’t…?"). */
export const NUDGES = [
  { id: 'sure', startsOn: 'no' },
  { id: 'evenOne', startsOn: 'no' },
  { id: 'lonely', startsOn: 'yes' },
  { id: 'quick', startsOn: 'yes' },
  { id: 'brain', startsOn: 'yes' },
  { id: 'howAboutNow', startsOn: 'yes' },
] as const;
