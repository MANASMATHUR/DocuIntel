import { StateGraph, START, END, Send, MemorySaver, BaseCheckpointSaver } from '@langchain/langgraph';
import { z } from 'zod';
import {
    GraphState,
    GraphStateType,
    Clause,
    RiskAssessment,
    Redline,
    ReviewVerdict,
    ExecutiveSummary,
} from './state';
import { ModelRouter, wrapDocument } from './router';
import {
    ClauseType,
    ClauseTypeSchema,
    AssessmentLLMOutputSchema,
    RedlineLLMOutputSchema,
    deriveSeverity,
    Severity,
} from '../legal/taxonomy';
import { normaliseDocumentText, buildPageMap, detectSections, stableId } from '../legal/structure';
import { verifyEvidenceQuote } from '../legal/verify';

export interface GraphDeps {
    router?: ModelRouter;
    checkpointer?: BaseCheckpointSaver;
    onNodeComplete?: (node: string, state: GraphStateType) => void;
    classifyBatch?: (clauses: Clause[]) => Promise<Record<string, ClauseType>>;
    assessClause?: (clause: Clause) => Promise<z.infer<typeof AssessmentLLMOutputSchema>>;
    redlineClause?: (clause: Clause, assessment: RiskAssessment) => Promise<z.infer<typeof RedlineLLMOutputSchema>>;
}

const ClassifyBatchSchema = z.object({
    mappings: z.array(
        z.object({
            clauseId: z.string(),
            type: ClauseTypeSchema,
        })
    ),
});

export function buildDocuIntelGraph(deps: GraphDeps = {}) {
    const router = deps.router ?? new ModelRouter();
    const checkpointer = deps.checkpointer ?? new MemorySaver();

    const ingestNode = async (state: GraphStateType) => {
        const normalisedText = normaliseDocumentText(state.rawText);
        const pageMap = buildPageMap(state.rawText);
        return { normalisedText, pageMap };
    };

    const structureNode = async (state: GraphStateType) => {
        const sections = detectSections(state.normalisedText, state.pageMap, state.documentId);
        return { sections };
    };

    const segmentNode = async (state: GraphStateType) => {
        const clauses: Clause[] = state.sections.map((sec) => ({
            id: stableId(state.documentId, sec.startOffset),
            type: 'other' as ClauseType,
            heading: sec.heading,
            text: sec.text,
            startOffset: sec.startOffset,
            endOffset: sec.endOffset,
            page: sec.page,
        }));
        return { clauses };
    };

    const classifyNode = async (state: GraphStateType) => {
        if (state.clauses.length === 0) return {};

        if (deps.classifyBatch) {
            const map = await deps.classifyBatch(state.clauses);
            const updated = state.clauses.map((c) => ({ ...c, type: map[c.id] ?? c.type }));
            return { clauses: updated };
        }

        const updated: Clause[] = [];
        for (let i = 0; i < state.clauses.length; i += 20) {
            const batch = state.clauses.slice(i, i + 20);
            const prompt = batch
                .map((c) => `ID: ${c.id}\nHeading: ${c.heading}\n${wrapDocument(c.text.slice(0, 800))}`)
                .join('\n\n');

            const { data } = await router.invokeStructured(
                'classify',
                ClassifyBatchSchema,
                'Classify each contract clause into the exact ClauseType enum.',
                prompt,
                state.usage.totalTokens
            );

            const map = new Map(data.mappings.map((m) => [m.clauseId, m.type]));
            for (const c of batch) {
                updated.push({ ...c, type: map.get(c.id) ?? 'other' });
            }
        }
        return { clauses: updated };
    };

    const fanOutAssess = (state: GraphStateType) => {
        return state.clauses.map(
            (clause) =>
                new Send('assess', {
                    ...state,
                    clauses: [clause],
                })
        );
    };

    const assessNode = async (state: GraphStateType) => {
        const clause = state.clauses[0];
        if (!clause) return {};

        try {
            const llmOut = deps.assessClause
                ? await deps.assessClause(clause)
                : (
                      await router.invokeStructured(
                          'assess',
                          AssessmentLLMOutputSchema,
                          `Assess this ${clause.type} clause. Cite exact verbatim quotes from the clause.`,
                          wrapDocument(clause.text),
                          state.usage.totalTokens
                      )
                  ).data;

            const severity = deriveSeverity(llmOut.riskScore);
            const evidence = llmOut.evidenceQuotes
                .map((q) =>
                    verifyEvidenceQuote(
                        q,
                        state.normalisedText,
                        { startOffset: clause.startOffset, endOffset: clause.endOffset },
                        state.pageMap
                    )
                )
                .filter((e): e is NonNullable<typeof e> => e !== null);

            const assessment: RiskAssessment = {
                clauseId: clause.id,
                riskScore: llmOut.riskScore,
                severity,
                playbookRuleId: llmOut.playbookRuleId,
                deviation: llmOut.deviation,
                rationale: llmOut.rationale,
                evidence,
                confidence: llmOut.confidence,
                unverified: evidence.length === 0,
            };

            return { assessments: [assessment] };
        } catch (err) {
            return {
                errors: [
                    {
                        node: 'assess',
                        clauseId: clause.id,
                        message: err instanceof Error ? err.message : String(err),
                        timestamp: new Date().toISOString(),
                    },
                ],
            };
        }
    };

    const fanOutRedline = (state: GraphStateType) => {
        const risky = state.assessments.filter((a) => a.severity === 'high' || a.severity === 'critical');
        if (risky.length === 0) {
            return [new Send('review', state)];
        }
        return risky.map((a) => {
            const clause = state.clauses.find((c) => c.id === a.clauseId);
            return new Send('redline', {
                ...state,
                clauses: clause ? [clause] : [],
                assessments: [a],
            });
        });
    };

    const redlineNode = async (state: GraphStateType) => {
        const clause = state.clauses[0];
        const assessment = state.assessments[0];
        if (!clause || !assessment) return {};

        try {
            const out = deps.redlineClause
                ? await deps.redlineClause(clause, assessment)
                : (
                      await router.invokeStructured(
                          'redline',
                          RedlineLLMOutputSchema,
                          'Propose a structured redline diff. originalQuote MUST be verbatim from the clause.',
                          wrapDocument(clause.text),
                          state.usage.totalTokens
                      )
                  ).data;

            const verified =
                verifyEvidenceQuote(
                    out.originalQuote,
                    state.normalisedText,
                    { startOffset: clause.startOffset, endOffset: clause.endOffset },
                    state.pageMap
                ) !== null;

            const redline: Redline = {
                clauseId: clause.id,
                originalQuote: out.originalQuote,
                proposedText: out.proposedText,
                ruleId: out.ruleId,
                rationale: out.rationale,
                riskIfAccepted: out.riskIfAccepted,
                verified,
            };

            return { redlines: [redline] };
        } catch (err) {
            return {
                errors: [
                    {
                        node: 'redline',
                        clauseId: clause.id,
                        message: err instanceof Error ? err.message : String(err),
                        timestamp: new Date().toISOString(),
                    },
                ],
            };
        }
    };

    const reviewNode = async (state: GraphStateType) => {
        const offendingClauseIds: string[] = [];
        const notes: string[] = [];

        const assessedIds = new Set(state.assessments.map((a) => a.clauseId));
        for (const c of state.clauses) {
            if (!assessedIds.has(c.id)) {
                offendingClauseIds.push(c.id);
                notes.push(`Clause ${c.id} was not assessed.`);
            }
        }

        for (const a of state.assessments) {
            if (a.deviation === 'at_preferred' && a.severity === 'critical') {
                offendingClauseIds.push(a.clauseId);
                notes.push(`Incoherent assessment on ${a.clauseId}: at_preferred with critical severity.`);
            }
        }

        const verdict: ReviewVerdict = {
            passed: offendingClauseIds.length === 0,
            offendingClauseIds,
            notes,
        };

        return { reviews: [verdict] };
    };

    const aggregateNode = async (state: GraphStateType) => {
        const verified = state.assessments.filter((a) => !a.unverified);
        const countsBySeverity: Record<Severity, number> = {
            low: 0,
            medium: 0,
            high: 0,
            critical: 0,
        };

        for (const a of verified) {
            countsBySeverity[a.severity] += 1;
        }

        const topDeviations = [...verified]
            .sort((a, b) => b.riskScore - a.riskScore)
            .slice(0, 5)
            .map((a) => ({
                clauseId: a.clauseId,
                severity: a.severity,
                deviation: a.deviation,
                ruleId: a.playbookRuleId,
            }));

        const unverifiedCount = state.assessments.filter((a) => a.unverified).length;
        const summary: ExecutiveSummary = {
            countsBySeverity,
            topDeviations,
            coverage: {
                clausesFound: state.clauses.length,
                clausesAssessed: state.assessments.length,
                unverified: unverifiedCount,
                dropped: Math.max(0, state.clauses.length - state.assessments.length),
            },
        };

        return { summary };
    };

    const graph = new StateGraph(GraphState)
        .addNode('ingest', ingestNode)
        .addNode('structure', structureNode)
        .addNode('segment', segmentNode)
        .addNode('classify', classifyNode)
        .addNode('assess', assessNode)
        .addNode('redline', redlineNode)
        .addNode('review', reviewNode)
        .addNode('aggregate', aggregateNode)
        .addEdge(START, 'ingest')
        .addEdge('ingest', 'structure')
        .addEdge('structure', 'segment')
        .addEdge('segment', 'classify')
        .addConditionalEdges('classify', fanOutAssess, ['assess'])
        .addConditionalEdges('assess', fanOutRedline, ['redline', 'review'])
        .addEdge('redline', 'review')
        .addEdge('review', 'aggregate')
        .addEdge('aggregate', END);

    return graph.compile({ checkpointer });
}
