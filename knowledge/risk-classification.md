# Risk Classification (Shared Rules)

> **Single source of truth** for RED / AMBER / GREEN status across **all** Skills.
> Skills MUST reference this file. They MUST NOT invent their own risk rules.

This shared model guarantees that a "RED" item in the Daily Scrum dashboard means
exactly the same thing as a "RED" item in a Release Readiness assessment. That
consistency is what makes the framework auditable.

---

## 1. Status meaning

| Status  | Meaning                                                              | Decision implication                          |
|---------|---------------------------------------------------------------------|-----------------------------------------------|
| 🔴 RED   | Release-blocking or governance-violating condition.                 | Must be resolved or formally accepted as risk.|
| 🟠 AMBER | At-risk condition that needs attention before it becomes blocking.   | Needs an owner and an ETA.                     |
| 🟢 GREEN | Healthy / complete condition.                                       | No action required.                            |

The framework always reports the **highest** (most severe) applicable status for an
item: if any RED rule matches, the item is RED regardless of other matches.

---

## 2. RED rules

An item is **RED** if **any** of the following is true:

- A release-critical ticket is **blocked**.
- A **blocker** is unresolved.
- A pull request is **not merged** close to the release.
- **SIT** (System Integration Testing) has **failed**.
- **UAT** (User Acceptance Testing) has **failed**.
- A **rollback plan is missing**.
- The **deployment window is not confirmed**.
- A **critical dependency is unresolved**.

## 3. AMBER rules

An item is **AMBER** if it is not RED and **any** of the following is true:

- A ticket is **in progress** near freeze.
- The ticket is **missing an ETA**.
- There has been **no update for more than 2 working days**.
- The ticket is **missing an assignee**.
- A pull request is **open but actively progressing**.
- **SIT is pending**.
- **UAT is pending**.
- **Documentation is incomplete**.

## 4. GREEN rules

An item is **GREEN** if it is not RED or AMBER and **all** relevant conditions hold:

- The ticket is **done**.
- The pull request is **merged**.
- **Tests passed**.
- **Sign-off completed**.
- **No open dependency**.

---

## 5. Aggregation (roll-up)

When rolling individual items up to a sprint, release, or overall RAG status:

| Roll-up level | Rule                                                                  |
|---------------|-----------------------------------------------------------------------|
| Overall RED   | At least one RED item exists.                                          |
| Overall AMBER | No RED items, but at least one AMBER item exists.                      |
| Overall GREEN | All items are GREEN.                                                   |

Counts (e.g. `red: 2, amber: 5, green: 18`) are always reported alongside the
roll-up so the summary stays explainable.

---

## 6. Required action mapping

Each Skill that produces a table (e.g. Content Freeze) maps status to a default
**Required Action**. These are defaults — a human reviewer may override them.

| Status  | Default required action                                              |
|---------|---------------------------------------------------------------------|
| 🔴 RED   | Escalate to Release Manager; resolve or formally accept the risk.   |
| 🟠 AMBER | Assign an owner and confirm an ETA before freeze.                   |
| 🟢 GREEN | No action; keep monitoring until release.                           |

---

## 7. Machine-readable values

In intermediate JSON, status is always one of the lowercase string literals:

```json
"status": "red"   // or "amber" or "green"
```

This keeps schema validation and template rendering deterministic.
