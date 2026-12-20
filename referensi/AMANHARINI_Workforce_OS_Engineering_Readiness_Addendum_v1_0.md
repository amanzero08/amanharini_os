# AMANHARINI / WORKFORCE OS

# ENGINEERING READINESS ADDENDUM

**AMANHARINI Workforce OS | Version 1.0 | Proposed for Engineering Review**

*Human-led. AI-powered. Constitution-governed.*

**Document purpose:** closed-form engineering decisions and verifiable readiness gates for the first vertical-slice MVP. This addendum supplements, and does not replace, the Blueprint v1.0, PRD v1.0, and Technical Design Specification v1.0.

| Control | Value |
| --- | --- |
| Status | Proposed; not yet approved for production |
| Scope | Content creation, constitutional review, human editorial approval |
| Primary architecture | Workforce Web/API → n8n → Hermes Adapter/Runtime; PostgreSQL source of truth |
| Authority | Human decisions; backend-enforced permissions |
| Change rule | Any conflict with Product Constitution requires human governance review |

---

## 0. Engineering baseline & precedence

The Product Philosophy & Experience Constitution remains the highest normative authority. The Blueprint defines agent roles and governance intent; the PRD defines user outcomes and functional scope; the TDS defines implementation architecture. This addendum resolves selected gaps for MVP engineering. Where two technical requirements conflict, register a decision in an ADR and obtain authorized approval before coding the conflicting behavior.

Normative wording: **MUST** = mandatory for MVP; **SHOULD** = recommended unless a documented exception exists; **MAY** = optional. All numeric thresholds below are starting proposals to be confirmed by engineering, not measured system capabilities.

---

## 1. Intent-to-Execution Contract

### 1.1 Lifecycle

User intent → Context resolution → Proposed execution plan → Deterministic policy validation → Human authorization when required → Job dispatch → Evidence capture → Result/review → Human decision → Learning candidate.

The planner does not grant itself permission. A generated plan is data, never executable authority. The backend MUST validate the requested actions, authorized capabilities and boundaries before creating executable jobs.

### 1.2 Required plan fields

| Field | Rule |
| --- | --- |
| plan_id / schema_version | Unique ID; versioned contract |
| intent + objective | Original request and normalized outcome |
| requested_by / context_refs | Authenticated actor and explicit content/campaign references |
| steps[] | step_id, capability, input_refs, output_schema, dependencies |
| knowledge_snapshot | Pinned approved Constitution and guideline versions |
| risk_tier / required_approvals | Calculated by backend policy, not trusted from agent output |
| budget | tokens/cost ceiling, attempts, deadlines, parallelism |
| plan_status / expiry | PROPOSED, VALIDATED, AUTHORIZED, REJECTED, EXPIRED |
| trace | correlation_id, planner config/version, rationale summary |

### 1.3 Validation & execution rules

- Reject unknown capability IDs, dependency cycles, inaccessible references, missing required approvals, and unbounded steps.
- For MVP, permitted actions are research, draft generation, constitutional review and revision; publication is excluded.
- A revised plan MUST be revalidated; approvals bind to plan revision and to the exact artifact or action scope.
- Context ambiguity MUST result in WAITING_INPUT or a non-executable proposal, not guessed content IDs.
- Frontend displays the plan summary, scope, expected outputs, and any human decision required before execution.

### 1.4 Example contract (illustrative)

```json
{
  "schema_version": "1.0",
  "plan_id": "PLAN-0001",
  "objective": "Create a Little Goodness draft",
  "context_refs": [],
  "steps": [
    { "step_id": "S1", "capability": "RESEARCH", "depends_on": [] },
    { "step_id": "S2", "capability": "WRITE_DRAFT", "depends_on": ["S1"] },
    { "step_id": "S3", "capability": "CONSTITUTIONAL_REVIEW", "depends_on": ["S2"] }
  ],
  "knowledge_snapshot": { "constitution": "1.0" },
  "budget": { "max_attempts_per_step": 2 },
  "plan_status": "PROPOSED"
}
```

### 1.5 Acceptance tests

- Plan with unknown capability is rejected before dispatch.
- Plan requiring prohibited private-journal access is rejected regardless of prompt wording.
- Plan with cyclic dependencies cannot change to AUTHORIZED.
- Changing the plan after authorization invalidates its prior authorization.

---

## 2. Capability Registry & Routing

Capabilities are durable interfaces. Agents are logical roles/configurations implementing them. Keep the eight AH roles from the Blueprint but decouple task contracts from specific worker IDs.

| Capability | MVP implementation | Output |
| --- | --- | --- |
| PLAN_TASK | AH-00 coordinator configuration | Validated proposed plan |
| RESEARCH | AH-02 researcher configuration | Source-linked brief |
| WRITE_DRAFT | AH-05 scriptwriter configuration | Versioned draft |
| CONSTITUTIONAL_REVIEW | AH-01 guardian configuration | Rule-level review |
| REVISE_DRAFT | AH-05 with feedback context | New draft version |

Registry record SHOULD include: capability_id and version, eligible agent configurations, required knowledge collections, allowed tools, input/output JSON schema identifiers, risk tier, timeout, attempt ceiling, and status.

### Routing policy

- Backend selects only enabled configurations with valid permissions and compatible schemas.
- Routing MAY choose among approved configurations by task difficulty and budget; it MUST NOT relax policy to find a cheaper execution path.
- Adapter MUST enforce tool allowlists outside the prompt and log the resolved agent configuration version.
- If no suitable route exists, job fails safely with CAPABILITY_UNAVAILABLE; do not silently switch models or tools.
- A single Hermes runtime MAY host multiple logical roles when configuration and tool access isolation are verified.

### Acceptance tests

- Disabling a configuration removes it from new routes without deleting historical traces.
- Unknown capability returns a typed error.
- Agent output failing the declared schema is not persisted as approved content.

---

## 3. Job State Transition & Recovery Matrix

Business job state is owned by Workforce API/PostgreSQL. n8n execution and attempt states are separate. Each state write MUST use a validated event, authorized actor, and concurrency check.

| From | To | Trigger / guard |
| --- | --- | --- |
| QUEUED | RUNNING | System claims runnable job once |
| QUEUED | CANCELLED | Authorized user request |
| RUNNING | COMPLETED | Valid output persisted; not equivalent to content approval |
| RUNNING | FAILED | Terminal error or exhausted bounded retries |
| RUNNING | WAITING_INPUT | Missing necessary user context |
| RUNNING | WAITING_APPROVAL | Explicit human gate required |
| RUNNING | CANCEL_REQUESTED | Authorized cancellation request |
| CANCEL_REQUESTED | CANCELLED | Worker stopped or result fenced off |
| CANCEL_REQUESTED | COMPLETED | Not permitted; stale results ignored |
| WAITING_INPUT | QUEUED | Authorized response creates new attempt |
| WAITING_APPROVAL | QUEUED | Valid scoped approval permits resumption |
| FAILED | QUEUED | Authorized retry; new attempt ID |

CANCEL_REQUESTED is a proposed additional state beyond the TDS base states. COMPLETED and CANCELLED are terminal for that attempt; any rerun requires a new attempt or new job as defined in API policy.

### Recovery & race-condition rules

- Use optimistic version or database locks for state transitions; record job_events and correlation IDs transactionally.
- Every callback MUST identify job_id, attempt_id, execution ID and idempotency token; stale, duplicate or cancelled callbacks are logged but cannot change business state.
- Timeout is an attempt outcome. A retry is bounded, creates a new attempt, and does not replay external side effects without idempotency verification.
- Approval expiry/invalidation is checked at action time; a changed artifact hash requires fresh review and approval.
- If the effective Constitution changes during execution, preserve the pinned version in the attempt; before final approval compare against current effective governance and require re-review if policy requires it.
- Reconciliation task SHOULD detect stuck RUNNING jobs, orphaned n8n executions and undelivered outbox records.

### Acceptance tests

- Concurrent completion and cancellation cannot both prevail.
- Duplicate callback creates no duplicate content version or approval event.
- A late result after cancellation is retained as diagnostic history only.
- Retry after failure preserves original job history and uses a separate attempt.

---

## 4. AI Quality Evaluation Rubric

Distinguish hard governance gates from editorial quality judgments. AI review supports a human decision; it is not an independent publication authorization.

| Dimension | Evaluation | Proposed interpretation |
| --- | --- | --- |
| Constitutional integrity | Dignity, no forced positivity, no manipulation, privacy, religious respect, truthfulness | Any critical violation blocks progression; others require revision or human judgment |
| Factual integrity | Claims, source links, fact/interpretation distinction | Unsupported material claims require correction |
| Creative quality | Clarity, naturalness, originality, audience relevance, useful reflection | Human scores 1–5 per criterion; no arbitrary automated pass |
| Brand fit | Tone, positioning, product capability honesty | Reviewer confirms consistency with approved guidance |
| Traceability | Source refs, knowledge versions, review and edit history | Missing required evidence blocks approval |

Suggested rubric scores 1 = weak, 3 = usable with revision, 5 = strong. Do not collapse constitutional failures into an average score, and do not treat audience engagement as a proxy for goodness or moral worth.

### Required review record

Store content_version_id and hash, constitution_version, rubric_version, rule findings with severity, source verification status, model/config version, reviewer type, human comments, final decision, and timestamp. Revisions create new records; previous results remain immutable.

### Acceptance tests

- Content with critical constitutional failure cannot reach APPROVED through normal editorial decision alone.
- Changing one character in an approved artifact invalidates the affected version-bound approval.
- AI-generated fictional example is labeled; it cannot be represented as a real testimonial.

---

## 5. Cost & Resource Governance

MVP must measure individual job consumption before optimizing routes. The following are initial configuration proposals, not predictions or provider limits.

| Control | MVP requirement |
| --- | --- |
| Execution ceilings | Per-capability timeout, max attempts and max plan steps configured server-side |
| Budget hold | Check plan/job budget before dispatch; reject or request authorized adjustment when exceeded |
| Usage accounting | Record token input/output when provided, model identifier, billed estimate and currency/rate version |
| Parallelism | Bound active jobs by capability and workspace |
| Retry discipline | Retry only eligible transient errors; never unbounded AI repair loops |
| Cost reports | Job, content-version and pilot-level aggregate usage |
| Missing telemetry | Mark cost as UNKNOWN; never silently record zero |

Recommended boot defaults for pilot calibration: 2 automated attempts per step, 1 bounded schema-repair attempt, 1 active job per content version, and no automatic purchasing or budget increase. Actual timeouts, token ceilings and currency limits are OPEN decisions to benchmark against the selected Hermes model/provider.

### Acceptance tests

- A job exceeding configured hard limits cannot start another attempt.
- Unknown token pricing is visibly marked as unpriced/unknown.
- Two competing requests cannot both consume the same reserved budget without concurrency control.

---

## 6. MVP Scope Baseline

One complete vertical slice is the unit of delivery: human brief → plan → research → draft → constitutional review → user revision → human editorial approval → archived trace. Publishing remains manual and outside execution scope.

| Include in MVP | Defer |
| --- | --- |
| Login, minimal owner/reviewer authorization | Full multi-team RBAC administration UI |
| Ask Your Workforce: one task flow | General autonomous multi-campaign planning |
| Minimal job/activity status view | Advanced dashboards and analytics |
| Content list, editor, version history | Asset production and media automation |
| Version-bound constitutional and human review | Automated social publishing |
| Approved Constitution + editorial knowledge retrieval | Vector retrieval until relevance is demonstrated |
| Outbox, idempotency, audit and error handling | Complex multi-agent dynamic orchestration |
| Basic cost/usage observability | Optimization based on campaign conversions |

### MVP acceptance / release gates

| Gate | Evidence needed |
| --- | --- |
| 10 pilot content items | Each passes end-to-end flow and remains traceable |
| 100% pilot job traceability | Job-to-attempt-to-workflow-to-artifact links demonstrable |
| 100% revised version history | Previous versions recoverable and immutable |
| 100% constitutional reviews | Review bound to version and rule findings |
| 100% human approvals enforced | Unauthorized approvals prevented via API test |
| 0 unauthorized publishing | No execution path or credentials for auto-publishing |
| 0 product journal access | Service/network permission test |
| Recovery & idempotency | Injected duplicate, failure, timeout and stale-callback tests pass |
| Quality & cost report | Human rubric and observed job usage included |

---

## 7. Cross-document change control

| Source | Addendum alignment |
| --- | --- |
| Blueprint v1.0 | Retains 1 coordinator + specialist logical roles, Constitution-first and human authority |
| PRD v1.0 | Tightens P0 experience to a single end-to-end content journey |
| TDS v1.0 | Extends job contract with plan contract, routing indirection and cancellation state |
| Constitution v1.0 | Supersedes any conflicting operational proposal; changes need governance approval |

Proposed specific TDS follow-ups: add plan schema to API contracts; capability registry fields to database; CANCEL_REQUESTED and callback fencing to job transitions; cost ledger fields and pricing snapshots; explicit governance/quality review records; tests per gate. These are modifications to review, not claims of features already implemented.

---

## 8. Open decisions and approval checklist

| Decision | Owner / next evidence |
| --- | --- |
| Hermes version and adapter behavior | Engineering: verify in integration prototype |
| Model provider, token telemetry and cost limits | Owner + engineering: measured pilot costs |
| OIDC hosting, secrets and backups | Operations/security: deployment review |
| Timeouts, max parallel jobs and retry classes | Engineering: failure-injection benchmark |
| Rubric scoring and critical issue mapping | Editorial owner + Constitution reviewer |
| Constitution version change re-review policy | Governance owner |
| MVP screen inventory and non-scope | Product owner sign-off |

Engineering go/no-go recommendation: PROCEED with a controlled prototype after plan-contract, state-machine and authorization tests are specified. Do not declare production readiness until release-gate evidence, open security decisions and measured runtime/cost behavior are reviewed and explicitly approved.

---

## Document control

**Document:** AMANHARINI Workforce OS Engineering Readiness Addendum | **Version:** 1.0 | **Status:** Proposed | **Applies to:** MVP vertical slice | **Approval authority:** authorized human owner | **Change process:** versioned review and ADR.

---

*AMANHARINI • Rooted in love. Built on trust. Growing through reflection. • A little good, every day.*

*Engineering Readiness Addendum v1.0 | Proposed | Internal*
