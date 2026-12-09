# Technical Specification: DPDPA 2023 Compliance & Agentic Governance Architecture

**System Name:** DocuIntel Legal AI — Privacy & Data Principal Rights Suite  
**Regulatory Grounding:** Digital Personal Data Protection Act, 2023 (India) [Act No. 22 of 2023] & Draft Rules  
**Decision Engine:** Jev Bounded Decision Protocol (System One) + Deterministic State Machine + Grounded Synthesis (System Two)  
**Standard Disclaimer:** *Preliminary compliance assistance system grounded in statutory provisions. Designed to assist data protection officers and legal counsels; does not constitute binding legal representation.*

---

## 1. Executive Summary & Philosophy

Traditional Large Language Models (LLMs) used in legal tech suffer from two major flaws:
1. **Uncalibrated Hallucinations:** Generative models make non-deterministic guesses, invent fictitious legal precedents, and drift on categorization.
2. **Ungoverned Agentic Tool Use:** Autonomous agents given free rein to invoke destructive actions (e.g., executing user data erasure across microservices) risk catastrophic regulatory liability without human approval gates.

This suite implements an **Agentic Boundary Architecture**:
- **System 1 (Jev Decision Engine):** Uses bounded, typed, calibrated classification and scoring. It maps requests strictly into predefined enum states, calculates mathematical ambiguity scores, and determines escalation thresholds.
- **Workflow State Machine:** A deterministic code layer enforcing human-in-the-loop (HITL) approval gates, access control checks, and statutory SLA timelines (30-day DPDPA response window, Section 9 child data protections).
- **System 2 (Grounded Legal Synthesizer):** A synthesis engine that only generates prose when tethered to verbatim chunks extracted from the company's uploaded privacy notice and authenticated provisions of the DPDPA 2023.

---

## 2. Feature Specifications

### Feature 1: Privacy-Document Gap Analysis (DPDPA 2023)

#### User Story
*As a Data Protection Officer (DPO) or Compliance Engineer at a SaaS company, I want to upload our public Privacy Notice alongside a description of our technical data processing pipeline, so that the system automatically identifies gaps, missing disclosures, and non-compliant processing practices under the DPDPA 2023 with verified statutory citations.*

#### Core Statutory Provisions Evaluated:
1. **Section 5(1) & 5(2) (Notice Requirements):** Notice must be accessible, standalone, itemize personal data collected, define specified purpose, explain withdrawal mechanisms, describe grievance redressal, and provide complaint mechanism to the Data Protection Board of India (DPBI).
2. **Section 6 (Consent Architecture):** Consent must be free, specific, informed, unconditional, and unambiguous with clear affirmative action. Unbundled consent notices are mandatory.
3. **Section 8 (Data Fiduciary Obligations):** Ensure data accuracy (Sec 8(3)), implement technical safeguards against breaches (Sec 8(5)), report personal data breaches (Sec 8(6)), and automatically erase personal data when the specified purpose is fulfilled or consent is withdrawn (Sec 8(7) - Purpose Limitation & Storage Limitation).
4. **Section 9 (Processing of Personal Data of Children):** Verifiable parental consent required before processing data of a child (<18 years); strict statutory ban on tracking, behavioral monitoring, or targeted advertising directed at children.
5. **Section 16 (Cross-Border Data Transfers):** Compliance with central government blacklists/whitelists for international transfers.

#### Input Schema
```typescript
interface PrivacyGapAnalysisRequest {
  privacyNoticeText: string;
  saasPipelineProfile: {
    productName: string;
    dataCategoriesCollected: string[]; // e.g. ["User Email", "IP Telemetry", "Voice Recordings", "Children Student IDs"]
    thirdPartySubprocessors: string[]; // e.g. ["Stripe", "Mixpanel Analytics", "AWS US-East"]
    dataRetentionPolicy: string;       // e.g. "Indefinite retention until account closure"
    targetAudienceUnder18: boolean;
    cookieTrackingPractices: string;
    grievanceOfficerPublished: boolean;
  };
}
```

#### Output Schema
```typescript
interface PrivacyGapFinding {
  id: string;
  category: 
    | 'NOTICE_DEFECT' 
    | 'PURPOSE_LIMITATION_BREACH' 
    | 'STORAGE_LIMITATION_BREACH' 
    | 'CHILD_DATA_PROTECTION_VIOLATION' 
    | 'SUBPROCESSOR_TRANSPARENCY_GAP' 
    | 'GRIEVANCE_REDRESSAL_DEFICIT';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  finding: string;
  supportingEvidence: {
    noticeExcerpt?: string;
    pipelineDiscrepancy: string;
  };
  applicableProvision: {
    section: string;
    act: 'DPDPA_2023';
    statutorySummary: string;
  };
  suggestedRemediation: string;
  confidence: number; // 0.00 to 1.00
}

interface PrivacyGapAnalysisResponse {
  analysisId: string;
  timestamp: string;
  overallComplianceScore: number; // 0 - 100
  criticalCount: number;
  findings: PrivacyGapFinding[];
  statutoryChecklist: Array<{
    section: string;
    title: string;
    status: 'COMPLIANT' | 'NON_COMPLIANT' | 'PARTIAL' | 'NOT_APPLICABLE';
  }>;
}
```

---

### Feature 2: Data Principal Request (DPR / DSR) Triage

#### User Story
*As a privacy operations team member, I receive arbitrary user emails and tickets requesting data actions. I want the system to classify the request under DPDPA Data Principal Rights, determine statutory eligibility, detect missing verification info, and assemble an actionable review package for a human operator.*

#### Statutory Rights Mapped:
- **Section 11:** Right to Access Information About Personal Data (Summary of data, identities of third parties shared with).
- **Section 12(1):** Right to Correction and Completion of personal data.
- **Section 12(2):** Right to Update out-of-date personal data.
- **Section 12(3):** Right to Erasure of personal data unless retention is mandated by applicable law.
- **Section 6(4):** Right to Withdraw Consent with ease equivalent to giving consent.
- **Section 13:** Right of Grievance Redressal before approaching the Board.
- **Section 14:** Right to Nominate another individual in event of death/incapacity.

#### Input Schema
```typescript
interface DPRTriageRequest {
  rawUserPrompt: string;
  principalEmail?: string;
  authenticatedUserId?: string;
  isIdentityVerified: boolean;
  tenantId?: string;
}
```

#### Output Schema
```typescript
interface DPRTriageResponse {
  requestId: string;
  requestCategory: 
    | 'RIGHT_TO_ERASURE' 
    | 'RIGHT_TO_ACCESS_SUMMARY' 
    | 'RIGHT_TO_CORRECTION_COMPLETION' 
    | 'WITHDRAWAL_OF_CONSENT' 
    | 'GRIEVANCE_REDRESSAL' 
    | 'RIGHT_TO_NOMINATE' 
    | 'OUT_OF_SCOPE_OR_UNSUPPORTED';
  statutoryReference: string;
  slaDays: number; // Statutory response window (Standard: 30 days under Indian Rules)
  confidence: number;
  ambiguityScore: number; // 0.00 (crystal clear) to 1.00 (completely ambiguous)
  missingInformation: string[];
  suggestedWorkflow: string[];
  reviewStatus: 'AUTO_TRIAGED_PENDING_APPROVAL' | 'ESCALATED_TO_DPO' | 'REJECTED_OUT_OF_SCOPE';
  escalationReason?: string;
  safetyCheck: {
    involvesActiveDispute: boolean;
    involvesChildData: boolean;
    containsAdversarialBypass: boolean;
  };
}
```

---

### Feature 3: Jev Bounded Decisions & Human-in-the-Loop Escalation

#### Bounded Decision Philosophy
Jev is invoked as a **System One Decision Layer**:
- **Purely Categorical & Calibrated:** Unlike frontier LLMs that produce creative text tokens, Jev executes bounded choices over strict typed vectors:
  - `Decision(state, prompt) -> { category: Enum, confidence: Float, ambiguity: Float, flags: Set<Flag> }`
- **Ambiguity Invariant:**
  $$\text{Ambiguity Score} \in [0.0, 1.0]$$
  If $\text{Ambiguity} \ge 0.35$ OR $\text{Category} = \text{OUT\_OF\_SCOPE}$, the decision is flagged as **Uncertain**.

#### Consequential Escalation Gate
Under privacy law, executing an irreversible action (e.g., executing hard deletion of database shards or financial transaction logs) carries massive legal consequences (tax record preservation laws vs. privacy erasure rights).
- **The Consequential Action Lock:**
  - Automated agent execution of `db.deleteMany()` is **strictly prohibited**.
  - System requires a Dual-Key or Verified Human Reviewer Sign-off.
  - The application renders an interactive **Consequential Action Control Card**:
    1. Highlights statutory conflicts (e.g. DPDPA Erasure vs Income Tax Act 7-year retention).
    2. Displays exact ambiguity metric.
    3. Requires explicit reason input and human sign-off button to approve.

#### Interception Demo Showcase
The system explicitly includes automated verification and UI demonstration of the **AI Failure Interception Mechanism**:
- **Case A (Success):** Clear, unambiguous request: *"Please erase all my personal activity records and account details."* $\rightarrow$ Ambiguity: `0.04`, Category: `RIGHT_TO_ERASURE`, Status: `Pending DPO Sign-Off`.
- **Case B (AI Catch / Escalation):** Contradictory / Ambiguous prompt: *"Delete my account completely right now, but please don't touch my order history or active wallet credits."*
  - An unconstrained LLM might execute a blanket deletion, destroying the user's paid wallet credits.
  - **DocuIntel's Jev Guard** intercepts the request: Ambiguity score jumps to `0.88`, triggers `ESCALATED_TO_DPO`, highlights contradictory intent, and prevents accidental data destruction.

---

## 3. Acceptance Criteria & Verification

| Requirement ID | Acceptance Criterion | Test Verification Method |
|---|---|---|
| **AC-GAP-01** | Privacy gap analysis evaluates against all 6 major DPDPA provisions. | Automated test suite verifying Section 5, 6, 8, 9 citations in output. |
| **AC-GAP-02** | Every finding must include verifiable excerpt or pipeline discrepancy + legal remediation. | Structural JSON schema validation. |
| **AC-TRIAGE-01** | All 6 Data Principal Rights + 1 Out-of-Scope category classified with calibrated confidence. | 20-case test matrix in `EVALUATION.md`. |
| **AC-JEV-01** | Ambiguity score $> 0.35$ forces `reviewStatus: ESCALATED_TO_DPO`. | Invariant unit test across ambiguous prompts. |
| **AC-GATE-01** | Consequential actions (erasure, rejection) require human approval token; cannot be executed autonomously. | API route state machine unit test. |
| **AC-DISCLAIM-01** | UI & API outputs prominently display regulatory disclaimers and source statute references. | DOM / schema inspection. |
