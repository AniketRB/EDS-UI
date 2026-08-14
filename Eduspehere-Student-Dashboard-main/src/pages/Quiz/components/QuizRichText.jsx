/* eslint-disable react/prop-types */
import DOMPurify from "dompurify";

const allowedTags = [
  "p",
  "br",
  "strong",
  "em",
  "u",
  "s",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "blockquote",
  "code",
  "pre",
  "hr",
];

const supportedMarkup =
  /<\/?(?:p|br|strong|em|u|s|h2|h3|ul|ol|li|blockquote|code|pre|hr)\b/i;

const escapeHtml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const normalizeLegacyContent = (value) => {
  if (typeof value !== "string" || !value.trim()) return "";
  return supportedMarkup.test(value)
    ? value
    : `<p>${escapeHtml(value).replaceAll("\n", "<br>")}</p>`;
};

const QuizRichText = ({ html, className = "" }) => {
  const safeHtml = DOMPurify.sanitize(normalizeLegacyContent(html), {
    ALLOWED_TAGS: allowedTags,
    ALLOWED_ATTR: [],
  });
  return (
    <div
      className={`min-w-0 break-words whitespace-pre-wrap [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_h2]:my-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-semibold [&_li]:my-1 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-slate-100 [&_pre]:p-3 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 ${className}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};

export default QuizRichText;
