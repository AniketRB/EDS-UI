const supportedMarkup =
  /<\/?(?:p|br|strong|em|u|s|h2|h3|ul|ol|li|blockquote|code|pre|hr)\b/i;

export const quizRichTextToPlainText = (value) => {
  if (typeof value !== "string") return "";
  if (typeof document !== "undefined") {
    const container = document.createElement("div");
    container.innerHTML = value;
    return (container.textContent || "").replace(/\s+/g, " ").trim();
  }
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);/gi, "x")
    .replace(/\s+/g, " ")
    .trim();
};

const escapeHtml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

export const toQuizEditorContent = (value) => {
  if (typeof value !== "string" || !value.trim()) return "";
  return supportedMarkup.test(value)
    ? value
    : `<p>${escapeHtml(value).replaceAll("\n", "<br>")}</p>`;
};
