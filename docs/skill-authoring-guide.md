# Skill Authoring Guide

> **Tagline:** *From delivery data to governed decisions.*
>
> This guide explains how to author a new **Skill** — an AI-executable Standard Operating Procedure
> (SOP). Read [architecture.md](./architecture.md) first to understand *why* Skills are deterministic;
> this document is the *how*.

A Skill is **not** an autonomous agent. It is an explicit, ordered procedure the model **follows** — it
does not decide the steps. Everything below exists to keep Skills deterministic, auditable, portable, and
runnable on weaker self-hosted models.

---

## 1. Anatomy of a Skill folder

Every Skill lives under `skills/<skill-name>/` with this layout:

```
skills/<skill-name>/
├── SKILL.md        # The deterministic SOP. The contract. The thing the model follows.
├── README.md       # Human-facing overview: what it does, when to run it, sample output.
└── examples/
    ├── input.json          # Realistic FAKE input data (canonical values only).
    ├── intermediate.json   # Validated intermediate JSON conforming to the schema.
    └── output.<ext>        # Rendered artifact(s): .html / .md / email .html.
```

- **`SKILL.md`** is the heart. It is read and executed by the model. Write it for the **weakest expected
  model**, not the strongest.
- **`README.md`** orients a human in ~30 seconds: purpose, trigger, persistence, and a link into
  `SKILL.md`.
- **`examples/`** proves the contract. Inputs must validate against the schema and contain only the
  canonical fake data from [safety-and-anonymization.md](./safety-and-anonymization.md).

---

## 2. Required `SKILL.md` structure

A `SKILL.md` MUST contain these sections, in this order:

1. **Purpose** — one or two sentences: what governed decision this Skill supports.
2. **Data Sources (read-only)** — which sources are read (e.g. Jira, Bitbucket) and through what
   mechanism (MCP tools in deployment; fake `examples/input.json` in the repo). State explicitly that
   **nothing is written**.
3. **Preconditions** — what must be true before running (e.g. "a sprint is active", "release `R2026.06`
   exists"). Fail fast and stop if a precondition is not met.
4. **Step-by-step deterministic procedure** — numbered, explicit steps following the shared pipeline:
   *Load knowledge → Collect → Normalize → Classify → Assemble intermediate JSON → Validate → Render →
   Apply output policy.* Name every edge case. Leave no decision to model improvisation.
5. **Intermediate JSON model** — describe the shape and **link the schema** in `shared/schemas/`.
   State the rule: *if validation fails, stop — render nothing from invalid state.*
6. **Output rendering** — which [templates](../shared/templates/) are used and which output types are
   produced.
7. **Output policy** — persistence level and destination, linked to
   [output-policy.md](./output-policy.md). Do not re-invent persistence rules; reference the central one.
8. **Safety / guardrails** — read-only confirmation, no write-back unless explicitly opted in, fake-data
   only. Link [safety-and-anonymization.md](./safety-and-anonymization.md).
9. **Examples** — point to `examples/` and explain what each file demonstrates.

---

## 3. Why steps must be explicit and highly structured

The framework is designed to run on **self-hosted LLMs that may be weaker than frontier models**. An
autonomous, "figure it out" prompt fails on a weak model and drifts even on a strong one — which destroys
the determinism and auditability that governance requires.

So every `SKILL.md` is written **explicitly and exhaustively**:

- **Number every step.** A weak model can follow `1, 2, 3` reliably; it cannot reliably infer an unstated
  procedure.
- **Name every edge case.** "If the ticket has no assignee, classify as AMBER per the
  [risk model](../knowledge/risk-classification.md#3-amber-rules)" — do not leave classification to the
  model's judgment.
- **Make rendering a pure function of validated JSON.** No reasoning happens after validation; the model
  just fills a template.
- **Stop on invalid state.** If the intermediate JSON fails schema validation, the Skill halts. No output
  is produced from unvalidated data.

A stronger model simply follows the same steps faster. No Skill may rely on a capability unique to a
frontier model.

---

## 4. Reuse shared assets — never duplicate

Duplication is the enemy of consistency and auditability. **Reference shared assets; do not copy them.**

| Shared asset       | Location                                                        | Rule                                                                 |
|--------------------|----------------------------------------------------------------|---------------------------------------------------------------------|
| Risk model         | [../knowledge/risk-classification.md](../knowledge/risk-classification.md) | Link to it. Never restate RED/AMBER/GREEN rules in a `SKILL.md`. |
| Schemas            | [../shared/schemas/](../shared/schemas/)                       | One schema per Skill's intermediate model. Reuse common shapes via `$ref`. |
| Templates          | [../shared/templates/](../shared/templates/)                  | Reuse HTML/email/markdown templates and shared CSS. No bespoke styling per Skill. |
| Canonical fake data| [safety-and-anonymization.md](./safety-and-anonymization.md)   | Use the same `ENTERPRISE_APP` / `APP-123` / `Alice` values everywhere. |
| Output policy      | [output-policy.md](./output-policy.md)                         | Reference the persistence level; do not invent a new one.           |

If "RED" meant something different in two Skills, the framework would no longer be auditable. The shared
risk model is what guarantees a RED item means the **same** thing everywhere.

---

## 5. Adding a new schema and wiring validation

When a new Skill needs a new intermediate model:

1. **Create the schema** at `shared/schemas/<skill-name>.schema.json` using JSON Schema draft-07. Follow
   the conventions of the existing schemas (e.g.
   [daily-scrum.schema.json](../shared/schemas/daily-scrum.schema.json)):
   - Set `"$schema"`, `"$id"`, `"title"`, and a clear `"description"`.
   - Use `"additionalProperties": false` to reject unexpected fields (fail fast).
   - List `"required"` fields explicitly.
   - Constrain status fields to the lowercase literals
     (`"enum": ["red", "amber", "green"]`) defined in the
     [risk model §7](../knowledge/risk-classification.md#7-machine-readable-values).
   - Use `"examples"` with canonical fake data (`"ENTERPRISE_APP"`, `"APP-123"`, `"Sprint 42"`).
   - Factor common shapes into `"definitions"` and reference them with `"$ref"`.
2. **Add an example** at `skills/<skill-name>/examples/intermediate.json` that conforms to the new schema
   and uses only canonical fake data.
3. **Wire it into the validator.** `scripts/validate-json-examples.js` discovers and validates the
   new schema/example pair automatically — it is metadata-driven, not filename-driven:
   - It scans **every** `*.json` file under `skills/**/examples/`.
   - For each file it selects a schema by:
     1. if the filename contains `email` → `shared/schemas/outlook-email.schema.json`;
     2. otherwise → `shared/schemas/<meta.skill>.schema.json`, using the `meta.skill` value inside the example.
   - As long as your example sets the correct `meta.skill` (matching its schema file name) and your
     schema is named `<skill>.schema.json`, **no code change is needed**. Both `intermediate.json` and
     `<skill>.example.json` naming styles work because selection is driven by `meta.skill`, not the file name.
4. **Run the validator** and confirm it passes:

   ```bash
   node scripts/validate-json-examples.js
   ```

   This is a quality gate in [implementation-plan.md §6](./implementation-plan.md#6-quality-gates):
   *every example input validates against its schema.* A failing example must be fixed before the Skill
   is considered done.

---

## 6. "Done" checklist for a new Skill

A Skill is **not done** until every box is checked:

- [ ] `SKILL.md` contains all nine required sections (§2) in order.
- [ ] Steps are numbered, explicit, and name every edge case (weak-model safe).
- [ ] The Skill **references** the shared [risk model](../knowledge/risk-classification.md) — no
      duplicated RED/AMBER/GREEN rules.
- [ ] An intermediate-JSON schema exists in `shared/schemas/` and is linked from `SKILL.md`.
- [ ] `examples/intermediate.json` **validates** against the schema
      (`node scripts/validate-json-examples.js` passes).
- [ ] Rendering uses [shared templates](../shared/templates/) — no bespoke per-Skill styling.
- [ ] Output types and persistence **match** [output-policy.md](./output-policy.md).
- [ ] The Skill is **read-only**; no write-back unless an explicit opt-in is documented.
- [ ] **Only fake data** — passes the
      [safety reviewer checklist](./safety-and-anonymization.md#5-reviewer-checklist).
- [ ] `README.md` exists and passes the 5-second test (what / why / how to run).
- [ ] **All cross-document links resolve.**

---

## 7. Minimal `SKILL.md` skeleton

Copy this skeleton into `skills/<skill-name>/SKILL.md` and fill every section. Replace all `<...>`
placeholders. Keep the steps explicit.

```markdown
# Skill: <skill-name>

> One-sentence description of the governed decision this Skill supports.

## Purpose
<What this Skill produces and why it matters for governance.>

## Data Sources (read-only)
- Reads: <e.g. Jira, Bitbucket> via <MCP tools in deployment / examples/input.json in this repo>.
- Writes: **None.** This Skill is read-only by default. No source system is mutated.

## Preconditions
- <e.g. An active sprint exists.>
- <e.g. Release `R2026.06` is defined.>
- If a precondition is not met, STOP and report it. Do not produce output.

## Procedure (deterministic, ordered)
1. **Load knowledge.** Read ../../knowledge/risk-classification.md. Do NOT redefine risk rules here.
2. **Collect (read-only).** Query the configured sources for the in-scope sprint/release.
3. **Normalize.** Map each raw record to the canonical item shape (key, summary, status, assignee,
   priority, lastUpdated, flags). Drop vendor-specific fields.
4. **Classify.** Apply the shared risk rules to each item; assign risk: red|amber|green. Handle edge
   cases explicitly:
   - <e.g. No assignee → AMBER (risk model §3).>
   - <e.g. Blocked + release-impacting → RED (risk model §2).>
   Roll up to overall RAG with counts (risk model §5).
5. **Assemble intermediate JSON.** Build the object defined by the schema below.
6. **Validate.** Validate against ../../shared/schemas/<skill-name>.schema.json.
   If validation FAILS, STOP. Render nothing from invalid state.
7. **Render.** Feed the validated JSON into the shared templates (see Output rendering).
8. **Apply output policy.** Persist per docs/output-policy.md (see Output policy).

## Intermediate JSON model
Schema: ../../shared/schemas/<skill-name>.schema.json
<Brief description of the top-level shape. All status literals are lowercase: "red"|"amber"|"green".>

## Output rendering
- Templates used: ../../shared/templates/<...>
- Output types produced: <interactive HTML dashboard | Outlook email | Confluence markdown | summary | operational report>

## Output policy
- Persistence level: <transient | sprint-level | release-level | permanent>
- Destination: <local artifact | email | Confluence>
- See docs/output-policy.md for the governing 3-month value rule.

## Safety / guardrails
- Read-only by default; no write-back unless explicitly opted in.
- Only canonical fake data (see docs/safety-and-anonymization.md).

## Examples
- examples/input.json — realistic fake input.
- examples/intermediate.json — validated intermediate JSON.
- examples/output.<ext> — rendered artifact.
```

---

## 8. Where to go next

- The architecture behind Skills: [architecture.md](./architecture.md)
- Persistence decisions: [output-policy.md](./output-policy.md)
- Fake-data and safety rules: [safety-and-anonymization.md](./safety-and-anonymization.md)
- Shared risk model: [../knowledge/risk-classification.md](../knowledge/risk-classification.md)
- Build order and quality gates: [implementation-plan.md](./implementation-plan.md)
