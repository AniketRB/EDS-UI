# EduSphere configurability audit

Date: 2026-07-31

## Scope and classification

This audit covers enforced product and operational policy in:

- `project/backend/src/config/edusphere`
- `project/backend/src/domain`
- `project/backend/src/services/v1`
- the student and school dashboards where they mirror backend policy

It excludes implementation-only constants such as database integer limits, pagination mechanics,
cryptographic shapes, protocol field sizes, rendering dimensions, retry counts, and realtime
debounce intervals unless they visibly change school policy.

The classifications are:

- **False configurability**: an admin setting exists, but runtime behavior does not consume it.
- **Partially configurable**: runtime consumes a setting, but another enforcing or display surface
  still uses a literal.
- **Hardcoded policy**: no typed system/school setting exists.
- **System-default gap**: the data model implies platform inheritance, but administrators cannot
  manage it reliably as a global default.

## Fixed in this change

| Functionality | Previous state | Resolution |
| --- | --- | --- |
| Echo minimum participating grade | `gradeNumber < 9` in `echo.service.js`, plus Grade 9 copy in the student dashboard and OpenAPI | Added audited `echo.participation.minimumGrade` with default `9` and valid range `-2..12`; runtime now resolves school override, then platform value, then code default. The existing System Admin school workspace and School Configuration page both expose the typed setting. Student error guidance reads the grade returned by the server. |
| Configuration-to-master-data readiness | Academic features could be enabled before the school had the class, curriculum, House, or category records required to operate them | Added server-enforced readiness rules, UI setup guidance, and a data repair migration. Growth, Spark, and Class Wall require a current active class composite; Echo additionally requires an eligible current class grade; Quiz requires an active subject curriculum mapping; House Cup requires at least two active Houses; Drop requires an active category. |
| Echo grade choices | Administrators could enter any numeric grade, including grades unused by the school | Echo grade choices now come from grades attached to current active class-section composites. The backend rejects stale or invented grade selections, so the UI cannot be bypassed. |
| Academic-year changes | Enabling a feature and later switching to an unprepared academic year could leave the feature in a misleading enabled state | Creating or selecting the current academic year now re-evaluates academic feature readiness, disables unavailable features, and records audited changes. |
| Media Vault attachment policy | Image-only uploads allowed 5 MB input, while several workflows accepted arbitrary attachment URLs | Centralized the storage policy: images are capped at 2 MB and normalized to bounded WebP; PDF/DOCX/XLSX/PPTX documents are capped at 5 MB; video remains rejected. Resource, homework, achievement, and consent mutations now use owned vault asset IDs. |

## P0 — settings exposed to administrators but not honored

These are the highest-risk findings because an administrator can save a value and reasonably
expect behavior to change.

| Functionality | Registered setting(s) | Runtime contradiction |
| --- | --- | --- |
| Growth cycle duration | `growth.cycle.lengthDays` | `growth.service.js` uses `CYCLE_DAYS = 15` to calculate dates and emits a fixed “15-day” error. The setting is also marked `editable: false`. |
| Growth dimension weights | `growth.weights.academic`, `.engagement`, `.conduct`, `.participation` | `domain/growth/scoring.js` uses fixed `GROWTH_WEIGHTS`; snapshots persist those constants. `staffDashboard.service.js` contains a second fixed copy. All four registry keys are read-only. |
| Growth evidence caps and penalties | observation maximum, achievement maximum, quiz minimum attempts, Tier-3 incident penalty and maximum penalty | `growth.service.js` uses the fixed `growthSettings` object (`2`, `3`, `2`, `-5`, `-15`). The registry values are never loaded and are read-only. |
| Echo submission and Wall promotion points | `echo.points.submission`, `echo.points.classWallPromotion`, `echo.points.schoolWallPromotion` | Each stage resolves the school override, then platform override, then its code default. Awards are cumulative and retry-safe. |
| Daily Echo submission limit | `echo.participation.maxSubmissionsPerDay` | Enforced per student and school-local calendar day. Valid range is 1–10; default is 5. |
| Echo moderation window | `moderation.echo.windowHours` | Queue filtering, overdue processing, audit timestamps, notification text, and four school-dashboard labels use a fixed 48 hours. |
| Tier-2 escalation delay | `moderation.tier2.escalationHours` | `growthLifecycleAutomation.service.js` uses a fixed 48-hour interval and fixed notification copy. |
| Tier-3 resolution and parent timing | `growth.tier3.cleanCyclesToResolve`, `moderation.tier3.parentNotificationHours` | No runtime consumer exists for either setting. |
| Registration policy | `registration.selfSignup.enabled`, `registration.inviteOnly.enabled` | No registration or invitation runtime path reads either key. Saving them changes no enforcement. |

Relevant source locations:

- `project/backend/src/config/edusphere/config.registry.js`
- `project/backend/src/services/v1/growth.service.js`
- `project/backend/src/domain/growth/scoring.js`
- `project/backend/src/services/v1/echo.service.js`
- `project/backend/src/services/v1/growthLifecycleAutomation.service.js`
- `project/backend/src/services/v1/staffDashboard.service.js`
- `project/dashboard/student/src/utils/echo.js`
- `project/dashboard/school/src/pages/Dashboard/Tenant/echo`

## P1 — enforced business policy with no system/school setting

| Functionality | Hardcoded policy | Source of truth and mirrored surfaces |
| --- | --- | --- |
| Student résumé eligibility | Only Grades `10` and `12` | `studentResume.service.js`; duplicated in `dashboard/student/src/utils/student-resume.js` |
| Achievement independent co-sign | Required after `4` consecutive same-teacher verifications | `achievement.service.js` |
| Verified-achievement House award | Fixed `+10` House points | `housePointAward.service.js` |
| Honour Board size | Top `10` Growth leaders | `honourBoard.service.js` |
| Growth anomaly rules | score jump `1.2`, observation coverage `0.65`, achievement spike multiplier `2` | `growth.service.js` |
| Growth milestone rules | Gold boost `20`; several milestones require exactly three cycles; direction changes use `±0.1` | `growth.service.js`, `domain/growth/milestones.js`, `domain/growth/scoring.js` |
| Concern escalation count | Tier 2 begins at concern `2`; an additional flag occurs at `3` | `growth.service.js` |
| Staff risk presentation | red/amber boundary `2.5`, green boundary `3.5`, direction epsilon `0.05` | `staffDashboard.service.js` |
| Viewing As duration | Fixed `30` minutes | `viewingAs.service.js`; duplicated in two school-dashboard components |
| Quiz recognition and urgency | first milestone above `80%`; reminder becomes urgent inside `2` hours | `quiz.service.js`; automation has another two-hour constant |
| Spark fallback moderation | Fixed after `48` hours | `spark.service.js` |
| Echo neutral archive display | “Not featured” only after `7` days | `echo.service.js` |
| Announcement/planner horizons | announcements up to `366` days; planner creation up to two years and list ranges up to `366` days | backend services and dashboard validation |
| Authentication lockout | attempts `5`, warning `3`, window `15` minutes, lockout `30` minutes | `utils/constants/app.constant.js`; a separate identity path uses a different fixed 15-minute lock |
| Recovery token lifetime | Fixed `1` hour | `studentRecovery.service.js` and legacy `auth.service.js` |

Some P1 values may appropriately be platform-only security or product invariants rather than
school-editable. They should still be represented in a typed policy registry with an explicit
scope (`PLATFORM`, `SCHOOL`, or immutable product invariant) so the current intent is visible and
duplicate frontend literals can be removed.

## P1 — system-default configuration is incomplete

The resolver implements:

`school override → platform row → code default`

However:

1. No platform-configuration API or System Admin UI manages `PLATFORM` rows.
2. Provisioning writes every registry default as a `SCHOOL` row, so newly provisioned schools
   immediately shadow later platform-default changes.
3. PostgreSQL does not treat `NULL` values as equal in a normal unique constraint. Therefore the
   compound uniqueness rule containing nullable `schoolId` does not by itself guarantee one
   platform row per `(scope, key)`.

Until those are corrected, “platform default” is a data-model capability rather than a fully
administrable system feature. System Administrators can configure an individual school through
its workspace, but cannot safely change a global default for inheriting schools.

## P2 — configurable areas that are correctly wired

The following settings have active runtime consumers and are useful implementation patterns:

- Resource acknowledgement reminder threshold and window
- Spark Wall picks per class/week
- Spark Gold/private badge streak thresholds
- Spark streak-risk reminder window
- Drop rate-limit window and submission maximum
- School Wall moderation window
- Feature flags such as `echo.enabled`, `spark.enabled`, and `schoolWall.enabled`; academic and
  master-backed features now also enforce their setup readiness

## Recommended remediation sequence

1. Create one shared effective-config resolver with typed validation, scoped lookup, and request/job
   caching. Replace service-specific lookup helpers.
2. Wire every existing editable registry key into runtime before exposing it in either admin UI.
   Add integration tests that change the value and prove behavior changes.
3. Decide which currently read-only Growth values are true immutable product rules. Remove them
   from editable-looking school configuration if immutable; otherwise permit scoped overrides and
   consume them.
4. Add a real platform-default endpoint and System Admin page, change provisioning to store only
   actual school overrides, and add a partial unique database index for platform rows.
5. Return effective policy metadata where dashboards need to display thresholds. Frontends should
   not infer or duplicate policy constants.
6. Promote the P1 business-policy clusters into the registry in order of impact: Growth/concerns,
   achievements/House awards, résumé eligibility, Viewing As, quiz policy, then operational media
   and retention controls.

## Verification rule for future configuration

Every new configurable parameter should have all four:

1. a typed registry definition and scope,
2. an authorized audited update path,
3. a runtime consumer of the resolved effective value, and
4. an integration test that changes the setting and observes changed behavior.
