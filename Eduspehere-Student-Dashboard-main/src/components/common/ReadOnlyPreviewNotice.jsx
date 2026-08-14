import { Eye } from "lucide-react";
import PropTypes from "prop-types";

const ReadOnlyPreviewNotice = ({
  title = "Read-only support preview",
  message = "Changes are disabled while a school administrator is viewing this student experience.",
  className = "",
}) => (
  <aside
    className={`flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950 ${className}`}
    role="note"
    aria-label="Read-only support preview"
  >
    <Eye className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <div>
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-amber-900">{message}</p>
    </div>
  </aside>
);

ReadOnlyPreviewNotice.propTypes = {
  title: PropTypes.string,
  message: PropTypes.string,
  className: PropTypes.string,
};

export default ReadOnlyPreviewNotice;
