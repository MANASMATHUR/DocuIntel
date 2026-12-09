import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { deriveSeverity, CLAUSE_TYPES, AssessmentLLMOutputSchema } from '../taxonomy';
import { normaliseDocumentText, buildPageMap, detectSections } from '../structure';
import { verifyEvidenceQuote, validateSegmentSpans } from '../verify';

describe('Phase 1: Taxonomy & Severity', () => {
    it('derives severity purely from riskScore', () => {
        assert.equal(deriveSeverity(0.0), 'low');
        assert.equal(deriveSeverity(0.29), 'low');
        assert.equal(deriveSeverity(0.3), 'medium');
        assert.equal(deriveSeverity(0.59), 'medium');
        assert.equal(deriveSeverity(0.6), 'high');
        assert.equal(deriveSeverity(0.79), 'high');
        assert.equal(deriveSeverity(0.8), 'critical');
        assert.equal(deriveSeverity(1.0), 'critical');
        assert.equal(deriveSeverity(-0.5), 'low');
        assert.equal(deriveSeverity(1.5), 'critical');
    });

    it('includes expected clause types', () => {
        assert.ok(CLAUSE_TYPES.includes('indemnity'));
        assert.ok(CLAUSE_TYPES.includes('limitation_of_liability'));
        assert.ok(CLAUSE_TYPES.includes('data_protection'));
    });

    it('validates AssessmentLLMOutputSchema', () => {
        const valid = AssessmentLLMOutputSchema.safeParse({
            riskScore: 0.75,
            deviation: 'beyond_fallback',
            playbookRuleId: 'limitation_of_liability',
            rationale: 'Cap exceeds 24 months.',
            evidenceQuotes: ['Liability shall not exceed 36 months of fees.'],
            confidence: 0.9,
        });
        assert.equal(valid.success, true);

        const invalid = AssessmentLLMOutputSchema.safeParse({
            riskScore: 1.5,
            deviation: 'beyond_fallback',
            playbookRuleId: 'limitation_of_liability',
            rationale: 'Bad score',
            evidenceQuotes: [],
            confidence: 0.9,
        });
        assert.equal(invalid.success, false);
    });
});

describe('Phase 1: Structure & PageMap', () => {
    it('builds pageMap and detects sections with exact slice offsets', () => {
        const raw = [
            'MASTER SERVICES AGREEMENT\n\n1. Definitions\n"Services" means the software services provided by Vendor.\n\n2. Limitation of Liability\nIn no event shall Vendor be liable for indirect damages.',
            '3. Termination\nEither party may terminate this Agreement upon thirty (30) days written notice.\n\nCONFIDENTIALITY\nEach party agrees to keep Confidential Information secret.',
        ].join('\f');

        const normalised = normaliseDocumentText(raw);
        const pageMap = buildPageMap(raw);
        assert.equal(pageMap.length, 2);
        assert.equal(pageMap[0].page, 1);
        assert.equal(pageMap[1].page, 2);

        const sections = detectSections(normalised, pageMap, 'test-doc');
        assert.ok(sections.length >= 4);

        for (const sec of sections) {
            assert.equal(sec.text, normalised.slice(sec.startOffset, sec.endOffset));
            assert.ok(sec.startOffset < sec.endOffset);
            assert.ok(sec.page >= 1 && sec.page <= 2);
        }
    });
});

describe('Phase 1: Verbatim Evidence & Span Validation', () => {
    it('verifies exact and whitespace/smart-quote normalised quotes', () => {
        const raw = '1. Indemnity\nVendor shall\n  indemnify “Customer” against all claims.';
        const norm = normaliseDocumentText(raw);
        const pageMap = buildPageMap(raw);
        const range = { startOffset: 0, endOffset: norm.length };

        const exact = verifyEvidenceQuote('Vendor shall', norm, range, pageMap);
        assert.ok(exact);
        assert.equal(norm.slice(exact.startOffset, exact.endOffset), 'Vendor shall');

        const normalisedMatch = verifyEvidenceQuote(
            'Vendor shall indemnify "Customer" against all claims.',
            norm,
            range,
            pageMap
        );
        assert.ok(normalisedMatch);
        assert.equal(normalisedMatch.page, 1);

        const mismatch = verifyEvidenceQuote('unlimited liability cap', norm, range, pageMap);
        assert.equal(mismatch, null);
    });

    it('validates monotonic non-overlapping spans', () => {
        assert.equal(validateSegmentSpans([{ startOffset: 0, endOffset: 50 }, { startOffset: 50, endOffset: 100 }], 100), true);
        assert.equal(validateSegmentSpans([{ startOffset: 0, endOffset: 60 }, { startOffset: 50, endOffset: 100 }], 100), false);
        assert.equal(validateSegmentSpans([{ startOffset: 0, endOffset: 120 }], 100), false);
        assert.equal(validateSegmentSpans([], 100), false);
    });
});
