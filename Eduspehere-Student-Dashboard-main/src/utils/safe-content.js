const NAMED_ENTITIES = Object.freeze({
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: " ",
  quot: '"',
});

const decodeHtmlEntities = (value) =>
  value.replace(
    /&(#x[0-9a-f]+|#\d+|amp|apos|gt|lt|nbsp|quot);/gi,
    (entity, code) => {
      const normalizedCode = code.toLowerCase();

      if (normalizedCode.startsWith("#x")) {
        const codePoint = Number.parseInt(normalizedCode.slice(2), 16);
        return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
      }

      if (normalizedCode.startsWith("#")) {
        const codePoint = Number.parseInt(normalizedCode.slice(1), 10);
        return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
      }

      return NAMED_ENTITIES[normalizedCode] ?? entity;
    }
  );

/**
 * Converts untrusted rich text to readable plain text.
 *
 * The result must be rendered as a normal React text child. It intentionally
 * drops markup, scripts, styles, attributes, and URLs instead of attempting to
 * preserve a subset of HTML.
 */
export const htmlToPlainText = (value) => {
  if (value === null || value === undefined) return "";

  return decodeHtmlEntities(String(value))
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};
