# EduSphere realtime domain events

## Purpose

Realtime delivery is a projection of committed domain state, never the source of
truth. PostgreSQL remains authoritative. SSE tells a client which bounded domain
changed; React Query then reloads the canonical permission-scoped API projection.
This keeps authorization in existing services and prevents event payloads from
becoming a second, weaker read API.

## World model

The platform classifies committed changes into these domain contexts:

| Domain           | Representative aggregates                                 | Primary consumers                       |
| ---------------- | --------------------------------------------------------- | --------------------------------------- |
| `school`         | School, configuration, feature flags                      | School staff                            |
| `identity`       | Users, roles, permissions, invitations                    | Authorized school staff                 |
| `academics`      | Years, classes, subjects, mappings, enrolments, timetable | Staff                                   |
| `growth`         | Growth cycles, observations, incidents, anomalies         | Mapped teachers and leaders             |
| `quizzes`        | Quizzes, questions, attempts                              | Teachers; students via notifications    |
| `resources`      | Resources and homework                                    | Teachers; students via notifications    |
| `spark`          | Prompts, library, responses, moderation, Wall selection   | Teachers                                |
| `echo`           | Echoes, moderation, publication                           | Teachers and leaders                    |
| `recognition`    | Achievements, Honour Board, House points                  | Staff                                   |
| `wall`           | Wall posts, reviews, publication consent                  | Staff                                   |
| `communications` | Announcements, teacher notices, delivery state            | Staff and exact notification recipients |
| `work-updates`   | Private and shared teacher updates                        | Teachers and authorized leaders         |
| `planner`        | Staff planner events                                      | Staff                                   |
| `drop`           | Anonymous Drop workflow metadata                          | Authorized leaders                      |
| `media`          | Staff Media Vault records                                 | Owning staff                            |
| `operations`     | Safe fallback for audited aggregates not yet classified   | Staff dashboards                        |

Events expose only `id`, monotonic `sequence`, `eventType`, `domain`, `action`,
and `occurredAt`. They never contain message bodies, learner names, submitted
content, scores, audit snapshots, or tenant identifiers.

## Transaction and delivery model

1. A domain mutation and its audit log or notification recipient are committed
   in one PostgreSQL transaction.
2. Database adapters append a retained `domain_events` outbox row in that same
   transaction.
3. `pg_notify` wakes every API worker after commit.
4. The worker projects the event only to matching tenant, user, and user-kind
   SSE connections.
5. The browser batches domains for 250 ms and invalidates only active query
   roots registered for those domains.
6. Existing APIs re-run all canonical permission and relationship checks.

Delivery is intentionally **at least once**. Query invalidation is idempotent,
so duplicate events are harmless. `Last-Event-ID` resumes a disconnected client
within the seven-day retention window. If more than 500 changes must be replayed,
the server emits `resync`, and the client refreshes its active queries once.

## Audiences

- `USER`: one exact authenticated user, used for notification creation and
  delivery state across that user's devices.
- `SCHOOL_STAFF`: Principal, School Admin, and Teacher identities in the same
  school. The event is content-free; endpoint permissions still decide what can
  be read.
- `SCHOOL_LEADERS`: Principal and School Admin identities in the same school.
- `SCHOOL`: any authenticated identity in the same school.

Viewing As sessions intentionally pause realtime streams. Native EventSource
cannot carry the read-only preview header, so pausing prevents the original
administrator identity from being confused with the projected teacher or
student.

## Operational behavior

- Heartbeat comments are written every 15 seconds to keep proxies from treating
  a healthy idle stream as stalled.
- Compression and reverse-proxy buffering are disabled for SSE responses.
- PostgreSQL `LISTEN/NOTIFY` provides low-latency fan-out across clustered API
  workers.
- A five-second outbox poll recovers missed notifications or listener outages.
- Clients display calm `Live`, `Catching up`, or `Offline` status and reconnect
  automatically.
- Access-token refresh is attempted with a cooldown before reconnecting.
- Expired outbox rows are removed hourly; retention is seven days.

## Extending the model

New domain code should use `DomainEventService.append(transaction, event)` when
it needs an explicit semantic event beyond the audited-change adapter. Append
inside the same transaction as the aggregate mutation. Add the domain's query
roots to both frontend registries. Do not place protected content in `payload`;
clients should always fetch the canonical API projection.
