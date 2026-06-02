# Output & Persistence Policy

> **Tagline:** *From delivery data to governed decisions.*
>
> This document defines **what each Skill produces**, **how long it is kept**, and **where it goes**.
> It is the single source of truth for persistence decisions referenced from
> [architecture.md](./architecture.md), [implementation-plan.md](./implementation-plan.md), and every
> `skills/*/SKILL.md`.

---

## 1. The governing rule of thumb

> **Only persist information that may still be valuable after 3 months.**

This single test decides whether an output is **transient** (rendered, reviewed, discarded) or
**persistent** (written somewhere durable and auditable). Apply it honestly:

- If, three months from now, an auditor, a release manager, or a future maintainer would need this
  artifact to **reconstruct or justify a decision** — persist it.
- If it only mattered **on the day** it was produced (a stand-up snapshot, a working list of who is
  doing what today) — keep it transient.

When in doubt, prefer **transient**. The framework is read-only by default and conservative about what
it commits to durable storage. It is always safe to re-run a Skill and regenerate a transient artifact;
it is not safe to clutter audit-grade locations (Confluence, mailboxes) with low-value noise.

---

## 2. Persistence levels

| Level             | Lifespan                         | Passes the 3-month test? | Examples                                  |
|-------------------|----------------------------------|--------------------------|-------------------------------------------|
| **Transient**     | Hours to a single working day    | No                       | Daily Scrum dashboard, chat summary       |
| **Sprint-level**  | The current sprint (~2 weeks)    | Usually no               | Sprint Planning dashboard / proposal      |
| **Release-level** | The release cycle (weeks–months) | Yes, during the cycle    | Content Freeze table, Release Readiness    |
| **Permanent**     | Indefinite / audit-grade         | Yes, always              | CAB decisions, Incident Reviews            |

Higher persistence demands more rigor: permanent artifacts must be reproducible from validated
intermediate JSON and must contain only the canonical fake data described in
[safety-and-anonymization.md](./safety-and-anonymization.md).

---

## 3. Skill / activity → persistence → outputs → destination

| Skill / Activity          | Persistence level | Output types                                         | Where it goes                                            |
|---------------------------|-------------------|------------------------------------------------------|----------------------------------------------------------|
| **Daily Scrum**           | Transient         | Interactive HTML dashboard + chat summary            | Local artifact only. **No Confluence write.** Discard after the day. |
| **Sprint Planning**       | Sprint-level      | Interactive HTML dashboard + *optional* executive summary | Local artifact; summary shared in chat/email if useful. No durable write by default. |
| **Content Freeze**        | Release-level     | Freeze table + HTML dashboard + Outlook-compatible email | Local artifacts; email sent to stakeholders for the freeze decision. |
| **Release Readiness**     | Release-level     | HTML dashboard + Outlook email + Confluence-ready markdown | Local artifacts; email to stakeholders; markdown published to the release space. |
| **Release Note Generator**| Release-level     | Confluence-ready markdown + Outlook email            | Markdown published as the release note; email announcing the release. |
| **CAB** *(future SOP)*    | **Permanent**     | Audit-ready decision record (markdown) + email       | Published to a durable, audit-grade governance space; retained indefinitely. |
| **Incident Review** *(future SOP)* | **Permanent** | Audit-ready post-incident record (markdown)        | Published to a durable, audit-grade governance space; retained indefinitely. |

> **Why Daily Scrum never writes to Confluence:** a stand-up snapshot fails the 3-month test by design.
> Persisting one every day would bury genuinely durable governance records under daily noise and create
> needless audit surface. The dashboard is regenerated on demand from live data instead.

---

## 4. Output types explained

Every Skill renders from **validated intermediate JSON** into one or more of the following. Rendering is
a pure function of the JSON (see [architecture.md §4](./architecture.md#4-the-intermediate-json-pattern)),
so the same JSON always produces the same output.

### 4.1 Interactive HTML dashboard
A self-contained HTML page (inline/shared CSS, no external dependencies) showing RAG status, counts, and
item tables. Built for **at-a-glance** consumption in a meeting or chat. Typically **transient or
sprint-level** — opened, reviewed, and closed. It is a *view*, not a *record*.

### 4.2 Outlook-compatible email
An email body using inline CSS (so it renders correctly in Outlook and other clients that strip
stylesheets). Used to **notify stakeholders** of a freeze, a readiness verdict, or a release. The email
is a *communication*; the durable record (if any) is the accompanying markdown.

### 4.3 Confluence-ready markdown
Markdown formatted for publication to a wiki space. This is the framework's **durable, human-readable
record**. Reserved for **release-level and permanent** activities (Release Readiness, Release Notes, and
future CAB / Incident Review SOPs) because these are the artifacts that pass the 3-month test.

### 4.4 Executive summary
A short, plain-language roll-up (a few sentences plus headline RAG counts) for leadership or a chat
channel. Optional and usually **transient**. It paraphrases the dashboard; it is never the system of
record.

### 4.5 Operational report
A detailed, table-driven artifact aimed at the people doing the work (e.g. a Content Freeze table with a
per-item Required Action column derived from the
[risk model](../knowledge/risk-classification.md#6-required-action-mapping)). Persistence follows the
activity: release-level for freeze/readiness, permanent for CAB / incident reviews.

---

## 5. Transient vs persistent artifacts

| Question                                   | Transient artifact                  | Persistent artifact                          |
|--------------------------------------------|-------------------------------------|----------------------------------------------|
| Lifespan                                   | Hours to one day / one sprint       | The release cycle, or indefinitely (audit)   |
| Where it lives                             | Local file, chat message            | Confluence space, mailbox, governance store  |
| Regenerable from re-running the Skill?     | Yes — just re-run                    | Yes, but the published copy is the record    |
| Needs the full anonymization review?       | Yes (still must be fake-data clean)  | Yes — and more strictly, since it is durable  |
| Passes the 3-month value test?             | No                                  | Yes                                          |

**Guidance:**
- Treat transient artifacts as **disposable views**. Do not archive Daily Scrum dashboards; re-run the
  Skill if you need today's picture.
- Treat persistent artifacts as **records**. They must be reproducible from the validated intermediate
  JSON, and any change should be a re-render from updated JSON — never a manual edit of the published
  output.
- **Never delete** a permanent record (CAB, Incident Review). If something is superseded, publish a new
  version and link back to the prior one.

---

## 6. Audit considerations

- **Traceability.** Every persistent output must be reconstructable from its validated intermediate
  JSON. Keep the JSON (or the inputs that produce it) wherever the durable output lives so a reviewer can
  answer *"why did it say this?"*.
- **Determinism.** Because rendering is pure, an auditor can re-run a Skill on the same inputs and obtain
  an identical artifact. Non-deterministic, hand-edited records break the audit chain — avoid them.
- **Read-only by default.** No Skill writes back to source systems (Jira/Confluence/Bitbucket) unless a
  guarded write-back mode is **explicitly opted in**; see
  [safety-and-anonymization.md §3](./safety-and-anonymization.md#3-read-only-by-default--write-back-opt-in).
- **No real data, ever.** Persistent or transient, every artifact must contain only canonical fake data.
  Run the reviewer checklist in
  [safety-and-anonymization.md §5](./safety-and-anonymization.md#5-reviewer-checklist) before publishing.
- **Right-sizing the audit surface.** The 3-month rule deliberately keeps low-value, high-volume outputs
  (daily snapshots) out of durable stores so the audit trail stays signal-rich.

---

## 7. Where to go next

- How a Skill renders and applies this policy: [architecture.md §5](./architecture.md#5-how-a-skill-executes-step-by-step)
- Build contracts and Skill list: [implementation-plan.md](./implementation-plan.md)
- Authoring a Skill that respects this policy: [skill-authoring-guide.md](./skill-authoring-guide.md)
- Fake-data and safety rules: [safety-and-anonymization.md](./safety-and-anonymization.md)
- Shared risk model: [../knowledge/risk-classification.md](../knowledge/risk-classification.md)
