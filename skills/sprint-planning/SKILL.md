# Skill: sprint-planning

> Turns the backlog and team velocity into a governed sprint-planning proposal — capacity, candidate scope, dependencies, and risks — so the team commits to a realistic, defensible sprint.

## Purpose
Produce a deterministic planning proposal for the upcoming sprint (canonically `Sprint 42`) of `ENTERPRISE_APP`. The Skill sums member availability into a capacity figure, selects candidate backlog items up to that capacity, flags dependencies and risks against the shared risk model, and suggests assignments. It supports the planning decision of *"what can we realistically commit to this sprint, and what could derail it?"* — rendered as an interactive dashboard and an optional summary. It is a sprint-level proposal, not a record.

## Data Sources (read-only)
- **Jira — REQUIRED.** Source of two things: the **backlog** (candidate items with key, summary, story points, priority, dependencies) and **velocity / capacity** signal (per-member available points for the sprint). Read via MCP tools in deployment; via `examples/sprint-planning.example.json` in this repo.
- **Confluence — OPTIONAL.** Read-only enrichment (e.g. the sprint-goal page or a capacity/leave register) when available. If absent, derive capacity from Jira alone and omit `sprint.goal`.
- **Writes: None.** This Skill is read-only. It does not mutate Jira or Confluence. The proposal is produced as files for the team to review — the Skill does not commit scope back to Jira itself unless a guarded write-back mode is explicitly opted in (see [../../docs/safety-and-anonymization.md §3](../../docs/safety-and-anonymization.md#3-read-only-by-default--write-back-opt-in)).

## Preconditions
- The upcoming sprint is defined with a `name`, `startDate`, and `endDate` (canonically `Sprint 42`).
- A non-empty, estimated backlog exists in Jira for `ENTERPRISE_APP` (candidate items have story points).
- Per-member availability for the sprint is known (from Jira/Confluence or the team).
- Jira is reachable read-only.
- If any precondition is not met, STOP and report which one. Do not produce a proposal or any output.

## Procedure (deterministic, ordered)
1. **Load knowledge.** Read [../../knowledge/risk-classification.md](../../knowledge/risk-classification.md). Do NOT redefine risk rules here.
2. **Collect (read-only).** From Jira, fetch the upcoming sprint's window, the team members with their per-member available points, and the estimated, prioritized backlog (each item with key, summary, story points, priority, and any dependency links). If Confluence is available, fetch the sprint goal and any leave/capacity notes.
3. **Compute capacity (capacity math).** Build `capacity.members[]` as `{name, role, availablePoints}`. Set `capacity.totalPoints` = the **sum of every member's `availablePoints`**. This sum is the planning ceiling. (Example: Alice 8 + Bob 5 + Charlie 2 = 15.)
4. **Normalize candidates.** Map each backlog item to a candidate `{key, summary, points, priority, dependencies?}`. Drop vendor-specific fields. Keep dependency links as a list of ticket keys.
5. **Select candidate scope vs capacity.** Order the backlog by priority (`Critical > High > Medium > Low`), then by readiness (fewest unresolved dependencies first). Walking down that order, add each candidate while the **running sum of selected `points` ≤ `capacity.totalPoints`**. Stop adding when the next item would exceed the ceiling. Set `capacity.committedPoints` = the sum of selected candidates' points (`committedPoints ≤ totalPoints`). Name these edge cases explicitly:
   - A candidate larger than the remaining capacity is **skipped**, not split; continue checking smaller lower-priority items that still fit.
   - If the highest-priority item alone exceeds total capacity, include it but flag a **RED** risk that the sprint is over-committed by design (it must be split or capacity raised).
6. **Flag dependencies.** For each selected candidate with a dependency, add a `dependencies[]` entry `{from, to, description, risk}`. Apply the shared risk rules to set `risk`:
   - A **critical/unresolved dependency** (the `to` item is not Done and is itself in this or a later sprint) → **RED** ([risk model §2](../../knowledge/risk-classification.md#2-red-rules)).
   - A dependency that is in progress / not yet started but tracked → **AMBER** ([risk model §3](../../knowledge/risk-classification.md#3-amber-rules)).
   - A dependency already **Done** with no open work → **GREEN** ([risk model §4](../../knowledge/risk-classification.md#4-green-rules)).
7. **Classify candidate and planning risks.** Set each candidate's `risk` to `red|amber|green` using the shared rules (e.g. unresolved critical dependency or missing estimate → escalate severity; in-progress/at-risk → AMBER; ready with no open dependency → GREEN), reporting the highest applicable status ([risk model §1](../../knowledge/risk-classification.md#1-status-meaning)). Add `risks[]` entries `{description, risk, mitigation}` for planning-level concerns (e.g. over-commitment, a single-owner bottleneck, an external dependency).
8. **Suggest assignment.** For each candidate set `suggestedAssignee` by matching role to work (Dev → `Alice`, QA → `Bob`, Release Manager → `Charlie`) and respecting each member's remaining `availablePoints`; do not assign a member beyond their availability. Leave `suggestedAssignee` unset if no member fits.
9. **Assemble intermediate JSON.** Build the object defined by the schema below. Set `meta.skill` = `"sprint-planning"`, `meta.application` = `"ENTERPRISE_APP"`, `meta.generatedAt` to the current date-time, and `meta.sources` to the sources actually used (subset of `jira|confluence|bitbucket`).
10. **Validate.** Validate against [../../shared/schemas/sprint-planning.schema.json](../../shared/schemas/sprint-planning.schema.json). All risk literals are lowercase `red|amber|green`. If validation FAILS, STOP. Render nothing from invalid state.
11. **Render.** Feed the validated JSON into the dashboard template (see Output rendering) and produce the optional summary.
12. **Apply output policy.** Persist per [../../docs/output-policy.md](../../docs/output-policy.md): sprint-level (see Output policy).

## Capacity math (summary)
- `capacity.totalPoints` = Σ `members[].availablePoints` — the planning ceiling.
- Candidates are selected in priority/readiness order while the running point total stays **≤** `totalPoints`.
- `capacity.committedPoints` = Σ selected candidates' `points`, and must satisfy `committedPoints ≤ totalPoints`.
- An item that does not fit is skipped, never split silently; over-commitment is surfaced as a RED risk, not hidden.

## Intermediate JSON model
Schema: [../../shared/schemas/sprint-planning.schema.json](../../shared/schemas/sprint-planning.schema.json)

Top-level shape: `meta`, `sprint {name, startDate, endDate, goal?}`, `capacity {totalPoints, committedPoints?, members[]}`, `candidates[]`, and optional `dependencies[]` and `risks[]`. Each member: `name`, `availablePoints` (required) plus optional `role`. Each candidate: `key`, `summary`, `points`, `risk` (required) plus optional `priority`, `suggestedAssignee`, `dependencies[]`. Each dependency: `from`, `to`, `risk` (required) plus optional `description`. Each risk: `description`, `risk` (required) plus optional `mitigation`. All risk literals are lowercase `red|amber|green`. **If validation fails, stop — render nothing from invalid state.**

## Output rendering
- Template used: [../../shared/templates/html/sprint-planning-dashboard.html](../../shared/templates/html/sprint-planning-dashboard.html) (self-contained; shared CSS [../../shared/templates/css/enterprise-dashboard.css](../../shared/templates/css/enterprise-dashboard.css)).
- Output types produced: **interactive HTML dashboard** + **optional planning summary**. The dashboard shows the capacity summary (total vs committed), candidate scope table with suggested assignees, dependencies, and a risk panel. Rendering is a pure function of the validated JSON.

## Output policy
- Persistence level: **sprint-level** (kept for the current sprint; usually does not pass the 3-month test).
- Destination: local HTML dashboard; the optional summary may be shared in chat/email if useful. No durable Confluence write by default — a planning proposal is superseded once the sprint starts.
- See [../../docs/output-policy.md](../../docs/output-policy.md) for the governing 3-month value rule.

## Safety / guardrails
- Read-only by default; no write-back to Jira/Confluence. Committing scope into Jira is a human action (or a guarded, explicitly opted-in write-back mode), never an automatic side effect.
- Anonymization: only canonical fake data — `ENTERPRISE_APP`, `APP-123/456/789/1011`, `R2026.06`, `Sprint 42`, `Alice/Bob/Charlie`, ISO `2026-06-XX` dates. See [../../docs/safety-and-anonymization.md](../../docs/safety-and-anonymization.md).

## Portability notes
The Skill is defined by capabilities, not vendors: an *issue tracker* for backlog and velocity (Jira → Azure DevOps Boards, GitHub/GitLab Issues) and an optional *wiki* for the sprint goal and capacity register (Confluence → Azure DevOps Wiki, SharePoint). Swap each read-only connector; steps 3–12 — capacity math, selection, dependency/risk flagging, validate, render — are unchanged because they operate on the normalized member/candidate shapes and the shared risk model.

## Examples
- [examples/sprint-planning.example.json](examples/sprint-planning.example.json) — validated planning model (Sprint 42, members Alice/Bob/Charlie, candidates with dependencies and risks).
- [examples/planning-summary.example.md](examples/planning-summary.example.md) — the optional rendered planning summary.
