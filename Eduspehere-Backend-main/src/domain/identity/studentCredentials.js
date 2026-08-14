import crypto from 'node:crypto';

const USERNAME_WORDS = Object.freeze([
  'dawn',
  'drum',
  'fern',
  'kite',
  'lake',
  'moon',
  'oak',
  'pine',
  'rain',
  'reed',
  'sage',
  'sky',
  'star',
  'sun',
  'wave',
  'wood',
]);

const PASSWORD_CONSONANTS = 'BCDFGHJKLMNPRSTVWXYZ';
const PASSWORD_VOWELS = 'aeiou';

const pick = (values) => values[crypto.randomInt(0, values.length)];
const digits = (count) =>
  Array.from({ length: count }, () => String(crypto.randomInt(0, 10))).join('');

const normalizedSchoolCode = (value, maximumLength = 8) =>
  String(value ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, maximumLength) || 'SCH';

export const normalizeUsername = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();

export const generateStudentUsernameCandidate = (schoolCode) =>
  `${normalizedSchoolCode(schoolCode, 4)}-${pick(USERNAME_WORDS).toUpperCase()}-${digits(4)}`;

export const generateStudentCode = (schoolCode) =>
  `${normalizedSchoolCode(schoolCode)}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

export const generateStudentTemporaryPassphrase = () => {
  const syllables = Array.from(
    { length: 3 },
    () => `${pick(PASSWORD_CONSONANTS)}${pick(PASSWORD_VOWELS)}`,
  ).join('');
  return `${syllables[0]}${syllables.slice(1).toLowerCase()}${digits(2)}`;
};
