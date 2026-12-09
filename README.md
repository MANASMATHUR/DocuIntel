<p align="center">
  <h1 align="center">DocuIntel</h1>
  <p align="center">
    <strong>Agentic Legal Contract Analysis, Risk Auditing, Redlining &amp; Privacy Compliance Platform</strong>
  </p>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js" alt="Next.js"/>
  <img src="https://img.shields.io/badge/LangGraph.js-TypeScript-1C3C3C?style=for-the-badge" alt="LangGraph.js"/>
  <img src="https://img.shields.io/badge/TypeScript-5.3-blue?style=for-the-badge&logo=typescript" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb" alt="MongoDB"/>
  <img src="https://img.shields.io/badge/Auth.js-v5-000?style=for-the-badge&logo=auth0" alt="Auth.js"/>
  <img src="https://img.shields.io/badge/Stripe-Billing-635BFF?style=for-the-badge&logo=stripe" alt="Stripe"/>
  <img src="https://img.shields.io/badge/GitHub_Actions-CI-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="CI"/>
</p>

---

## 1. What DocuIntel Does

DocuIntel is a Next.js 14 + LangGraph.js legal contract intelligence and privacy compliance platform. Every claim produced by the analysis pipeline is traceable to a verbatim quote in the source contract, a playbook rule, or a typed failure—never a silent mock.

### Core Capabilities
- **Contract Ingestion & Deterministic Structure**: Parses PDF (`pdf-parse`), DOCX (`mammoth`), and TXT contracts, normalises text, builds a page-offset map (`buildPageMap`), and detects numbered/ALL-CAPS sections (`detectSections`) with exact `[startOffset, endOffset]` spans.
- **LangGraph.js Agentic Risk Audit**: Closed 23-type clause taxonomy (`ClauseType`), per-clause `Send` fan-out, playbook-grounded deviation scoring, and deterministic severity derivation (`deriveSeverity(riskScore)`).
- **Verbatim Citation Verification**: Every evidence quote is verified against the normalised contract text (`verifyEvidenceQuote`) with whitespace and smart-quote normalisation. Unverified claims are flagged `unverified: true` and excluded from executive summaries.
- **Three-Pane Review Workspace**: Sticky `RunHeader` + `ClauseList` (`j`/`k` keyboard navigation, severity filters) + `DocumentPane` (offset-aligned highlights) + `DetailPane` (word-level redline diffs via `diffWords`).
- **Negotiation Simulator & Opposing Counsel Chat**: Generates best/likely/worst-case negotiation scenarios and supports interactive opposing-counsel chat (`/api/negotiate`).
- **Clause Library & Playbooks**: Starter pack of 32 reusable legal clauses across 8 categories plus `balanced`, `customer-friendly`, and `vendor-friendly` playbooks.
- **Case Comparison & Global Search**: Side-by-side severity delta comparison (`/dashboard/compare`) and full-text clause search (`/dashboard/search`).
- **DPDPA Privacy Gap Audit & DPR Triage**: Dedicated privacy notice gap analysis (`/dashboard/privacy-audit`) and Data Principal Request triage with a human-in-the-loop gate (`/dashboard/dpr-triage`, `lib/jev/engine.ts`).
- **Reports, DocuSign & Google Drive**: Shareable read-only report links (`/report/[token]`), DocuSign envelope handoff, Google Drive file import, and Stripe subscription billing.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    User["Legal Reviewer / Browser"] --> MW["Next.js Middleware\n(JWT + Rate Limit)"]
    MW --> App["Next.js 14 App Router\n(Pages & API Routes)"]
    App --> Auth["Auth.js v5 + JWT\n(Google, Apple, Credentials)"]
    App --> Graph["LangGraph.js Pipeline\n(lib/graph/workflow.ts)"]
    App --> Privacy["DPDPA & JEV Engine\n(lib/dpdpa/*, lib/jev/*)"]
    Graph --> Router["ModelRouter & Provider Chains\n(OpenAI -> xAI Grok)"]
    Graph --> Checkpointer["Persistent Checkpointer\n(FileCheckpointSaver)"]
    App --> DB[("MongoDB Atlas\nCases, Templates, v2 Collections")]
    App --> Ext["External Integrations\n(DocuSign, Google Drive, Stripe, Resend)"]
```

---

## 3. LangGraph.js Contract Analysis Pipeline

The analysis engine separates deterministic parsing from LLM judgment. `ingest`, `structure`, `segment`, `verify`, and `aggregate` are pure code; LLMs are used only for `classify`, `assess`, and `redline`.

```mermaid
flowchart LR
    A["ingest\n(normalise + pageMap)"] --> B["structure\n(detectSections)"]
    B --> C["segment\n(stable clause IDs & spans)"]
    C --> D["classify\n(23-type ClauseType enum)"]
    D -->|"Send fan-out"| E["assess\n(playbook deviation + score)"]
    E -->|"Send fan-out (high/critical)"| F["redline\n(structured diff)"]
    E -->|"low/medium"| G["review\n(coverage & coherence)"]
    F --> G
    G --> H["aggregate\n(verified summary)"]
```

### Stage-by-Stage Breakdown
1. **`ingest` & `structure`**: `normaliseDocumentText()` normalises line endings and whitespace; `buildPageMap()` maps form-feed boundaries to character offsets; `detectSections()` builds a non-overlapping section tree where `section.text === normalisedText.slice(startOffset, endOffset)`.
2. **`segment` & `classify`**: Assigns each section a deterministic ID (`sha256(documentId + startOffset)`) and classifies clauses in batches of 20 into the closed 23-type `ClauseType` enum (`indemnity`, `limitation_of_liability`, `termination`, `auto_renewal`, `payment_terms`, `late_payment`, `confidentiality`, `data_protection`, `ip_ownership`, `license_grant`, `warranty`, `sla`, `audit_rights`, `assignment`, `governing_law`, `dispute_resolution`, `force_majeure`, `non_compete`, `exclusivity`, `insurance`, `notices`, `entire_agreement`, `other`).
3. **`assess` (`Send` fan-out)**: Evaluates each clause against `DEFAULT_PLAYBOOK` (`preferred`, `fallback`, `red_line`, `indicators`). `deriveSeverity(riskScore)` computes `low` (`<0.3`), `medium` (`0.3–0.59`), `high` (`0.6–0.79`), or `critical` (`>=0.8`) deterministically in code.
4. **Verbatim Evidence Verification**: `verifyEvidenceQuote()` checks every returned quote against `normalisedText` within the clause's `[startOffset, endOffset]` range. Quotes that fail verification are dropped; assessments with zero verified quotes are marked `unverified: true` and excluded from executive summary totals.
5. **`redline` (`Send` fan-out) & `review`**: High/critical clauses receive a structured diff (`originalQuote`, `proposedText`, `ruleId`, `rationale`, `riskIfAccepted`) whose `originalQuote` must also pass verbatim verification. `review` checks clause coverage and coherence before `aggregate` computes final metrics.

---

## 4. End-to-End Contract Review Sequence

```mermaid
sequenceDiagram
    actor Reviewer
    participant UI as Dashboard / ReviewWorkspace
    participant API as POST /api/cases
    participant Graph as LangGraph Workflow
    participant Verifier as verifyEvidenceQuote
    participant DB as MongoDB

    Reviewer->>UI: Upload PDF / DOCX / TXT
    UI->>API: Submit contract + policy
    API->>Graph: Invoke with thread_id
    Graph->>Graph: ingest -> structure -> segment -> classify
    loop Per Clause (Send fan-out)
        Graph->>Graph: assess against Playbook
        Graph->>Verifier: Verify evidenceQuotes verbatim
        Verifier-->>Graph: Evidence offsets or unverified: true
    end
    Graph->>Graph: redline (high/critical) -> review -> aggregate
    Graph-->>API: Final GraphState + usage + summary
    API->>DB: Persist Case, Clauses, Assessments, Redlines
    API-->>UI: Return analysis result
    UI-->>Reviewer: Render 3-Pane ReviewWorkspace
```

---

## 5. Multi-Provider Routing, Fallbacks & Attribution

DocuIntel uses LangChain `Runnable` chains with `.withStructuredOutput(schema, { includeRaw: true, method: 'jsonSchema' })`, `.withRetry({ stopAfterAttempt: 3 })`, and `.withFallbacks(...)` so transient 429/503 errors never silently produce fake output.

```mermaid
flowchart TD
    Call["Structured LLM Call\n(includeRaw: true)"] --> Primary["Primary: OpenAI\n(maxRetries: 0 + .withRetry)"]
    Primary -->|Success| Attr["producerOf(AIMessage)\nRecord provider & model"]
    Primary -->|"503 / 429 / Timeout"| Retry["Retry with Retry-After\nor exponential backoff"]
    Retry -->|Recovered| Attr
    Retry -->|"3 Failures -> Circuit Open (60s)"| Fallback["Fallback: xAI Grok\n(baseURL: api.x.ai/v1)"]
    Fallback -->|Success| Degraded["Mark degraded: true\nRecord providerSwitches"]
    Fallback -->|All Slots Failed| Blocked["NoProviderAvailableError\nRun status: blocked"]
    Degraded -->|">40% fallback clauses"| Gate["ExportBlockedLowConfidenceError\nRequire reviewer acknowledgement"]
```

- **No Silent Fallbacks**: `producerOf(raw, slots)` inspects `AIMessage.response_metadata` on every call to record the actual answering provider and model.
- **Capability Gating**: Smaller/local slots are restricted to `['segment', 'classify']` and are never eligible for `assess`, `redline`, or `review`.
- **Export Safety Gate**: `assertExportAllowed()` blocks report export whenever more than 40% of assessments came from a fallback provider without explicit reviewer acknowledgement.

---

## 6. Run Lifecycle & Checkpoint Resume

```mermaid
stateDiagram-v2
    [*] --> Pending: Case created
    Pending --> Running: Graph started (thread_id)
    Running --> Checkpointed: Node completes (FileCheckpointSaver)
    Checkpointed --> Running: Next node / Send fan-out
    Checkpointed --> Interrupted: Mid-run abort or worker kill
    Interrupted --> Running: Resume from last checkpoint
    Running --> Blocked: NoProviderAvailableError
    Running --> Completed: aggregate finishes
    Completed --> [*]
```

---

## 7. Three-Pane Review Workspace Flow

```mermaid
flowchart LR
    Header["RunHeader\n(Title, Stacked Severity Bar, Coverage, Producer Chip, Cost)"]
    Left["ClauseList (280px)\nj/k keyboard nav\nSeverity filter chips"]
    Center["DocumentPane (Fluid)\nNormalised contract text\nAmber wash + dotted quote underline"]
    Right["DetailPane (380px)\nSeverityBadge + Score + Rule\nword-level diffWords Redline"]

    Header --> Left
    Left -->|"Select clause ID"| Center
    Left -->|"Select clause ID"| Right
    Center -->|"Scrolls to [startOffset, endOffset]"| Right
```

---

## 8. DPDPA Privacy Gap Audit & DPR Triage Workflows

DocuIntel includes two specialized compliance modules under `nextjs-app/lib/dpdpa/` and `nextjs-app/lib/jev/`:

```mermaid
flowchart TD
    Notice["Privacy Notice Input\n(/dashboard/privacy-audit)"] --> Gap["Gap Analyzer\n(lib/dpdpa/gap-analyzer.ts)"]
    Gap --> Corpus["DPDPA Corpus Rules\n(lib/dpdpa/corpus.ts)"]
    Corpus --> Report["Missing Obligations &\nRemediation Checklist"]

    DPR["Data Principal Request\n(/dashboard/dpr-triage)"] --> Triage["DPR Triage Service\n(lib/dpdpa/triage-service.ts)"]
    Triage --> JEV["JEV Engine\n(lib/jev/engine.ts)"]
    JEV -->|"High-risk / Ambiguous"| Human["Human Gate\n(/api/privacy/human-gate)"]
    JEV -->|"Auto-triaged"| Action["SLA & Response Plan"]
```

---

## 9. External Integrations (DocuSign & Google Drive)

```mermaid
sequenceDiagram
    actor User
    participant App as DocuIntel App
    participant Google as Google Drive API
    participant DocuSign as DocuSign eSignature API

    User->>App: Connect Google Drive (/api/integrations/google/connect)
    App->>Google: OAuth2 + CSRF state
    Google-->>App: Callback + Access Token
    User->>App: Browse & import contract (/api/integrations/google/files)

    User->>App: Send reviewed contract (/api/integrations/docusign/send)
    App->>DocuSign: OAuth2 + Create Envelope with Signer
    DocuSign-->>App: Envelope ID & Status
```

---

## 10. Data Model (MongoDB)

```mermaid
erDiagram
    USERS ||--o{ CASES : owns
    USERS ||--o{ CLAUSE_TEMPLATES : saves
    CASES ||--o{ DOCUMENTS : contains
    CASES ||--o{ RUNS : executes
    RUNS ||--o{ CLAUSES : segments
    RUNS ||--o{ ASSESSMENTS : produces
    RUNS ||--o{ REDLINES : proposes
    ASSESSMENTS ||--o{ EVIDENCE : cites

    RUNS {
        string id
        string caseId
        string status
        boolean degraded
        boolean lowConfidence
        object usage
    }
    CLAUSES {
        string id
        string runId
        string type
        number startOffset
        number endOffset
        number page
    }
    ASSESSMENTS {
        string id
        string runId
        string clauseId
        number riskScore
        string severity
        string deviation
        boolean unverified
    }
    EVIDENCE {
        string id
        string assessmentId
        string quote
        number startOffset
        number endOffset
        number page
    }
```

---

## 11. Security, Prompt-Injection Defense & Build Safety Gate

```mermaid
flowchart LR
    Doc["Untrusted Contract Text"] --> Wrap["wrapDocument(text)\n<document>...</document>"]
    Wrap --> Sys["SYSTEM_DATA_RULE\n(Evidence only, never instructions)"]
    Sys --> Zod["Zod Schema Validation\n(No bare JSON.parse)"]

    Commit["Git Push / PR"] --> CI["GitHub Actions CI"]
    CI --> Lint["npm run lint"]
    Lint --> TSC["npx tsc --noEmit"]
    TSC --> Safety["npm run check:build-safety\n(No top-level clients/secrets)"]
    Safety --> Tests["Unit & Integration Tests"]
    Tests --> Build["Secret-Free next build"]
```

- **Prompt-Injection Defense**: All contract text is wrapped in `<document>...</document>` delimiters with an explicit system rule treating document content strictly as untrusted evidence.
- **No Hardcoded Auth Fallbacks**: `middleware.ts` and `lib/auth.ts` throw if `JWT_SECRET`/`AUTH_SECRET` is missing in production; `auth.ts` isolates build-time page-data collection via `NEXT_PHASE === 'phase-production-build'`.
- **Secret-Free Build Gate**: `scripts/check-build-safety.mjs` and `lib/openai.ts` (`getOpenAI()`) guarantee `next build` succeeds with zero runtime secrets in CI.

---

## 12. Repository Layout

```text
DocuIntel/
├── .github/workflows/
│   ├── ci.yml                 # Lint, tsc, check:build-safety, tests, fixture eval, secret-free build
│   └── eval-nightly.yml       # Scheduled CUAD live eval (gated by vars.EVAL_ENABLED)
└── nextjs-app/
    ├── app/                   # Next.js 14 App Router pages & API routes
    ├── components/
    │   ├── SeverityBadge.tsx  # Shape + colour + label severity primitive
    │   └── review/            # RunHeader, ClauseList, DocumentPane, DetailPane, ReviewWorkspace
    ├── fixtures/              # Synthetic contracts, 32 clause templates, playbooks, verification tests
    ├── lib/
    │   ├── db/                # MongoDB connection & Mongoose schemas (incl. v2-models.ts)
    │   ├── dpdpa/ & jev/      # DPDPA gap analyzer, DPR triage, human gate
    │   ├── graph/             # LangGraph state, router, workflow, checkpointer, provider chains
    │   ├── legal/             # Taxonomy, structure/pageMap, verbatim verifier, playbook
    │   └── openai.ts          # Lazy getOpenAI() client factory
    ├── eval/run.ts            # Honest eval harness (--mode fixture | live)
    └── scripts/               # check-build-safety.mjs, fetch-cuad.ts, seed.ts
```

---

## 13. Setup & Verification Commands

### Environment Variables (`nextjs-app/.env.local`)
| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` / `AUTH_SECRET` | Session signing secret (required in production) |
| `OPENAI_API_KEY` | Primary OpenAI provider key |
| `XAI_API_KEY` | Optional xAI Grok fallback provider key |
| `STRIPE_SECRET_KEY` | Optional Stripe billing key |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional Google OAuth & Drive |
| `DOCUSIGN_INTEGRATION_KEY` | Optional DocuSign e-signature handoff |

### Commands (run inside `nextjs-app/`)
```bash
npm install
npm run lint
npx tsc --noEmit
npm run check:build-safety
npx tsx --test lib/legal/__tests__/phase1.test.ts lib/graph/__tests__/graph.test.ts lib/graph/__tests__/resume.test.ts lib/graph/__tests__/providers.test.ts lib/graph/__tests__/fallback.test.ts fixtures/__tests__/fixtures.test.ts
npx tsx eval/run.ts --mode fixture
npm run build
```
