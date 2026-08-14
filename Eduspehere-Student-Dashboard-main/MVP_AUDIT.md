# Student MVP audit

**Audit date:** 2026-07-20  
**Scope:** Student portal, shared backend launch gates, and launch verification

## Day-one product

The active student experience is limited to:

- School-issued sign-in and mandatory temporary-password replacement.
- A student task home with links only to available tools.
- Own-only Growth insights without peer comparisons or rankings.
- Spark participation and Echo reflection.
- A moderated, read-only School Wall.
- Assigned resources and homework submission.
- Quizzes and private results.
- School notifications and required acknowledgements.
- The anonymous Drop channel when a school explicitly enables it.

The active navigation allowlist is Home, Growth, Spark, Echo, School Wall, Quizzes, Resources, Updates, and The Drop. Disabled or unauthorized tools are hidden rather than advertised.

## Explicitly deferred

Extended profiles, portfolios, achievement submission, resume export, surveys, rewards, leaderboards, and parent-facing access are outside the day-one student MVP. Class Wall and the moderated School Wall are active and independently feature-controlled.

New schools default every release feature to on: Growth, Spark, per-class Spark, Echo, Drop, Quiz, Class Wall, School Wall, House Cup, and Skills Matrix. Each remains independently switchable by school administrators.

There is no mounted parent API or student/staff parent application. The obsolete Parent Links feature flag and data model have been removed; guardian contact and consent records remain only where required by school safety workflows.

## Verification completed

- Student tests: 116 passed.
- Backend unit tests: 163 passed.
- Backend PostgreSQL integration tests: 122 passed.
- School dashboard tests: 107 passed.
- Student, school, and backend production dependency audits: zero known vulnerabilities.
- Student lint and production build: passed.
- School lint and production build: passed.
- Public landing and sign-in UI: checked at desktop and 390 px mobile width; no horizontal overflow or browser console errors.
- Deferred profile, portfolio, reward, parent, and development-only bundles are excluded from the active student route graph.
- Cross-layer MVP logic harness: 31/31 checks passed across capabilities, launch gates, navigation, page-to-client journeys, request transports, privacy rejection, student identity/recovery, frontend/backend route agreement, server guards, and parent-surface absence.

## Logic findings corrected

- Quiz routes previously relied on the UI to hide a disabled feature. The backend now enforces `quiz.enabled` before any teacher or student Quiz route runs and fails closed for absent, disabled, or failed flag lookups.
- Spark and Echo now require launch-ready feature metadata in the student capability layer, matching Growth, School Wall, Quiz, and Drop.
- Student records are imported before credentials are generated. Names may repeat; permanent student codes and usernames are independent of class and section.
- Student credentials are displayed once to authorised school users, never sent through the staff email-invitation flow, and must be changed on first login.
- Recovery supports optional verified student email plus an audited authorised-school rotation override in every situation.
- The stale date-bound achievement integration fixture now follows the active 15-day Growth cycle instead of expiring on a hard-coded calendar date.

## Remaining launch gates

The platform is not ready to call production-complete until all of these are closed:

1. Complete one human seeded UAT covering the student login/recovery journey and the core Growth, Spark, Echo, School Wall, resource, quiz, notification, and Drop journeys.
2. Verify production origins, CORS, secure refresh-cookie settings, HTTPS asset URLs, SMTP delivery, Redis/worker health, and database migrations in the deployment environment.
3. Confirm every pilot school begins with only the intended MVP feature flags. Existing schools retain stored flags and may need an explicit configuration migration to turn deferred features off.

Until those three operational checks pass, the code is MVP-scoped and build-ready, but deployment readiness remains conditional.
