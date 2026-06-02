# Raw input (illustrative) — Daily Scrum

> Illustrative, FAKE raw source data the daily-scrum Skill would read (read-only) and normalize into
> [daily-scrum.example.json](./daily-scrum.example.json). This is *not* a schema artifact — it shows the
> kind of messy, vendor-shaped notes the **Normalize** step (SKILL.md step 3) cleans up. All data is
> fabricated; see [../../../docs/safety-and-anonymization.md](../../../docs/safety-and-anonymization.md).

## Jira board export — ENTERPRISE_APP / Sprint 42 (active)

```
Sprint: Sprint 42  (2026-05-25 → 2026-06-05)
Board:  ENTERPRISE_APP
FixVersion / Release: R2026.06  (target 2026-06-18)
Sprint goal (from Confluence "Sprint 42 Goal" page):
  "Stabilize checkout and harden the payment gateway ahead of R2026.06."
```

| Issue    | Summary                          | Assignee | Status      | Priority | Updated      | Flags                          |
|----------|----------------------------------|----------|-------------|----------|--------------|--------------------------------|
| APP-123  | Checkout refactor                | Alice    | Done        | High     | 2026-06-02   | fixVersion=R2026.06; PR merged |
| APP-456  | Payment gateway hardening        | Bob      | Blocked     | Critical | 2026-06-01   | fixVersion=R2026.06; "Blocked" flag set; comment: "awaiting vendor sandbox credentials" |
| APP-789  | Search indexing performance      | Alice    | In Progress | Medium   | 2026-05-28   | PR open (in review)            |
| APP-1011 | Rollback automation              | _(none)_ | To Do       | High     | 2026-06-02   | fixVersion=R2026.06; unassigned |

## Bitbucket (optional) — PR signal

```
APP-123  PR #214  state=MERGED
APP-789  PR #220  state=OPEN  (reviews requested, actively progressing)
APP-456  (no PR yet — blocked upstream)
APP-1011 (no PR yet)
```

## Notes the Normalize + Classify steps apply

- **APP-456:** "Blocked" + Critical + release-impacting (fixVersion=R2026.06) → **RED**, and it appears in `blockers[]`.
- **APP-789:** last update 2026-05-28; as of 2026-06-02 that is 3 working days (weekend excluded) → **AMBER**, appears in `staleTickets[]`. PR open but progressing also maps to AMBER.
- **APP-1011:** unassigned → **AMBER**; it is release-impacting → appears in `releaseImpacting[]`. Leave `assignee` unset (do not invent one).
- **APP-123:** Done + PR merged + release-impacting → **GREEN**, appears in `releaseImpacting[]`.
- Roll-up: one RED present → overall **RED**; counts red:1, amber:2, green:1.
