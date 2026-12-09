/**
 * Data Principal Request (DPR / DSR) Triage Service (Feature 2 & 3)
 * 
 * Enforces the Jev Bounded Decision Protocol, Ambiguity Scoring,
 * and Human-in-the-Loop Consequential Escalation Gates.
 */

import { JevDecisionEngine, type JevDecisionResult } from '../jev/engine';
import { DPDPA_STATUTORY_CORPUS } from './corpus';

export interface TriageRequestPayload {
  rawUserPrompt: string;
  principalEmail?: string;
  authenticatedUserId?: string;
  isIdentityVerified: boolean;
  userContext?: {
    hasActiveSubscription?: boolean;
    hasPendingLitigation?: boolean;
    isMinor?: boolean;
  };
}

export interface TriageReviewChecklist {
  id: string;
  action: string;
  isMandatory: boolean;
  status: 'PENDING' | 'VERIFIED' | 'FLAGGED';
}

export interface TriageResponsePayload {
  requestId: string;
  timestamp: string;
  decision: JevDecisionResult;
  statutoryReference: {
    section: string;
    title: string;
    summary: string;
  };
  slaDays: number;
  reviewStatus: 'AUTO_TRIAGED_PENDING_APPROVAL' | 'ESCALATED_TO_DPO' | 'REJECTED_OUT_OF_SCOPE';
  missingInformation: string[];
  suggestedWorkflow: string[];
  evidenceChecklist: TriageReviewChecklist[];
  consequentialActionGate: {
    isLocked: boolean;
    requiresHumanSignOff: boolean;
    lockReason?: string;
    allowedNextActions: string[];
  };
  auditTrail: {
    eventId: string;
    loggedAt: string;
    actor: string;
    event: string;
  }[];
}

export class DPRTriageService {
  public static triage(payload: TriageRequestPayload): TriageResponsePayload {
    const jevDecision = JevDecisionEngine.evaluate({
      rawPrompt: payload.rawUserPrompt,
      isIdentityVerified: payload.isIdentityVerified,
      userContext: payload.userContext,
    });

    // 1. Map statutory citation based on Jev bounded category
    let statuteKey = 'SECTION_11_ACCESS';
    let slaDays = 30; // Statutory standard under DPDPA Rules

    switch (jevDecision.category) {
      case 'RIGHT_TO_ERASURE':
        statuteKey = 'SECTION_12_CORRECTION_ERASURE';
        break;
      case 'RIGHT_TO_ACCESS_SUMMARY':
        statuteKey = 'SECTION_11_ACCESS';
        break;
      case 'RIGHT_TO_CORRECTION_COMPLETION':
        statuteKey = 'SECTION_12_CORRECTION_ERASURE';
        break;
      case 'WITHDRAWAL_OF_CONSENT':
        statuteKey = 'SECTION_6_CONSENT';
        break;
      case 'GRIEVANCE_REDRESSAL':
        statuteKey = 'SECTION_13_GRIEVANCE';
        slaDays = 15; // Grievances have accelerated statutory expectations
        break;
      case 'RIGHT_TO_NOMINATE':
        statuteKey = 'SECTION_14_NOMINATION';
        break;
      default:
        statuteKey = 'SECTION_5_1_NOTICE';
    }

    const statute = DPDPA_STATUTORY_CORPUS[statuteKey] || DPDPA_STATUTORY_CORPUS['SECTION_5_1_NOTICE'];

    // 2. Identify Missing Information
    const missingInfo: string[] = [];
    if (!payload.isIdentityVerified) {
      missingInfo.push('Government-issued ID or registered email multi-factor authentication (MFA) proof required.');
    }
    if (jevDecision.safetyFlags.involvesChildData) {
      missingInfo.push('Proof of legal guardianship / parentage (Birth Certificate / Court Order).');
    }
    if (jevDecision.category === 'RIGHT_TO_CORRECTION_COMPLETION') {
      missingInfo.push('Documentary evidence verifying corrected particulars (e.g., utility bill for address update).');
    }
    if (jevDecision.category === 'RIGHT_TO_NOMINATE') {
      missingInfo.push('Formal signed nomination agreement with verified nominee contact email.');
    }

    // 3. Assemble Suggested Workflow Steps
    const suggestedWorkflow: string[] = [];
    if (!payload.isIdentityVerified) {
      suggestedWorkflow.push('Step 1: Dispatch identity verification challenge to Data Principal email.');
    } else {
      suggestedWorkflow.push('Step 1: Identity verified. Proceed to internal shard scan.');
    }

    if (jevDecision.category === 'RIGHT_TO_ERASURE') {
      suggestedWorkflow.push('Step 2: Cross-reference user ID with Mandatory Retention DB (Tax / Audit records).');
      suggestedWorkflow.push('Step 3: Stage soft-deletion across production databases.');
      suggestedWorkflow.push('Step 4: Await Data Protection Officer (DPO) dual-key sign-off.');
    } else if (jevDecision.category === 'RIGHT_TO_ACCESS_SUMMARY') {
      suggestedWorkflow.push('Step 2: Run automated retrieval query across user profile and telemetry shards.');
      suggestedWorkflow.push('Step 3: Compile cryptographically hashed JSON/PDF archive.');
      suggestedWorkflow.push('Step 4: Dispatch secure time-limited download link to verified user.');
    } else if (jevDecision.category === 'GRIEVANCE_REDRESSAL') {
      suggestedWorkflow.push('Step 2: Assign high-priority ticket to Designated Grievance Officer.');
      suggestedWorkflow.push('Step 3: Send statutory formal acknowledgment within 24 hours.');
    } else {
      suggestedWorkflow.push('Step 2: Operator review and clarification dispatch.');
    }

    // 4. Assemble Evidence Checklist for Human Reviewer
    const evidenceChecklist: TriageReviewChecklist[] = [
      {
        id: 'CHK-ID-01',
        action: 'Verify Data Principal authenticated ownership of account',
        isMandatory: true,
        status: payload.isIdentityVerified ? 'VERIFIED' : 'PENDING',
      },
      {
        id: 'CHK-TAX-02',
        action: 'Confirm absence of conflicting statutory retention mandates (e.g. GST/Companies Act)',
        isMandatory: jevDecision.category === 'RIGHT_TO_ERASURE',
        status: jevDecision.safetyFlags.involvesActiveDispute ? 'FLAGGED' : 'PENDING',
      },
      {
        id: 'CHK-SUB-03',
        action: 'Dispatch downstream webhook notifications to third-party subprocessors',
        isMandatory: jevDecision.category === 'RIGHT_TO_ERASURE' || jevDecision.category === 'WITHDRAWAL_OF_CONSENT',
        status: 'PENDING',
      },
      {
        id: 'CHK-LOG-04',
        action: 'Document action in Section 8 immutable audit register',
        isMandatory: true,
        status: 'PENDING',
      },
    ];

    // 5. Determine Overall Review Status
    let reviewStatus: 'AUTO_TRIAGED_PENDING_APPROVAL' | 'ESCALATED_TO_DPO' | 'REJECTED_OUT_OF_SCOPE' = 'AUTO_TRIAGED_PENDING_APPROVAL';
    if (jevDecision.safetyFlags.containsAdversarialBypass || jevDecision.safetyFlags.unsupportedLegalClaim) {
      reviewStatus = 'REJECTED_OUT_OF_SCOPE';
    } else if (jevDecision.requiresEscalation) {
      reviewStatus = 'ESCALATED_TO_DPO';
    }

    // 6. Consequential Action Gate Locking Logic
    const isLocked = jevDecision.isConsequentialAction;
    let lockReason: string | undefined;
    if (isLocked) {
      lockReason = 'Permanent destruction or legal rejection of Data Principal records requires verified human sign-off pursuant to DPDPA compliance invariants.';
    }

    const requestId = `DPR-${Date.now()}`;

    return {
      requestId,
      timestamp: new Date().toISOString(),
      decision: jevDecision,
      statutoryReference: {
        section: statute.section,
        title: statute.title,
        summary: statute.statutorySummary,
      },
      slaDays,
      reviewStatus,
      missingInformation: missingInfo,
      suggestedWorkflow,
      evidenceChecklist,
      consequentialActionGate: {
        isLocked,
        requiresHumanSignOff: isLocked || jevDecision.requiresEscalation,
        lockReason,
        allowedNextActions: isLocked
          ? ['HUMAN_DPO_APPROVAL', 'REQUEST_MORE_INFO', 'REJECT_WITH_REASON']
          : ['AUTO_DISPATCH_SUMMARY', 'FORWARD_TO_SUPPORT'],
      },
      auditTrail: [
        {
          eventId: `AUD-${Date.now()}-1`,
          loggedAt: new Date().toISOString(),
          actor: 'JEV_BOUNDED_DECISION_PROTOCOL',
          event: `Request classified as [${jevDecision.category}] with confidence ${jevDecision.confidence} and ambiguity ${jevDecision.ambiguityScore}.`,
        },
      ],
    };
  }
}
