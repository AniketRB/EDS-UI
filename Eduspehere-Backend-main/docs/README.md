# EduSphere backend documentation

Current implementation documents:

- `EDUSPHERE_REQUIREMENT_TRACEABILITY.md` — source precedence, product decisions,
  requirement ownership, verification, and current status.
- `api/edusphere-openapi.yaml` — only the mounted v1 HTTP contract.

The remaining files in this directory are retained historical BIT/pilot inputs.
They are not implementation contracts. In particular, college semester models,
campus monetary rewards, wallets/redemptions, placements, peer leaderboards,
deletable notifications, question-bank APIs, and old generic CRUD examples are
not active EduSphere behavior. When one of those files conflicts with the
traceability matrix or repository-level final requirements, the newer source
wins.

Do not copy an endpoint or database operation from a historical file into the
mounted API without adding it to the traceability matrix, implementing explicit
tenant/relationship authorization and safe projections, and adding integration
coverage first.
