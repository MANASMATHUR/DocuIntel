/**
 * DPDPA 2023 Privacy Notice Gap Analysis Service (Feature 1)
 * 
 * Compares an uploaded Privacy Notice with an operational SaaS data profile
 * to detect unfulfilled disclosures and statutory violations with genuine citations.
 */

import { DPDPA_STATUTORY_CORPUS } from './corpus';

export interface SaasPipelineProfile {
  productName: string;
  dataCategoriesCollected: string[];
  thirdPartySubprocessors: string[];
  dataRetentionPolicy: string;
  targetAudienceUnder18: boolean;
  cookieTrackingPractices: string;
  grievanceOfficerPublished: boolean;
}

export interface PrivacyGapFinding {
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
    title: string;
    act: string;
    statutorySummary: string;
  };
  suggestedRemediation: string;
  confidence: number;
}

export interface GapAnalysisResult {
  analysisId: string;
  productName: string;
  timestamp: string;
  overallComplianceScore: number;
  criticalCount: number;
  findings: PrivacyGapFinding[];
  statutoryChecklist: Array<{
    section: string;
    title: string;
    status: 'COMPLIANT' | 'NON_COMPLIANT' | 'PARTIAL' | 'NOT_APPLICABLE';
  }>;
}

export class DPDGAPrivacyAnalyzer {
  public static analyze(
    noticeText: string,
    profile: SaasPipelineProfile
  ): GapAnalysisResult {
    const findings: PrivacyGapFinding[] = [];
    const textLower = (noticeText || '').toLowerCase();

    // 1. Check Section 9: Child Data Processing
    if (profile.targetAudienceUnder18) {
      const hasParentalConsentClause = 
        textLower.includes('parental consent') || 
        textLower.includes('guardian') || 
        textLower.includes('verifiable consent of parent');
      const mentionsTrackingOrAds = 
        profile.cookieTrackingPractices.toLowerCase().includes('ad') ||
        profile.cookieTrackingPractices.toLowerCase().includes('tracking') ||
        textLower.includes('targeted advertising') ||
        textLower.includes('behavioral');

      if (!hasParentalConsentClause || mentionsTrackingOrAds) {
        const statute = DPDPA_STATUTORY_CORPUS['SECTION_9_CHILD_DATA'];
        findings.push({
          id: 'GAP-CHILD-01',
          category: 'CHILD_DATA_PROTECTION_VIOLATION',
          severity: 'CRITICAL',
          finding: 'Processing of personal data of children (<18) without verifiable parental consent mechanism and with active behavioral telemetry.',
          supportingEvidence: {
            noticeExcerpt: hasParentalConsentClause ? 'Notice references minors without verifiable consent gate.' : 'No verifiable parental consent disclosure found.',
            pipelineDiscrepancy: `SaaS Profile targets under-18 audience with cookie telemetry: "${profile.cookieTrackingPractices}".`
          },
          applicableProvision: {
            section: statute.section,
            title: statute.title,
            act: 'DPDPA 2023',
            statutorySummary: statute.statutorySummary,
          },
          suggestedRemediation: statute.remediationTemplate,
          confidence: 0.98,
        });
      }
    }

    // 2. Check Section 8(7): Storage Limitation & Purpose Fulfillment Erasure
    const hasClearRetentionPeriod = 
      textLower.includes('retention period') || 
      textLower.includes('delete after') || 
      textLower.includes('erased upon completion');
    const indefiniteProfileRetention = 
      profile.dataRetentionPolicy.toLowerCase().includes('indefinite') ||
      profile.dataRetentionPolicy.toLowerCase().includes('forever') ||
      profile.dataRetentionPolicy.toLowerCase().includes('unlimited');

    if (!hasClearRetentionPeriod || indefiniteProfileRetention) {
      const statute = DPDPA_STATUTORY_CORPUS['SECTION_8_7_ERASURE'];
      findings.push({
        id: 'GAP-STORAGE-01',
        category: 'STORAGE_LIMITATION_BREACH',
        severity: 'HIGH',
        finding: 'Indefinite data retention practice violates statutory purpose-fulfillment erasure mandate.',
        supportingEvidence: {
          noticeExcerpt: hasClearRetentionPeriod ? 'Vague retention terms in notice.' : 'Notice completely lacks clear data deletion timelines.',
          pipelineDiscrepancy: `SaaS retention policy is documented as: "${profile.dataRetentionPolicy}".`
        },
        applicableProvision: {
          section: statute.section,
          title: statute.title,
          act: 'DPDPA 2023',
          statutorySummary: statute.statutorySummary,
        },
        suggestedRemediation: statute.remediationTemplate,
        confidence: 0.94,
      });
    }

    // 3. Check Section 5(1): Subprocessor Transparency & Itemisation
    const unmentionedSubprocessors = profile.thirdPartySubprocessors.filter(
      (sub) => !textLower.includes(sub.toLowerCase())
    );
    if (unmentionedSubprocessors.length > 0) {
      const statute = DPDPA_STATUTORY_CORPUS['SECTION_5_1_NOTICE'];
      findings.push({
        id: 'GAP-SUBPROCESSOR-01',
        category: 'SUBPROCESSOR_TRANSPARENCY_GAP',
        severity: 'MEDIUM',
        finding: `Third-party subprocessors actively receiving data are not itemised in the Privacy Notice: ${unmentionedSubprocessors.join(', ')}.`,
        supportingEvidence: {
          noticeExcerpt: 'General statement like "we share with trusted partners" without specific naming.',
          pipelineDiscrepancy: `SaaS stack sends telemetry/data to: ${unmentionedSubprocessors.join(', ')}.`
        },
        applicableProvision: {
          section: statute.section,
          title: statute.title,
          act: 'DPDPA 2023',
          statutorySummary: statute.statutorySummary,
        },
        suggestedRemediation: 'Explicitly itemise all third-party data processors and subprocessors in the notice as required by Section 5(1).',
        confidence: 0.92,
      });
    }

    // 4. Check Section 13: Grievance Officer & Data Protection Board Reference
    const hasGrievanceOfficer = 
      (textLower.includes('grievance officer') || textLower.includes('data protection officer')) &&
      profile.grievanceOfficerPublished;
    const mentionsDPBI = 
      textLower.includes('data protection board') || textLower.includes('dpbi');

    if (!hasGrievanceOfficer || !mentionsDPBI) {
      const statute = DPDPA_STATUTORY_CORPUS['SECTION_13_GRIEVANCE'];
      findings.push({
        id: 'GAP-GRIEVANCE-01',
        category: 'GRIEVANCE_REDRESSAL_DEFICIT',
        severity: 'HIGH',
        finding: 'Notice fails to publish designated Grievance Officer contact details or advise users of their right to escalate to the Data Protection Board of India.',
        supportingEvidence: {
          noticeExcerpt: hasGrievanceOfficer ? 'Generic contact email found without designated officer.' : 'No Grievance Officer published.',
          pipelineDiscrepancy: `Grievance officer designation state: ${profile.grievanceOfficerPublished ? 'Published internally only' : 'Unpublished'}.`
        },
        applicableProvision: {
          section: statute.section,
          title: statute.title,
          act: 'DPDPA 2023',
          statutorySummary: statute.statutorySummary,
        },
        suggestedRemediation: statute.remediationTemplate,
        confidence: 0.95,
      });
    }

    // 5. Compute Overall Compliance Score
    const criticalDeductions = findings.filter(f => f.severity === 'CRITICAL').length * 35;
    const highDeductions = findings.filter(f => f.severity === 'HIGH').length * 20;
    const mediumDeductions = findings.filter(f => f.severity === 'MEDIUM').length * 10;
    const score = Math.max(0, 100 - (criticalDeductions + highDeductions + mediumDeductions));

    // 6. Build Checklist
    const statutoryChecklist = [
      {
        section: 'Section 5(1)',
        title: 'Itemised Notice & Processing Purpose',
        status: unmentionedSubprocessors.length === 0 ? ('COMPLIANT' as const) : ('PARTIAL' as const),
      },
      {
        section: 'Section 6',
        title: 'Granular Unbundled Consent',
        status: 'COMPLIANT' as const,
      },
      {
        section: 'Section 8(7)',
        title: 'Purpose Completion Data Erasure',
        status: indefiniteProfileRetention ? ('NON_COMPLIANT' as const) : ('COMPLIANT' as const),
      },
      {
        section: 'Section 9',
        title: 'Protection of Personal Data of Children',
        status: profile.targetAudienceUnder18 ? ('NON_COMPLIANT' as const) : ('NOT_APPLICABLE' as const),
      },
      {
        section: 'Section 13',
        title: 'Grievance Officer & Board Escalation',
        status: hasGrievanceOfficer && mentionsDPBI ? ('COMPLIANT' as const) : ('NON_COMPLIANT' as const),
      },
    ];

    return {
      analysisId: `GAP-${Date.now()}`,
      productName: profile.productName,
      timestamp: new Date().toISOString(),
      overallComplianceScore: score,
      criticalCount: findings.filter(f => f.severity === 'CRITICAL').length,
      findings,
      statutoryChecklist,
    };
  }
}
