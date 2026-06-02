# Release Governance (Knowledge)

> **Purpose:** define the enterprise **release lifecycle**, the **governance gates**
> that protect it, and the **go / conditional-go / no-go** decision model the Skills
> support.
>
> This is **knowledge**, not procedure. Skills (e.g. `release-readiness`) *read* this
> file to know what "ready" means; they do not redefine it. All RED/AMBER/GREEN
> meaning comes from the shared [risk model](./risk-classification.md) — this document
> **maps governance criteria onto that model** and never invents its own colours.

All examples use canonical fake data: application `ENTERPRISE_APP`, release `R2026.06`,
`Sprint 42`, tickets `APP-123` … `APP-1011`, and people `Alice` (Dev), `Bob` (QA),
`Charlie` (Release Manager).

---

## 1. Roles

| Role               | Person    | Responsibility in governance                                              |
|--------------------|-----------|---------------------------------------------------------------------------|
| Release Manager    | `Charlie` | Owns the gates, calls the go/no-go, confirms the deployment window, records sign-offs and accepted risks. |
| Developer          | `Alice`   | Delivers and merges release-scoped code; provides ETAs; supplies the rollback steps for her changes. |
| QA                 | `Bob`     | Owns SIT/UAT evidence; reports pass/fail/pending; signs off test quality. |

A single person never owns *both* the work and the gate that approves it. The Release
Manager is accountable for the decision; Dev and QA supply the evidence.

---

## 2. Release lifecycle stages

A release moves through eight stages. Each stage has an **owner** and produces the
**evidence** the next gate consumes. Stages are sequential; a stage may loop back
(e.g. a failed SIT returns work to development) but it never skips forward.

```
 planning ─▶ development ─▶ content freeze ─▶ SIT ─▶ UAT ─▶ go/no-go ─▶ deployment ─▶ post-release
    │             │               │            │      │        │            │              │
  scope        build &         scope is      system  user   decision     deploy in     verify &
  agreed       merge           locked        tested  tested  recorded     window        close out
```

| # | Stage           | Owner            | What happens                                                                 | Key evidence produced                         |
|---|-----------------|------------------|-----------------------------------------------------------------------------|-----------------------------------------------|
| 1 | Planning        | `Charlie`        | Release scope and target date agreed; tickets tagged to `R2026.06`.         | Scope list, target date `2026-06-30`.         |
| 2 | Development     | `Alice`          | Code built and merged; PRs opened and reviewed.                             | Merged PRs, ticket status, ETAs.              |
| 3 | Content freeze  | `Charlie`        | Scope is **locked**; no new tickets enter the release. Late changes need RM approval. | Frozen scope snapshot, exceptions log.        |
| 4 | SIT             | `Bob`            | System Integration Testing across components.                              | SIT result: pass / fail / pending.            |
| 5 | UAT             | `Bob` + business | User Acceptance Testing against business scenarios.                         | UAT result: pass / fail / pending, sign-off.  |
| 6 | Go / No-Go      | `Charlie`        | Gate review of all evidence; decision recorded.                            | Go / conditional-go / no-go decision record.  |
| 7 | Deployment      | `Charlie`        | Deploy within the **confirmed window** using the rollback plan on standby.  | Deployment record, window confirmation.       |
| 8 | Post-release    | `Charlie` + all  | Smoke checks, monitoring, incident watch, retrospective.                    | Post-release verification, lessons learned.   |

---

## 3. Governance gates

A **gate** is a checkpoint between stages. Each gate has **entry criteria** (what must
be true to *start* the gate review) and **exit criteria** (what must be true to *pass*).
A gate that is not passed blocks the next stage.

Every exit criterion below resolves to a RED/AMBER/GREEN status **via the shared risk
model** — the gate does not pass while any exit criterion is RED.

### 3.1 Gates table

| Gate                | Between stages          | Entry criteria (to begin)                                  | Exit criteria (to pass)                                                                 | Owner     |
|---------------------|-------------------------|------------------------------------------------------------|----------------------------------------------------------------------------------------|-----------|
| **G1 Scope Lock**   | Development → Freeze     | Target date set; all candidate tickets tagged to release.  | Scope agreed and frozen; no untriaged release tickets; every ticket has an assignee.    | `Charlie` |
| **G2 Code Complete**| Freeze → SIT            | Scope is frozen.                                           | All release-scoped PRs **merged**; no release-critical ticket **blocked**; no open **blocker**. | `Alice`   |
| **G3 SIT Pass**     | SIT → UAT               | Code complete (G2 passed).                                | **SIT passed** (not failed, not pending); critical dependencies resolved.              | `Bob`     |
| **G4 UAT Pass**     | UAT → Go/No-Go          | SIT passed (G3 passed).                                   | **UAT passed**; business sign-off captured; documentation complete.                    | `Bob`     |
| **G5 Go/No-Go**     | Go/No-Go → Deployment   | UAT passed (G4 passed).                                   | **Rollback plan present**; **deployment window confirmed**; all required sign-offs recorded; decision = go or conditional-go. | `Charlie` |
| **G6 Deploy Verify**| Deployment → Post-rel.  | Deployment executed in the confirmed window.             | Smoke checks pass; no Sev-1 incident open; monitoring nominal.                          | `Charlie` |

> A gate review is a **read-only** activity for the framework: a Skill *assesses* whether
> the exit criteria are met and reports status. It never transitions tickets, posts
> comments, or merges anything (see [architecture §6](../docs/architecture.md#6-read-only-by-default)).

---

## 4. Mapping governance criteria to the shared risk model

Each gate criterion below is expressed in terms of the
[RED/AMBER/GREEN rules](./risk-classification.md). This is the contract that makes a
gate decision **auditable**: every criterion has a deterministic colour.

| Governance criterion                          | Risk-model rule it triggers                              | Status when violated |
|-----------------------------------------------|----------------------------------------------------------|----------------------|
| Release-critical ticket blocked               | [RED](./risk-classification.md#2-red-rules)              | 🔴 RED               |
| Unresolved blocker                            | [RED](./risk-classification.md#2-red-rules)              | 🔴 RED               |
| PR not merged near release                    | [RED](./risk-classification.md#2-red-rules)              | 🔴 RED               |
| SIT failed                                    | [RED](./risk-classification.md#2-red-rules)              | 🔴 RED               |
| UAT failed                                    | [RED](./risk-classification.md#2-red-rules)              | 🔴 RED               |
| Rollback plan missing                         | [RED](./risk-classification.md#2-red-rules)              | 🔴 RED               |
| Deployment window not confirmed               | [RED](./risk-classification.md#2-red-rules)              | 🔴 RED               |
| Critical dependency unresolved                | [RED](./risk-classification.md#2-red-rules)              | 🔴 RED               |
| Ticket in progress near freeze / missing ETA  | [AMBER](./risk-classification.md#3-amber-rules)          | 🟠 AMBER             |
| SIT pending / UAT pending                      | [AMBER](./risk-classification.md#3-amber-rules)          | 🟠 AMBER             |
| Documentation incomplete                       | [AMBER](./risk-classification.md#3-amber-rules)          | 🟠 AMBER             |
| All criteria met (done / merged / signed off)  | [GREEN](./risk-classification.md#4-green-rules)          | 🟢 GREEN             |

Gate roll-up uses the [aggregation rules](./risk-classification.md#5-aggregation-roll-up):
a gate is RED if **any** criterion is RED, AMBER if none are RED but at least one is
AMBER, and GREEN only when all criteria are GREEN. Counts are always reported alongside.

---

## 5. The go / conditional-go / no-go decision model

Gate **G5** produces one of three outcomes. The Release Manager (`Charlie`) makes the
call; the framework supplies the evidence and the recommended default.

| Decision           | When it applies                                                                 | Default mapping to risk roll-up                  | Required record                                  |
|--------------------|---------------------------------------------------------------------------------|-------------------------------------------------|--------------------------------------------------|
| **Go**             | All gate criteria are GREEN. Nothing outstanding.                               | Overall 🟢 GREEN.                                | Decision = go; sign-offs attached.               |
| **Conditional-Go** | Roll-up is 🟠 AMBER: no RED, but open AMBER items that the RM **accepts as risk** with named owners and ETAs. | Overall 🟠 AMBER with documented accepted risks. | Decision = conditional-go; each accepted risk has owner + ETA + mitigation. |
| **No-Go**          | Any criterion is 🔴 RED, or the RM judges accumulated risk unacceptable.        | Overall 🔴 RED (or RM override).                 | Decision = no-go; blocking items listed; new gate review scheduled. |

**Important:** the framework never *auto-approves* a release. A GREEN roll-up yields a
**recommended** "go"; a human still records the decision. Conditional-go always requires
explicit, written risk acceptance — an AMBER roll-up never silently becomes a go.

### 5.1 Worked example (fake data, `R2026.06`)

At the `R2026.06` G5 review, the evidence is:

- `APP-123` — checkout fails on expired session — **Blocked** → 🔴 RED (release-critical).
- `APP-456` — payment webhook retry — **In Progress**, has ETA → 🟠 AMBER.
- `APP-789` — v2 orders docs — **Done** → 🟢 GREEN.
- `APP-1011` — rollback plan for `R2026.06` — **Missing** → 🔴 RED.

Roll-up: `red: 2, amber: 1, green: 1` → overall 🔴 **RED** → recommended decision is
**no-go**. `Charlie` records no-go, lists `APP-123` and `APP-1011` as blockers, and
schedules a new G5 once both clear. If only `APP-456` remained (roll-up AMBER),
`Charlie` could record **conditional-go** with `APP-456` named as an accepted risk owned
by `Bob` with an ETA.

---

## 6. Deployment window confirmation

The **deployment window** is the approved time slot for production deployment. Until it
is confirmed, gate G5 cannot pass — an unconfirmed window is a
[RED condition](./risk-classification.md#2-red-rules).

A confirmed window record must contain:

- **Date and time range** (e.g. `2026-06-30` 22:00–23:30, timezone explicit).
- **Approver** (`Charlie`) and approval date (`2026-06-XX`).
- **Change-freeze / blackout check** — the window does not collide with a known freeze.
- **On-call coverage** named for the window.

If any field is missing, the window is treated as **not confirmed** → 🔴 RED.

---

## 7. Rollback plan requirements

Every release must have a rollback plan **before** G5. A missing rollback plan is a
[RED condition](./risk-classification.md#2-red-rules). A valid rollback plan contains:

| Element                | Requirement                                                              |
|------------------------|-------------------------------------------------------------------------|
| Trigger conditions     | Explicit "roll back if…" criteria (e.g. Sev-1, error rate threshold).   |
| Rollback steps         | Ordered, executable steps to restore the prior known-good state.        |
| Data considerations    | Whether migrations are reversible; how to handle data written post-deploy. |
| Owner                  | Named owner who can execute the rollback (e.g. `Alice` for app changes).|
| Time-to-rollback (RTO) | Estimated time to complete the rollback.                                |
| Verification           | How "rollback succeeded" is confirmed.                                  |

A rollback plan that exists but is missing trigger conditions or steps is **incomplete**
→ treat as missing → 🔴 RED.

---

## 8. Sign-off requirements

A sign-off is a named, dated approval recorded against a gate. Sign-offs are evidence,
not formalities; a gate with missing required sign-offs cannot be GREEN.

| Gate | Required sign-off(s)                                  | Signed by         |
|------|------------------------------------------------------|-------------------|
| G3   | SIT result accepted                                  | `Bob` (QA)        |
| G4   | UAT result + business acceptance                     | `Bob` + business  |
| G5   | Go / conditional-go / no-go decision                 | `Charlie` (RM)    |
| G5   | Each accepted risk (conditional-go only)             | `Charlie` (RM)    |

Each sign-off record carries: gate, signer role + name, date (`2026-06-XX`), and the
decision/evidence referenced. Missing or undated sign-offs make the criterion AMBER (if
the underlying work is healthy) or leave a RED standing (if the work itself is RED).

---

## 9. How Skills use this knowledge

- A release-readiness Skill **reads** this file plus the
  [risk model](./risk-classification.md), collects evidence read-only (see
  [architecture §4](../docs/architecture.md#4-the-intermediate-json-pattern)), classifies
  each gate criterion, rolls up, and renders a gate report with a **recommended**
  decision.
- The Skill **never** transitions tickets, confirms the window, or records the decision
  itself — those are human actions by `Charlie`. The framework's job is to make the
  decision **explainable and auditable**, not to make it autonomously.

---

## 10. Related documents

- Shared risk model: [risk-classification.md](./risk-classification.md)
- Architecture and pipeline: [../docs/architecture.md](../docs/architecture.md)
- Agile ceremonies that feed planning: [agile-ceremonies.md](./agile-ceremonies.md)
- How Skills read source systems: [mcp-tool-usage-rules.md](./mcp-tool-usage-rules.md)
