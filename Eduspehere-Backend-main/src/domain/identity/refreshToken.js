import crypto from 'node:crypto';

export const digestRefreshToken = (token) =>
  crypto
    .createHash('sha256')
    .update(String(token ?? ''), 'utf8')
    .digest('hex');

export const refreshTokenMatches = (token, storedDigest) => {
  if (!token || !storedDigest) return false;

  const actual = Buffer.from(digestRefreshToken(token), 'hex');
  const expected = Buffer.from(storedDigest, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};
