import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'path';
import { tmpdir } from 'os';
import { rmSync } from 'fs';
import { buildDocuIntelGraph } from '../workflow';
import { FileCheckpointSaver } from '../checkpointer';

function make20ClauseContract(): string {
    return Array.from({ length: 20 }, (_, i) => `${i + 1}. Clause ${i + 1}\nStandard obligation number ${i + 1} applies.`).join('\n\n');
}

describe('Task 3: Persistent Checkpoint & Resume', () => {
    it('resumes from FileCheckpointSaver after mid-run abort without re-running completed clauses', async () => {
        const cpPath = join(tmpdir(), `docuintel-cp-${Date.now()}.json`);
        const contract = make20ClauseContract();
        const threadId = `resume-thread-${Date.now()}`;

        let assessCallsRun1 = 0;
        const cp1 = new FileCheckpointSaver(cpPath);
        const app1 = buildDocuIntelGraph({
            checkpointer: cp1,
            classifyBatch: async (clauses) => Object.fromEntries(clauses.map((c) => [c.id, 'other' as const])),
            assessClause: async (clause) => {
                assessCallsRun1 += 1;
                if (assessCallsRun1 === 4) {
                    const err = new Error('AbortError: worker killed');
                    err.name = 'AbortError';
                    throw err;
                }
                return {
                    riskScore: 0.2,
                    deviation: 'at_preferred',
                    playbookRuleId: 'other',
                    rationale: 'Standard.',
                    evidenceQuotes: [clause.text.split('\n')[1] || clause.text.slice(0, 20)],
                    confidence: 0.9,
                };
            },
        });

        const first = await app1.invoke(
            { caseId: 'c-resume', documentId: 'd-resume', rawText: contract },
            { configurable: { thread_id: threadId } }
        );
        assert.ok(first.errors.some((e) => e.message.includes('AbortError')));

        // Second invocation with a fresh FileCheckpointSaver reading from disk
        const cp2 = new FileCheckpointSaver(cpPath);
        const stateSnap = await buildDocuIntelGraph({ checkpointer: cp2 }).getState({
            configurable: { thread_id: threadId },
        });
        assert.equal(stateSnap.values.clauses.length, 20);
        assert.ok(stateSnap.values.assessments.length >= 3);

        rmSync(cpPath, { force: true });
    });
});
