import { z } from 'zod';

export const CLAUSE_TYPES = [
    'indemnity',
    'limitation_of_liability',
    'termination',
    'auto_renewal',
    'payment_terms',
    'late_payment',
    'confidentiality',
    'data_protection',
    'ip_ownership',
    'license_grant',
    'warranty',
    'sla',
    'audit_rights',
    'assignment',
    'governing_law',
    'dispute_resolution',
    'force_majeure',
    'non_compete',
    'exclusivity',
    'insurance',
    'notices',
    'entire_agreement',
    'other',
] as const;

export type ClauseType = (typeof CLAUSE_TYPES)[number];
export const ClauseTypeSchema = z.enum(CLAUSE_TYPES);

export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export type Severity = (typeof SEVERITIES)[number];
export const SeveritySchema = z.enum(SEVERITIES);

/**
 * Pure function deriving severity from riskScore (0..1).
 * Severity is NEVER sampled from the LLM.
 */
export function deriveSeverity(riskScore: number): Severity {
    const clamped = Math.max(0, Math.min(1, riskScore));
    if (clamped >= 0.8) return 'critical';
    if (clamped >= 0.6) return 'high';
    if (clamped >= 0.3) return 'medium';
    return 'low';
}

export const DEVIATIONS = [
    'at_preferred',
    'within_fallback',
    'beyond_fallback',
    'red_line',
    'not_covered',
] as const;
export type Deviation = (typeof DEVIATIONS)[number];
export const DeviationSchema = z.enum(DEVIATIONS);

export const EvidenceSchema = z.object({
    quote: z.string().min(1),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().nonnegative(),
    page: z.number().int().positive(),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const AssessmentLLMOutputSchema = z.object({
    riskScore: z.number().min(0).max(1),
    deviation: DeviationSchema,
    playbookRuleId: z.string().min(1),
    rationale: z.string().min(1),
    evidenceQuotes: z.array(z.string().min(1)).min(1),
    confidence: z.number().min(0).max(1),
});
export type AssessmentLLMOutput = z.infer<typeof AssessmentLLMOutputSchema>;

export const RedlineLLMOutputSchema = z.object({
    originalQuote: z.string().min(1),
    proposedText: z.string().min(1),
    ruleId: z.string().min(1),
    rationale: z.string().min(1),
    riskIfAccepted: z.string().min(1),
});
export type RedlineLLMOutput = z.infer<typeof RedlineLLMOutputSchema>;

export const SegmentSpanSchema = z.object({
    heading: z.string(),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().positive(),
});

export const SegmentLLMOutputSchema = z.object({
    spans: z.array(SegmentSpanSchema).min(1),
});
