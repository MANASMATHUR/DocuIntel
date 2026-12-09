import { buildDocuIntelGraph } from '../lib/graph/workflow';
import { ClauseType } from '../lib/legal/taxonomy';

type EvalMode = 'fixture' | 'live';

interface EvalFixture {
    id: string;
    rawText: string;
    expectedTypes: Record<string, ClauseType>;
}

const FIXTURES: EvalFixture[] = [
    {
        id: 'fixture-msa-1',
        rawText: [
            '1. Limitation of Liability\nVendor liability is unlimited and shall not be capped under any circumstances.',
            '2. Termination\nEither party may terminate this Agreement upon thirty (30) days written notice.',
        ].join('\n\n'),
        expectedTypes: {
            '1. Limitation of Liability': 'limitation_of_liability',
            '2. Termination': 'termination',
        },
    },
    {
        id: 'fixture-dpa-2',
        rawText: [
            '1. Data Protection\nVendor shall notify Customer within 24 hours of any personal data breach.',
            '2. Indemnity\nVendor shall indemnify and hold harmless Customer from all third-party IP claims.',
        ].join('\n\n'),
        expectedTypes: {
            '1. Data Protection': 'data_protection',
            '2. Indemnity': 'indemnity',
        },
    },
];

function parseArgs(argv: string[]): { mode: EvalMode } {
    const modeIdx = argv.indexOf('--mode');
    if (modeIdx === -1 || !argv[modeIdx + 1]) {
        throw new Error('Missing required flag: --mode <fixture|live>');
    }
    const mode = argv[modeIdx + 1];
    if (mode !== 'fixture' && mode !== 'live') {
        throw new Error(`Invalid --mode "${mode}". Must be "fixture" or "live".`);
    }
    return { mode };
}

async function runFixtureMode() {
    const start = Date.now();
    let passedFixtures = 0;

    for (const fixture of FIXTURES) {
        const app = buildDocuIntelGraph({
            classifyBatch: async (clauses) => {
                const map: Record<string, ClauseType> = {};
                for (const c of clauses) {
                    map[c.id] = fixture.expectedTypes[c.heading] ?? 'other';
                }
                return map;
            },
            assessClause: async (clause) => {
                const firstSentence = clause.text.split('\n')[1] || clause.text.slice(0, 40);
                const isRisky = clause.type === 'limitation_of_liability';
                return {
                    riskScore: isRisky ? 0.9 : 0.2,
                    deviation: isRisky ? 'red_line' : 'at_preferred',
                    playbookRuleId: clause.type,
                    rationale: `Evaluated ${clause.type} against playbook.`,
                    evidenceQuotes: [firstSentence],
                    confidence: 0.95,
                };
            },
            redlineClause: async (clause) => {
                const firstSentence = clause.text.split('\n')[1] || clause.text.slice(0, 40);
                return {
                    originalQuote: firstSentence,
                    proposedText: 'Vendor liability shall be capped at 12 months of fees.',
                    ruleId: clause.type,
                    rationale: 'Cap liability at 12 months of fees.',
                    riskIfAccepted: 'Uncapped financial exposure.',
                };
            },
        });

        const result = await app.invoke(
            { caseId: fixture.id, documentId: fixture.id, rawText: fixture.rawText },
            { configurable: { thread_id: `fixture-${fixture.id}` } }
        );

        if (
            result.errors.length === 0 &&
            result.clauses.length === Object.keys(fixture.expectedTypes).length &&
            result.assessments.length === result.clauses.length
        ) {
            passedFixtures += 1;
        }
    }

    const report = {
        mode: 'fixture' as const,
        evalRunId: `fixture-${Date.now()}`,
        fixtures: FIXTURES.length,
        fixturePassRate: FIXTURES.length > 0 ? passedFixtures / FIXTURES.length : 0,
        modelCallCount: 0,
        latencyMs: Date.now() - start,
    };

    console.log(JSON.stringify(report, null, 2));
}

async function runLiveMode() {
    if (!process.env.OPENAI_API_KEY) {
        console.error('ERROR: no API key (OPENAI_API_KEY is not set). Cannot run --mode live.');
        process.exit(1);
    }

    const start = Date.now();
    let totalQuotes = 0;
    let verifiedQuotes = 0;
    let totalRedlines = 0;
    let validRedlines = 0;
    let completedRuns = 0;
    let modelCallCount = 0;
    let totalTokens = 0;

    for (const fixture of FIXTURES) {
        const app = buildDocuIntelGraph();
        const result = await app.invoke(
            { caseId: fixture.id, documentId: fixture.id, rawText: fixture.rawText },
            { configurable: { thread_id: `live-${fixture.id}-${Date.now()}` } }
        );

        if (result.errors.length === 0) completedRuns += 1;
        totalTokens += result.usage.totalTokens;
        // Each clause triggers at least classify + assess; plus redline for high/critical
        modelCallCount += result.assessments.length + result.redlines.length + (result.clauses.length > 0 ? 1 : 0);

        for (const a of result.assessments) {
            totalQuotes += 1;
            if (!a.unverified && a.evidence.length > 0) verifiedQuotes += 1;
        }
        for (const r of result.redlines) {
            totalRedlines += 1;
            if (r.verified) validRedlines += 1;
        }
    }

    if (modelCallCount === 0) {
        console.error('ERROR: modelCallCount is 0 in --mode live.');
        process.exit(1);
    }
    if (totalQuotes === 0) {
        console.error('ERROR: no evidence quotes produced in --mode live.');
        process.exit(1);
    }

    const citationFaithfulness = verifiedQuotes / totalQuotes;
    const redlineValidity = totalRedlines > 0 ? validRedlines / totalRedlines : 0;
    const runReliability = completedRuns / FIXTURES.length;

    const report = {
        mode: 'live' as const,
        evalRunId: `eval-${Date.now()}`,
        fixtures: FIXTURES.length,
        modelCallCount,
        totalTokens,
        citationFaithfulness,
        redlineValidity,
        runReliability,
        latencyMs: Date.now() - start,
    };

    console.log(JSON.stringify(report, null, 2));

    if (citationFaithfulness < 0.98) {
        console.error(`FAIL: citationFaithfulness ${citationFaithfulness} < 0.98`);
        process.exit(1);
    }
    if (totalRedlines > 0 && redlineValidity < 0.95) {
        console.error(`FAIL: redlineValidity ${redlineValidity} < 0.95`);
        process.exit(1);
    }
}

async function main() {
    const { mode } = parseArgs(process.argv.slice(2));
    if (mode === 'fixture') {
        await runFixtureMode();
    } else {
        await runLiveMode();
    }
}

main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
});
