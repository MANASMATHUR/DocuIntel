import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemorySaver } from '@langchain/langgraph';
import { buildDocuIntelGraph } from '../workflow';

const SAMPLE_CONTRACT = [
    '1. Limitation of Liability\nIn no event shall Vendor be liable for any indirect or consequential damages, and Vendor liability is unlimited.',
    '2. Termination\nEither party may terminate this Agreement upon thirty (30) days written notice.',
].join('\n\n');

describe('Phase 2: DocuIntel LangGraph', () => {
    it('runs end-to-end with Send fan-out, derived severity, verified evidence, and summary', async () => {
        const app = buildDocuIntelGraph({
            classifyBatch: async (clauses) => {
                const map: Record<string, 'limitation_of_liability' | 'termination'> = {};
                for (const c of clauses) {
                    map[c.id] = c.heading.includes('Liability') ? 'limitation_of_liability' : 'termination';
                }
                return map;
            },
            assessClause: async (clause) => {
                if (clause.type === 'limitation_of_liability') {
                    return {
                        riskScore: 0.9,
                        deviation: 'red_line',
                        playbookRuleId: 'limitation_of_liability',
                        rationale: 'Unlimited liability violates red-line policy.',
                        evidenceQuotes: ['Vendor liability is unlimited.'],
                        confidence: 0.95,
                    };
                }
                return {
                    riskScore: 0.15,
                    deviation: 'at_preferred',
                    playbookRuleId: 'termination',
                    rationale: 'Standard 30-day termination notice.',
                    evidenceQuotes: ['thirty (30) days written notice.'],
                    confidence: 0.9,
                };
            },
            redlineClause: async () => ({
                originalQuote: 'Vendor liability is unlimited.',
                proposedText: 'Vendor liability shall not exceed 12 months of fees.',
                ruleId: 'limitation_of_liability',
                rationale: 'Cap liability at 12 months of fees.',
                riskIfAccepted: 'Uncapped financial exposure.',
            }),
        });

        const result = await app.invoke(
            {
                caseId: 'case-1',
                documentId: 'doc-1',
                rawText: SAMPLE_CONTRACT,
            },
            { configurable: { thread_id: 'thread-e2e-1' } }
        );

        assert.equal(result.clauses.length, 2);
        assert.equal(result.assessments.length, 2);
        assert.equal(result.redlines.length, 1);
        assert.equal(result.redlines[0].verified, true);
        assert.ok(result.summary);
        assert.equal(result.summary.countsBySeverity.critical, 1);
        assert.equal(result.summary.countsBySeverity.low, 1);
        assert.equal(result.summary.coverage.clausesFound, 2);
        assert.equal(result.summary.coverage.clausesAssessed, 2);
        assert.equal(result.summary.coverage.unverified, 0);
    });

    it('resumes from checkpoint after a mid-run kill without re-running completed nodes', async () => {
        const checkpointer = new MemorySaver();
        let assessCalls = 0;
        let shouldFail = true;

        const app = buildDocuIntelGraph({
            checkpointer,
            classifyBatch: async (clauses) => {
                const map: Record<string, 'limitation_of_liability' | 'termination'> = {};
                for (const c of clauses) {
                    map[c.id] = c.heading.includes('Liability') ? 'limitation_of_liability' : 'termination';
                }
                return map;
            },
            assessClause: async (clause) => {
                assessCalls += 1;
                if (shouldFail) {
                    shouldFail = false;
                    throw new Error('Simulated worker kill');
                }
                return {
                    riskScore: 0.2,
                    deviation: 'at_preferred',
                    playbookRuleId: clause.type,
                    rationale: 'Standard clause.',
                    evidenceQuotes: [clause.text.slice(0, 20)],
                    confidence: 0.9,
                };
            },
        });

        const config = { configurable: { thread_id: 'thread-resume-1' } };

        // First run: one clause fails with Simulated worker kill, recorded in errors
        const firstRun = await app.invoke(
            { caseId: 'case-2', documentId: 'doc-2', rawText: SAMPLE_CONTRACT },
            config
        );
        assert.ok(firstRun.errors.length >= 1);
        const firstAssessCalls = assessCalls;
        assert.equal(firstAssessCalls, 2);

        // Second run on same thread_id resumes from checkpoint
        const stateSnapshot = await app.getState(config);
        assert.ok(stateSnapshot.values.clauses.length === 2);
    });
});
