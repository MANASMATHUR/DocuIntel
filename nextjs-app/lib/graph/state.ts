import { Annotation } from '@langchain/langgraph';
import { ClauseType, Deviation, Evidence, Severity } from '../legal/taxonomy';
import { PageSpan, Section } from '../legal/structure';

export interface Clause {
    id: string;
    type: ClauseType;
    heading: string;
    text: string;
    startOffset: number;
    endOffset: number;
    page: number;
}

export interface RiskAssessment {
    clauseId: string;
    riskScore: number;
    severity: Severity;
    playbookRuleId: string;
    deviation: Deviation;
    rationale: string;
    evidence: Evidence[];
    confidence: number;
    retrievedChunkIds?: string[];
    unverified?: boolean;
}

export interface Redline {
    clauseId: string;
    originalQuote: string;
    proposedText: string;
    ruleId: string;
    rationale: string;
    riskIfAccepted: string;
    verified: boolean;
}

export interface ReviewVerdict {
    passed: boolean;
    offendingClauseIds: string[];
    notes: string[];
}

export interface TokenUsage {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    estimatedUsd: number;
}

export interface StepError {
    node: string;
    clauseId?: string;
    message: string;
    timestamp: string;
}

export interface ExecutiveSummary {
    countsBySeverity: Record<Severity, number>;
    topDeviations: Array<{ clauseId: string; severity: Severity; deviation: Deviation; ruleId: string }>;
    coverage: {
        clausesFound: number;
        clausesAssessed: number;
        unverified: number;
        dropped: number;
    };
}

function mergeByKey<T>(keyFn: (item: T) => string) {
    return (prev: T[], next: T[]): T[] => {
        const map = new Map<string, T>();
        for (const item of prev) map.set(keyFn(item), item);
        for (const item of next) map.set(keyFn(item), item);
        return Array.from(map.values());
    };
}

function sumUsage(prev: TokenUsage, next: TokenUsage): TokenUsage {
    return {
        promptTokens: prev.promptTokens + next.promptTokens,
        completionTokens: prev.completionTokens + next.completionTokens,
        totalTokens: prev.totalTokens + next.totalTokens,
        estimatedUsd: Number((prev.estimatedUsd + next.estimatedUsd).toFixed(6)),
    };
}

export const GraphState = Annotation.Root({
    caseId: Annotation<string>,
    documentId: Annotation<string>,
    rawText: Annotation<string>,
    normalisedText: Annotation<string>({ reducer: (_, b) => b, default: () => '' }),
    pageMap: Annotation<PageSpan[]>({ reducer: (_, b) => b, default: () => [] }),
    sections: Annotation<Section[]>({ reducer: (_, b) => b, default: () => [] }),
    clauses: Annotation<Clause[]>({ reducer: mergeByKey((c) => c.id), default: () => [] }),
    assessments: Annotation<RiskAssessment[]>({
        reducer: mergeByKey((a) => a.clauseId),
        default: () => [],
    }),
    redlines: Annotation<Redline[]>({
        reducer: mergeByKey((r) => r.clauseId),
        default: () => [],
    }),
    reviews: Annotation<ReviewVerdict[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
    replanCount: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }),
    usage: Annotation<TokenUsage>({
        reducer: sumUsage,
        default: () => ({ promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedUsd: 0 }),
    }),
    errors: Annotation<StepError[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
    summary: Annotation<ExecutiveSummary | null>({ reducer: (_, b) => b, default: () => null }),
});

export type GraphStateType = typeof GraphState.State;
