# Agile Ceremonies (Knowledge)

> **Purpose:** define the agile ceremonies the framework's Skills **support** — what each
> ceremony is for, what data it needs from delivery tools, and where a deterministic Skill
> helps the humans **without replacing** them.
>
> This is **knowledge**, not procedure. The framework does not run your ceremonies. It
> prepares accurate, auditable inputs (status, risk, capacity) so the team spends ceremony
> time on conversation and decisions, not on data-gathering.

A ceremony is a **human** event. A Skill is a deterministic SOP that produces a
**read-only snapshot** the humans use. The Skill never decides scope, never reassigns
work, never closes a retro — it surfaces facts. All RED/AMBER/GREEN colouring comes from
the shared [risk model](./risk-classification.md).

All examples use canonical fake data: `Sprint 42`, release `R2026.06`, application
`ENTERPRISE_APP`, tickets `APP-123` … `APP-1011`, and `Alice` (Dev), `Bob` (QA),
`Charlie` (Release Manager).

---

## 1. Daily Scrum

| Aspect      | Detail                                                                                  |
|-------------|----------------------------------------------------------------------------------------|
| **Purpose** | Synchronize the team on progress toward the sprint goal and surface impediments early.  |
| **Timebox** | 15 minutes, daily, same time and place.                                                 |
| **Inputs**  | Current ticket statuses, what changed since yesterday, blockers, items with no recent update. |
| **Outputs** | Shared understanding of progress; a list of impediments with owners.                    |

**Anti-patterns** (the framework is designed to reduce these):

- Turning the standup into a status meeting for the manager rather than team sync.
- Spending the timebox reading the board aloud instead of discussing blockers — a prepared
  snapshot removes this.
- Silent blockers: tickets stuck with no update for >2 working days
  ([AMBER](./risk-classification.md#3-amber-rules)) going unmentioned.
- Going over 15 minutes by debugging in the meeting instead of taking it offline.

**Data each ceremony needs from delivery tools:** ticket key, summary, assignee, status,
priority, last-updated date, blocker flag, release-impact flag. (See the canonical item
shape in [architecture §4.2](../docs/architecture.md#42-example-intermediate-json-fake-data).)

**How the framework supports it (does not replace it):** the `daily-scrum` Skill collects
the above **read-only**, classifies each item with the shared risk model, rolls up to an
overall RAG, and renders a dashboard. The team still *runs* the standup; the Skill just
gives them an accurate, pre-classified starting point so the 15 minutes go to impediments.

> Example: for `Sprint 42` the dashboard shows `APP-123` (Blocked, `Alice`) as 🔴 RED and
> `APP-456` (In Progress, `Bob`) as 🟠 AMBER, so the standup opens directly on the blocker.

---

## 2. Sprint Planning

| Aspect      | Detail                                                                                  |
|-------------|----------------------------------------------------------------------------------------|
| **Purpose** | Agree the sprint goal and select a realistic, dependency-aware scope the team can commit to. |
| **Timebox** | Up to 2 hours per week of sprint (e.g. ~4 hours for a 2-week sprint).                   |
| **Inputs**  | Team **capacity**, historical **velocity**, **story points** on refined candidate items, **dependencies**, the proposed sprint goal. |
| **Outputs** | A sprint goal and a committed scope (the sprint backlog).                               |

**Key concepts the data must capture:**

- **Capacity** — available person-days this sprint after leave/holidays/meetings.
  Example: `Alice` 9 days, `Bob` 8 days for `Sprint 42`.
- **Velocity** — points completed in recent comparable sprints, used as a sanity ceiling
  for commitment (not a target to inflate).
- **Story points** — relative size estimates on **refined** candidate items only; unsized
  items are not eligible for commitment.
- **Candidate scope selection** — ordered backlog items considered for the sprint, filtered
  by readiness (sized, no unresolved dependency).
- **Dependencies** — cross-ticket or cross-team links that could block delivery; an
  unresolved critical dependency is a [RED](./risk-classification.md#2-red-rules) signal
  even before the sprint starts.

**Anti-patterns:** committing above proven velocity; pulling in unsized or unrefined items;
ignoring known dependencies; planning without real capacity numbers.

**How the framework supports it (does not replace it):** the `sprint-planning` Skill
collects candidate items, capacity, velocity, points, and dependency links **read-only**,
flags items that are not commit-ready (unsized, unassigned, dependency-blocked) using the
shared risk model, and renders a planning aid: candidate list with sizes, capacity-vs-
proposed-load, and a dependency/risk column. The **team** still chooses the goal and the
commitment; the Skill makes the trade-offs visible and consistent.

> Example: for `Sprint 42`, candidate `APP-1011` shows 🔴 RED because it has a critical
> unresolved dependency, so the team can consciously defer it rather than discovering the
> block mid-sprint.

---

## 3. Sprint Review

| Aspect      | Detail                                                                                  |
|-------------|----------------------------------------------------------------------------------------|
| **Purpose** | Inspect the increment with stakeholders and gather feedback on what was built.          |
| **Timebox** | Up to 1 hour per week of sprint.                                                         |
| **Inputs**  | Items completed this sprint (status = Done), what was **not** finished and why, demo-ready increment. |
| **Outputs** | Stakeholder feedback; updated backlog priorities; record of done vs. carried-over work. |

**Anti-patterns:** demoing unfinished work as done; treating review as sign-off theatre;
no stakeholders present.

**How the framework supports it (does not replace it):** a Skill can produce a read-only
"what completed in `Sprint 42`" summary — items at status Done (🟢 GREEN per the
[risk model](./risk-classification.md#4-green-rules)) versus items carried over (AMBER/RED)
— so the review is grounded in real status, not optimistic recollection. The conversation
and the feedback remain entirely human.

---

## 4. Sprint Retrospective

| Aspect      | Detail                                                                                  |
|-------------|----------------------------------------------------------------------------------------|
| **Purpose** | Inspect *how* the team worked and agree concrete improvements for the next sprint.       |
| **Timebox** | Up to 45 minutes per week of sprint.                                                     |
| **Inputs**  | Sprint metrics (planned vs. completed, carry-over count, blocker frequency), team observations. |
| **Outputs** | A small number of actionable improvements with owners.                                  |

**Anti-patterns:** no actions out of the retro; the same problems every sprint; blame
instead of process focus; metrics ignored in favour of vibes.

**How the framework supports it (does not replace it):** a Skill can supply factual
inputs — e.g. `Sprint 42` had `planned: 24 pts, completed: 18 pts, carried over: APP-456,
APP-1011`, and `APP-123` was blocked for 3 days — so the team's discussion starts from
shared facts. The framework **never** generates the improvement actions; people do.

---

## 5. Backlog Refinement

| Aspect      | Detail                                                                                  |
|-------------|----------------------------------------------------------------------------------------|
| **Purpose** | Keep upcoming backlog items ready: clarified, sized, and dependency-aware before planning. |
| **Timebox** | Ongoing; typically up to ~10% of team capacity.                                         |
| **Inputs**  | Upcoming backlog items, acceptance criteria, current sizes, dependency links.           |
| **Outputs** | A "ready" backlog: items with clear criteria, estimates, and no blocking dependencies.  |

**Anti-patterns:** refining items too far ahead to be useful; sizing without acceptance
criteria; leaving dependencies undiscovered until planning.

**How the framework supports it (does not replace it):** a Skill can produce a read-only
**readiness report** — which upcoming items are missing acceptance criteria, missing an
estimate, missing an assignee ([AMBER](./risk-classification.md#3-amber-rules)), or carry
an unresolved dependency ([RED](./risk-classification.md#2-red-rules)). The team uses it to
target refinement; the framework does not edit tickets or write estimates.

---

## 6. Ceremony → Skill → outputs map

| Ceremony            | Supporting Skill   | Data it reads (read-only)                                      | Outputs (artifacts for the humans)                                  |
|---------------------|--------------------|---------------------------------------------------------------|---------------------------------------------------------------------|
| Daily Scrum         | `daily-scrum`      | Ticket status, assignee, last-updated, blocker/release flags.  | RAG dashboard for `Sprint 42`; impediment list; counts roll-up.     |
| Sprint Planning     | `sprint-planning`  | Candidate items, capacity, velocity, story points, dependencies.| Candidate list with sizes; capacity-vs-load; dependency/risk column.|
| Sprint Review       | *(snapshot reuse)* | Completed vs. carried-over items.                             | Done/carry-over summary for the increment.                          |
| Sprint Retrospective| *(snapshot reuse)* | Planned vs. completed points, carry-over, blocker durations.   | Factual metrics pack for the discussion.                            |
| Backlog Refinement  | *(snapshot reuse)* | Upcoming items, acceptance criteria, sizes, dependencies.     | Readiness report flagging unready items.                            |

> `daily-scrum` and `sprint-planning` are the two ceremony Skills with dedicated SOPs.
> Review, Retrospective, and Refinement are supported by **reusing** the same read-only
> collection + shared risk classification to produce a focused snapshot — they never get a
> Skill that *runs* the ceremony.

---

## 7. The line the framework will not cross

| The framework **does**                                  | The framework **does not**                                  |
|---------------------------------------------------------|-------------------------------------------------------------|
| Read status, capacity, points, dependencies.            | Decide the sprint goal or the commitment.                   |
| Classify items with the shared risk model.              | Reassign, transition, estimate, or comment on tickets.      |
| Render dashboards and snapshots for humans.             | Run, facilitate, or replace any ceremony.                   |
| Make trade-offs and risks **visible** and consistent.   | Make the decisions that belong to `Alice`, `Bob`, `Charlie`.|

Everything stays [read-only by default](../docs/architecture.md#6-read-only-by-default).

---

## 8. Related documents

- Shared risk model: [risk-classification.md](./risk-classification.md)
- Release gates that consume planning output: [release-governance.md](./release-governance.md)
- How Skills read source systems: [mcp-tool-usage-rules.md](./mcp-tool-usage-rules.md)
- Architecture and pipeline: [../docs/architecture.md](../docs/architecture.md)
