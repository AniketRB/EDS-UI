export const ECHO_CATEGORIES = Object.freeze([
  'SHOUTOUT',
  'REFLECTION',
  'ON_MY_MIND',
  'SUGGESTION',
]);

export const LEGACY_ECHO_CATEGORIES = Object.freeze(['FREE_THOUGHT']);
export const ACCEPTED_ECHO_CATEGORIES = Object.freeze([
  ...ECHO_CATEGORIES,
  ...LEGACY_ECHO_CATEGORIES,
]);
