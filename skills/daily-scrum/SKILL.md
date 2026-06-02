# Skill: daily-scrum

> Turns live sprint data into a transient stand-up view so the team can run a governed Daily Scrum and see blockers, stale tickets, and release-impacting work at a glance.

## Purpose
Produce a single, deterministic Daily Scrum picture for the active sprint: an interactive HTML dashboard plus a short chat summary. It supports the daily governance decision of *"what needs attention today?"* — surfacing blockers, stale tickets (no update for more than 2 working days), and release-impacting items, grouped by assignee, with a RAG roll-up. It is a working view, not a record.

## Data Sources (read-only)
- **Jira — REQUIRED.** Source of the sprint, its tickets, statuses, assignees, priorities, last-updated timestamps, and blocker flags. Read via MCP tools in deployment; via `examples/raw-input.example.md` / `examples/daily-scrum.example.json` in this repo.
- **Confluence — OPTIONAL.** Read-only enrichment (e.g. sprint goal page) when available. If absent, omit `sprint.goal`.
- **Bitbucket — OPTIONAL.** Read-only PR signal (open/merged) to refine ticket risk. If absent, classify on Jira fields alone.
- **Writes: None.** This Skill is read-only. No source system is mutated. It explicitly does **NOT** write to Confluence (see Output policy).

## Preconditions
- An active sprint exists for `ENTERPRISE_APP` (canonically `Sprint 42`).
- The target release is defined (canonically `R2026.06`).
- Jira is reachable read-only.
- If any precondition is not met, STOP and report which one. Do not produce output.

## Procedure (deterministic, ordered)
1. **Load knowledge.** Read [../../knowledge/risk-classification.md](../../knowledge/risk-classification.md). Do NOT redefine risk rules here.
2. **Collect (read-only).** From Jira, fetch every ticket in the active sprint. For each ticket capture: key, summary, assignee, status, priority, last-updated date, blocker flag, and whether it is release-impacting. If Confluence is available, fetch the sprint goal. If Bitbucket is available, fetch PR state per ticket.
3. **Normalize.** Map each raw record to the canonical item shape: `key`, `summary`, `assignee`, `status`, `priority`, `risk`, `lastUpdated`, `releaseImpacting`, `blocker`. Drop vendor-specific fields. Dates are ISO `YYYY-MM-DD`. Priority is one of `Low|Medium|High|Critical`. If a ticket has no assignee, leave `assignee` unset (do not invent one).
4. **Classify.** Apply the shared risk rules to each item and set `risk` to `red|amber|green`. Always report the highest applicable status (risk model §1). Name these edge cases explicitly:
   - Unresolved blocker, or a release-critical ticket that is blocked → **RED** ([risk model §2](../../knowledge/risk-classification.md#2-red-rules)).
   - PR not merged close to the release → **RED** (risk model §2).
   - No update for more than 2 working days → **AMBER** ([risk model §3](../../knowledge/risk-classification.md#3-amber-rules)).
   - Missing assignee → **AMBER** (risk model §3).
   - In progress near freeze, missing ETA, or PR open but progressing → **AMBER** (risk model §3).
   - Done + merged + tests passed + no open dependency → **GREEN** ([risk model §4](../../knowledge/risk-classification.md#4-green-rules)).
5. **Derive the working lists.** Build, from the classified items:
   - `blockers` — every item where `blocker` is true.
   - `staleTickets` — every item with no update for more than 2 working days (these are AMBER per §3). Computing "2 working days" excludes weekends.
   - `releaseImpacting` — every item where `releaseImpacting` is true.
   An item may appear in more than one list and also in `items`.
6. **Roll up RAG.** Compute `rag.overall` and `rag.counts` over `items` using the aggregation rules ([risk model §5](../../knowledge/risk-classification.md#5-aggregation-roll-up)): RED if any item is RED; else AMBER if any is AMBER; else GREEN. Counts must sum to the number of items.
7. **Assemble intermediate JSON.** Build the object defined by the schema below. Set `meta.skill` = `"daily-scrum"`, `meta.application` = `"ENTERPRISE_APP"`, `meta.generatedAt` to the current date-time, and `meta.sources` to the sources actually used (subset of `jira|confluence|bitbucket`). Seed `notes` with an empty or short free-text string for meeting notes.
8. **Validate.** Validate against [../../shared/schemas/daily-scrum.schema.json](../../shared/schemas/daily-scrum.schema.json). All status literals are lowercase `red|amber|green`. If validation FAILS, STOP. Render nothing from invalid state.
9. **Render.** Feed the validated JSON into the dashboard template (see Output rendering) and produce the chat summary.
10. **Apply output policy.** Persist per [../../docs/output-policy.md](../../docs/output-policy.md): TRANSIENT only (see Output policy).

## Intermediate JSON model
Schema: [../../shared/schemas/daily-scrum.schema.json](../../shared/schemas/daily-scrum.schema.json)

Top-level shape: `meta`, `sprint`, `release`, `rag {overall, counts}`, `items[]`, and the optional working lists `blockers[]`, `staleTickets[]`, `releaseImpacting[]`, plus a `notes` string. Each item carries `key`, `summary`, `status`, `risk` (required) and optional `assignee`, `priority`, `lastUpdated`, `releaseImpacting`, `blocker`. All risk/status literals are lowercase `red|amber|green`. **If validation fails, stop — render nothing from invalid state.**

## Output rendering
- Template used: [../../shared/templates/html/daily-scrum-dashboard.html](../../shared/templates/html/daily-scrum-dashboard.html) (self-contained; shared CSS via [../../shared/templates/css/enterprise-dashboard.css](../../shared/templates/css/enterprise-dashboard.css)).
- Output types produced: **interactive HTML dashboard** + **chat summary**.
- Dashboard features (pure function of the validated JSON): sprint/release summary header, overall RAG badge with counts, blockers panel, stale-ticket panel (no update > 2 working days → AMBER), release-impacting panel, item table grouped by assignee, a free-text meeting-notes area, per-item checkboxes, status/assignee filters, `localStorage` persistence for checkboxes/notes/filters, and an "export summary" button that emits the chat summary text.

## Output policy
- Persistence level: **transient** (hours to a single working day).
- Destination: **local artifact only** + a chat message. **No Confluence write** — a stand-up snapshot fails the 3-month value test by design. Re-run the Skill to regenerate today's picture.
- See [../../docs/output-policy.md](../../docs/output-policy.md) for the governing 3-month value rule.

## Safety / guardrails
- Read-only by default; no write-back to Jira/Confluence/Bitbucket. No opt-in write mode for this Skill.
- Anonymization: only canonical fake data — `ENTERPRISE_APP`, `APP-123/456/789/1011`, `R2026.06`, `Sprint 42`, `Alice/Bob/Charlie`, ISO `2026-06-XX` dates. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).

## Portability notes
The Skill depends on **capabilities**, not vendors: an *issue tracker* (Jira → Azure DevOps Boards, GitHub Issues/Projects, GitLab Issues), an optional *wiki* (Confluence → Azure DevOps Wiki, GitHub/GitLab wiki), and an optional *source/PR system* (Bitbucket → GitHub, GitLab, Azure Repos). Swap the read-only connector behind each capability; steps 3–10 are unchanged because they operate on the normalized item shape and the shared risk model.

## Examples
- [examples/daily-scrum.example.json](examples/daily-scrum.example.json) — validated intermediate JSON (Sprint 42 / R2026.06).
- [examples/chat-summary.example.md](examples/chat-summary.example.md) — the rendered chat summary.
- [examples/raw-input.example.md](examples/raw-input.example.md) — illustrative raw Jira export notes the Skill normalizes.
