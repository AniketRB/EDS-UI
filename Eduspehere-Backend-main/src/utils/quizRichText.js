import sanitizeHtml from 'sanitize-html';

export const QUIZ_RICH_TEXT_MAX_HTML_LENGTH = 12_000;
export const QUIZ_RICH_TEXT_MAX_TEXT_LENGTH = 2_000;

const allowedTags = [
  'p',
  'br',
  'strong',
  'em',
  'u',
  's',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
  'code',
  'pre',
  'hr',
];

export const sanitizeQuizRichText = (value) =>
  sanitizeHtml(value, {
    allowedTags,
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
    nonTextTags: ['style', 'script', 'textarea', 'option', 'noscript'],
  }).trim();

export const quizRichTextToPlainText = (value) =>
  sanitizeHtml(value, {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/&(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);/gi, 'x')
    .replace(/\s+/g, ' ')
    .trim();
