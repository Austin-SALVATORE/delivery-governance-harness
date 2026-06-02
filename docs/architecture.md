# Architecture — Delivery Governance Harness

> **Tagline:** *From delivery data to governed decisions.*
>
> This document explains **how** the framework is built and **why** it is built this way. It assumes
> you have read the [README](../README.md) and complements the
> [implementation-plan.md](./implementation-plan.md), which is the single source of truth for the
> Version 1 build contracts.

---

## 1. Overview

Delivery Governance Harness is a **deterministic SOP framework**. Its job is to take messy delivery
data and produce **governed, auditable decisions** — repeatably. The architecture exists to guarantee
three things:

1. The same input always produces the same output (**determinism**).
2. Every decision can be traced from source data to result (**auditability**).
3. Nothing dangerous happens by accident (**read-only by default**).

Everything below is in service of those three guarantees.

---

## 2. Layered architecture

The framework separates concerns into independent layers. Each layer has a single responsibility and
can evolve without forcing changes in the others.

| Layer        | Location                              | Responsibility                                   | Changes when…                       |
|--------------|---------------------------------------|--------------------------------------------------|-------------------------------------|
| **Process**  | `skills/*/SKILL.md`                   | The deterministic SOP — ordered, explicit steps  | A ceremony or procedure changes     |
| **Knowledge**| `knowledge/`                          | Governance rules, ceremonies, definitions        | Organizational policy changes       |
| **Rules**    | `knowledge/risk-classification.md`    | Shared RED / AMBER / GREEN logic                 | The risk model changes (rarely)     |
| **Schemas**  | `shared/schemas/`                     | Intermediate JSON contracts                      | The data shape changes              |
| **Templates**| `shared/templates/`                   | Reusable HTML / email / markdown rendering       | Presentation changes                |
| **Examples** | `skills/*/examples/`                  | Realistic fake inputs and rendered outputs       | A Skill's contract changes          |

The key architectural rule: **Process depends on Rules and Schemas, never the reverse.** A Skill reads
the shared risk model; the risk model knows nothing about any particular Skill. This is what stops
"RED" from meaning one thing in [daily-scrum](../skills/daily-scrum/SKILL.md) and another thing in
[release-readiness](../skills/release-readiness/SKILL.md).

### 2.1 Why this layering matters for governance

Auditors and release managers do not want to read code; they want to read **rules** and **steps**.
Putting the risk model in [knowledge/risk-classification.md](../knowledge/risk-classification.md) and
the procedure in `SKILL.md` means the governance logic lives in plain, reviewable documents — not
buried in an LLM prompt or a script.

---

## 3. The deterministic-SOP philosophy

### 3.1 Why not autonomous agents?

An autonomous agent decides, at runtime, *what* to do and *in what order*. For most assistant tasks
that is a feature. For **governance** it is a liability:

- **Drift.** Two runs of the same agent on the same data can take different paths and reach different
  conclusions. Governance requires the opposite.
- **Auditability gap.** When the path is emergent, reconstructing "why did it decide this?" after the
  fact is hard or impossible.
- **Unplanned actions.** An agent with tools may take an action nobody approved — exactly what you do
  not want near a release pipeline.
- **Weak-LLM fragility.** Autonomy leans on strong reasoning. Self-hosted models may be weaker, so the
  more we rely on model judgment, the less reliable the outcome.

### 3.2 What a Skill is instead

A **Skill** is an **AI-executable SOP**: an explicit, ordered procedure with a defined input contract
and a defined output contract. The model is asked to *follow steps*, not to *decide the steps*.

This trades flexibility for the properties governance actually needs:

| Need                | Autonomous agent | Deterministic Skill |
|---------------------|------------------|---------------------|
| Repeatability       | ✗                | ✓                   |
| Step-level audit    | ✗                | ✓ (steps in SKILL.md) |
| Safety (no surprises)| ✗               | ✓ (read-only default) |
| Runs on weak LLMs   | ✗                | ✓ (explicit steps)  |

Because self-hosted LLMs may be weaker than frontier models, each `SKILL.md` is written **explicitly
and exhaustively** — every step spelled out, every edge case named, leaving minimal room for model
improvisation.

---

## 4. The intermediate-JSON pattern

The heart of the architecture is a single, shared pipeline that every Skill follows:

```
Knowledge Sources ──▶ Collect ──▶ Normalize ──▶ Intermediate JSON ──▶ Render Output
                                                  (validated by schema)
```

The **intermediate JSON** is a validated, machine-readable snapshot of the Skill's understanding of
the world *before* any human-facing output is produced. It is the contract between "thinking" and
"presentation".

### 4.1 Why this matters

- **Determinism.** Rendering is a pure function of validated JSON. The same JSON always produces the
  same dashboard, email, or markdown.
- **Testability.** Examples can be checked against schemas with
  [`scripts/validate-json-examples.js`](../scripts/validate-json-examples.js) without rendering
  anything.
- **Separation of concerns.** Collection logic, governance logic, and presentation logic never bleed
  into each other.
- **Portability.** The collection step can read Jira via MCP today and Azure DevOps tomorrow; as long
  as it emits valid intermediate JSON, **nothing downstream changes**.

### 4.2 Example intermediate JSON (fake data)

This snippet conforms to
[`shared/schemas/daily-scrum.schema.json`](../shared/schemas/daily-scrum.schema.json). All values are
canonical fake data; status literals are the lowercase strings defined in the
[risk model](../knowledge/risk-classification.md#7-machine-readable-values).

```json
{
  "meta": {
    "skill": "daily-scrum",
    "generatedAt": "2026-06-02T08:30:00Z",
    "application": "ENTERPRISE_APP",
    "sources": ["jira", "bitbucket"]
  },
  "sprint": {
    "name": "Sprint 42",
    "startDate": "2026-06-01",
    "endDate": "2026-06-14",
    "goal": "Stabilize checkout flow for R2026.06"
  },
  "release": {
    "name": "R2026.06",
    "targetDate": "2026-06-30"
  },
  "rag": {
    "overall": "red",
    "counts": { "red": 1, "amber": 1, "green": 1 }
  },
  "items": [
    {
      "key": "APP-123",
      "summary": "Checkout fails on expired session",
      "assignee": "Alice",
      "status": "Blocked",
      "priority": "Critical",
      "risk": "red",
      "lastUpdated": "2026-06-01",
      "releaseImpacting": true,
      "blocker": true
    },
    {
      "key": "APP-456",
      "summary": "Add retry to payment webhook",
      "assignee": "Bob",
      "status": "In Progress",
      "priority": "High",
      "risk": "amber",
      "lastUpdated": "2026-06-02"
    },
    {
      "key": "APP-789",
      "summary": "Update API docs for v2 orders",
      "assignee": "Charlie",
      "status": "Done",
      "priority": "Medium",
      "risk": "green",
      "lastUpdated": "2026-06-02"
    }
  ]
}
```

Note how the **roll-up is explainable**: `overall` is `red` because at least one item is `red`
(`APP-123` is a blocked, release-impacting blocker), and the `counts` are always reported alongside it,
exactly as required by the [aggregation rules](../knowledge/risk-classification.md#5-aggregation-roll-up).

---

## 5. How a Skill executes, step by step

Using `daily-scrum` as the worked example, but every Skill follows the same shape:

1. **Load knowledge.** Read the shared
   [risk-classification rules](../knowledge/risk-classification.md) and any ceremony definitions in
   `knowledge/`. The Skill **does not** define its own RED/AMBER/GREEN logic.
2. **Collect (read-only).** Query the configured sources (e.g. Jira, Bitbucket) for the in-scope
   sprint/release. In a portable deployment this happens through MCP tools; in examples it is fake
   input data. No writes occur.
3. **Normalize.** Map each raw record into the canonical item shape (`key`, `summary`, `status`,
   `assignee`, `priority`, `lastUpdated`, flags). Vendor-specific fields are dropped here, which is
   what makes the rest of the pipeline tool-agnostic.
4. **Classify.** Apply the shared risk rules to each item to assign `risk: red|amber|green`, then
   roll up to an overall RAG with counts.
5. **Assemble intermediate JSON.** Build the object and **validate it against the schema**. If
   validation fails, the Skill stops here — no output is rendered from invalid state.
6. **Render output.** Feed the validated JSON into the appropriate
   [template](../shared/templates/) (HTML dashboard, Outlook email, or Confluence markdown).
7. **Apply output policy.** Decide persistence per
   [output-policy.md](./output-policy.md). A Daily Scrum dashboard is transient; a release note is
   kept.

The critical invariant: **steps 1–5 never produce side effects, and step 6 never runs on unvalidated
JSON.**

---

## 6. Read-only by default

The framework treats source systems as **authoritative and untouchable**. By default a Skill:

- only **reads** from Jira, Confluence, Bitbucket (or their equivalents);
- never creates, edits, transitions, comments on, or deletes anything;
- produces outputs as **local artifacts** (HTML/email/markdown) that a human reviews and chooses to
  send or publish.

A future, **guarded write-back** mode (e.g. publishing release notes to Confluence) is on the
[roadmap](../README.md#future-roadmap) but is **explicit opt-in** and out of scope for Version 1. The
default posture is the safe one.

---

## 7. Portability: abstraction over tools and LLMs

The framework is built to outlive any single tool or model.

### 7.1 Tool abstraction

The only place that knows about a specific tool is the **Collect** step. Everything after Normalize
operates on canonical shapes. To support a new backend you replace one step's data source:

```
Jira (MCP)        ─┐
Azure DevOps      ─┤
GitHub / GitLab   ─┼─▶ Collect ──▶ Normalize ──▶ (identical pipeline from here on)
ServiceNow        ─┤
SharePoint / KBs  ─┘
```

This is why the README insists the framework "MUST NOT be tightly coupled" to Jira/Confluence/
Bitbucket: those are the **default** connectors, not a dependency.

### 7.2 LLM abstraction

Skills are written for the **weakest expected model**, not the strongest. Explicit, numbered steps and
schema validation mean a self-hosted model that cannot reason its way to the right procedure can still
*follow* the procedure correctly. Stronger models simply follow the same steps faster. No Skill relies
on a capability unique to a frontier model.

---

## 8. ASCII data-flow diagram

```
                          ┌──────────────────────────────────────────────┐
                          │                KNOWLEDGE LAYER                 │
                          │  knowledge/risk-classification.md  (shared)    │
                          │  knowledge/ ceremonies, definitions            │
                          └───────────────────────┬──────────────────────┘
                                                   │ (read, never copied)
                                                   ▼
  ┌───────────────┐   read-only   ┌───────────┐   ┌───────────┐   ┌──────────────────────┐
  │ SOURCE SYSTEMS│──────────────▶│  COLLECT  │──▶│ NORMALIZE │──▶│  CLASSIFY (risk RAG)  │
  │ Jira / Conf / │   (MCP tools) │ (tool-    │   │ (canonical│   │  using shared rules   │
  │ Bitbucket /…  │               │  specific)│   │  shapes)  │   └───────────┬──────────┘
  └───────────────┘               └───────────┘   └───────────┘               │
                                                                               ▼
                                                          ┌────────────────────────────────┐
                                                          │      INTERMEDIATE JSON          │
                                                          │  validated by shared/schemas/   │
                                                          │  ── STOP if invalid ──          │
                                                          └────────────────┬───────────────┘
                                                                           │ (pure render)
                                                                           ▼
                          ┌────────────────────────────────────────────────────────────────┐
                          │                        RENDER OUTPUT                             │
                          │  HTML dashboard │ Outlook email │ Confluence markdown │ summary  │
                          │            using shared/templates/  (no side effects)            │
                          └────────────────────────────────────┬───────────────────────────┘
                                                                ▼
                                              ┌──────────────────────────────┐
                                              │   OUTPUT POLICY               │
                                              │   transient vs. persisted     │
                                              │   (docs/output-policy.md)     │
                                              └──────────────────────────────┘
```

---

## 9. Where to go next

- Build contracts and order: [implementation-plan.md](./implementation-plan.md)
- Shared risk model: [knowledge/risk-classification.md](../knowledge/risk-classification.md)
- Running it in practice: [usage-with-opencode.md](./usage-with-opencode.md)
- Persistence decisions: [output-policy.md](./output-policy.md)
- Writing a new Skill: [skill-authoring-guide.md](./skill-authoring-guide.md)
- Fake-data rules: [safety-and-anonymization.md](./safety-and-anonymization.md)
