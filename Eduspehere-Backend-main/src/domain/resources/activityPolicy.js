export const RESOURCE_ACTIVITY_TYPES = Object.freeze([
  'NOTE',
  'HOMEWORK',
  'LINK',
  'VIDEO',
  'FILE',
  'REFLECTION',
  'OPINION',
  'OBSERVATION',
  'POLL',
  'SURVEY',
]);

// Link, video, and file are retained for existing records. New activities attach
// those media to a learning activity instead of creating a second workflow.
export const CREATABLE_RESOURCE_ACTIVITY_TYPES = Object.freeze([
  'NOTE',
  'HOMEWORK',
  'REFLECTION',
  'OPINION',
  'OBSERVATION',
  'POLL',
  'SURVEY',
]);

export const RESPONSE_ACTIVITY_TYPES = Object.freeze([
  'HOMEWORK',
  'REFLECTION',
  'OPINION',
  'OBSERVATION',
  'POLL',
  'SURVEY',
]);

export const isResponseActivityType = (type) => RESPONSE_ACTIVITY_TYPES.includes(type);
export const isPollActivityType = (type) => type === 'POLL';
