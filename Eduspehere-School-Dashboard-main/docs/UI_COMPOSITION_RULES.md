# UI Composition Rules

This dashboard implements the canonical `UX-1` through `UX-12` rules in the
EduSphere world model. Use this checklist for every new screen and every
material redesign.

## Screen structure

- Give each screen or active tab one primary task.
- Separate independent overview, creation, management, and analytics jobs with
  task-named tabs, steps, dialogs, or dedicated routes.
- Keep the most frequent or urgent task as the default view.
- Do not stack more than two independent full-width task surfaces.
- Keep actions beside the information they affect.

## Forms

- Put optional or advanced fields behind progressive disclosure.
- Break long forms into meaningful sections or steps.
- Preserve entered values while users move between steps or tabs.
- Show validation beside the relevant field and feedback beside the task.
- Use plain school language; never expose API, database, projection,
  idempotency, or internal workflow terminology.

## Responsive and accessible behavior

- The first viewport should show the page purpose, current state, and primary
  action.
- All tenant workspace tabs use `WorkspaceTabsList` and
  `WorkspaceTabsTrigger`: a full-width muted rail, equal-width labels, and a
  white active pill with a subtle shadow. Feature screens must not recreate
  this styling with raw tab primitives.
- `WorkspaceTabsTrigger` accepts an optional decorative `icon`. Keep icons
  consistently sized and pair every icon with a visible text label; workspace
  tabs must never be icon-only.
- Tabs must be keyboard accessible and scroll horizontally on narrow screens
  rather than wrapping into multiple rows.
- Staff and System Admin shells must keep every route within the viewport.
  Wide tabs, tables, timelines, and step indicators scroll inside their own
  surface; they must never widen the page or create a document-level
  horizontal scrollbar.
- Data tables preserve their intrinsic column width and scroll inside their
  bounded surface on narrow screens. Do not compress identifiers, names,
  statuses, or action labels into character-by-character wrapping.
- At phone widths, independent header actions and card headers stack before
  labels, descriptions, or controls are truncated. Dialogs retain a visible
  viewport gutter and all form controls may shrink to their container.
- Loading, empty, error, and success states retain the same task structure and
  explain the next useful action.
- Summary cards must be concise, comparable, and free of decorative clutter.

## Review gate

Before release, check the screen at desktop and mobile widths and answer:

1. Can a user identify the primary task immediately?
2. Is another complete job stacked below the current job?
3. Can secondary detail be deferred without hiding essential state?
4. Does every action and message appear in the context where it matters?
5. Is all terminology understandable without technical knowledge?

If a user must scroll past one complete job to reach another, separate those
jobs unless they genuinely need to be compared or edited together.
