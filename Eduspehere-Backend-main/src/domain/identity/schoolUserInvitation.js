import crypto from 'node:crypto';

const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*_-';
const PASSWORD_ALPHABET = `${UPPERCASE}${LOWERCASE}${DIGITS}${SYMBOLS}`;

const pickSecureCharacter = (alphabet) => alphabet[crypto.randomInt(0, alphabet.length)];

const secureShuffle = (characters) => {
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = crypto.randomInt(0, index + 1);
    [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
  }
  return characters;
};

export const normalizeInvitedUserName = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ');

export const normalizeInvitedUserEmail = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();

const normalizeOptionalText = (value, { uppercase = false } = {}) => {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (!normalized) return undefined;
  return uppercase ? normalized.toUpperCase() : normalized;
};

export const normalizeInvitedUserProfile = (kind, profile = {}) => {
  const input = profile ?? {};
  const normalized =
    kind === 'TEACHER'
      ? {
          employeeNo: normalizeOptionalText(input.employeeNo, { uppercase: true }),
          title: normalizeOptionalText(input.title),
        }
      : kind === 'STUDENT'
        ? {
            admissionNo: normalizeOptionalText(input.admissionNo, { uppercase: true }),
            rollNo: normalizeOptionalText(input.rollNo, { uppercase: true }),
            guardianName: normalizeOptionalText(input.guardianName),
            guardianPhone: normalizeOptionalText(input.guardianPhone),
          }
        : {};

  const presentValues = Object.fromEntries(
    Object.entries(normalized).filter(([, value]) => value !== undefined),
  );
  return Object.keys(presentValues).length > 0 ? presentValues : null;
};

export const roleSlugForInvitedUserKind = (kind) => {
  const roleByKind = {
    PRINCIPAL: 'principal',
    SCHOOL_ADMIN: 'school-admin',
    TEACHER: 'teacher',
    STUDENT: 'student',
  };
  return roleByKind[kind];
};

export const generateTemporaryPassword = (length = 20) => {
  if (!Number.isInteger(length) || length < 16) {
    throw new TypeError('Temporary password length must be an integer of at least 16 characters');
  }

  const characters = [
    pickSecureCharacter(UPPERCASE),
    pickSecureCharacter(LOWERCASE),
    pickSecureCharacter(DIGITS),
    pickSecureCharacter(SYMBOLS),
  ];
  while (characters.length < length) {
    characters.push(pickSecureCharacter(PASSWORD_ALPHABET));
  }

  return secureShuffle(characters).join('');
};

export const hashSchoolUserInvitationRequest = ({ schoolId, user }) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        schoolId,
        user: {
          fullName: normalizeInvitedUserName(user.fullName),
          email: normalizeInvitedUserEmail(user.email),
          kind: user.kind,
          profile: normalizeInvitedUserProfile(user.kind, user.profile),
        },
      }),
    )
    .digest('hex');
