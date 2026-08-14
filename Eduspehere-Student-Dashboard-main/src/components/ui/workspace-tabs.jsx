import { cn } from "@/lib/utils";
import PropTypes from "prop-types";
import * as React from "react";

const moveTabFocus = (event) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;

  const tabs = Array.from(
    event.currentTarget.querySelectorAll('[role="tab"]:not(:disabled)'),
  );
  const currentIndex = tabs.indexOf(event.target);
  if (currentIndex < 0 || !tabs.length) return;

  event.preventDefault();
  const nextIndex =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? tabs.length - 1
        : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
          tabs.length;
  tabs[nextIndex].focus();
  tabs[nextIndex].click();
};

const WorkspaceTabsList = React.forwardRef(
  ({ className, onKeyDown, ...props }, ref) => (
    <div
      ref={ref}
      role="tablist"
      className={cn(
        "flex h-auto w-full justify-start gap-0 overflow-x-auto rounded-xl bg-muted p-1",
        className,
      )}
      onKeyDown={(event) => {
        moveTabFocus(event);
        onKeyDown?.(event);
      }}
      {...props}
    />
  ),
);
WorkspaceTabsList.displayName = "WorkspaceTabsList";

const WorkspaceTabsTrigger = React.forwardRef(
  ({ active = false, className, icon, children, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      role="tab"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      className={cn(
        "inline-flex min-w-28 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        active && "bg-background text-foreground shadow-sm",
        className,
      )}
      {...props}
    >
      {icon ? (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 [&_svg]:size-4"
        >
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  ),
);
WorkspaceTabsTrigger.displayName = "WorkspaceTabsTrigger";

WorkspaceTabsList.propTypes = {
  className: PropTypes.string,
  onKeyDown: PropTypes.func,
};

WorkspaceTabsTrigger.propTypes = {
  active: PropTypes.bool,
  className: PropTypes.string,
  icon: PropTypes.node,
  children: PropTypes.node.isRequired,
};

export { WorkspaceTabsList, WorkspaceTabsTrigger };
