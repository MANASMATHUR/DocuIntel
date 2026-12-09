import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join } from 'path';
import { normaliseDocumentText, buildPageMap, detectSections } from '../../lib/legal/structure';
import { verifyEvidenceQuote } from '../../lib/legal/verify';

const EXPECTED_QUOTES: Record<string, string[]> = {
    'saas-msa.txt': [
        "Vendor's aggregate liability is capped at one hundred dollars ($100)",
        'without limitation or cap.',
        'ninety (90) days prior to the end of the then-current term.',
    ],
    'mutual-nda.txt': [
        'shall not solicit for employment any employee of Disclosing Party.',
    ],
    'procurement-agreement.txt': [
        "Supplier's indemnification obligations shall be unlimited",
        'ninety (90) days prior written notice.',
    ],
};

describe('Fixtures Pack Verification', () => {
    it('verifies every flagged quote in fixtures/contracts/*.txt via verifyEvidenceQuote', () => {
        for (const [file, quotes] of Object.entries(EXPECTED_QUOTES)) {
            const raw = readFileSync(join(process.cwd(), 'fixtures', 'contracts', file), 'utf-8');
            const norm = normaliseDocumentText(raw);
            const pageMap = buildPageMap(raw);
            const sections = detectSections(norm, pageMap, file);
            assert.ok(sections.length >= 4, `${file} should have >=4 sections`);

            for (const q of quotes) {
                const ev = verifyEvidenceQuote(q, norm, { startOffset: 0, endOffset: norm.length }, pageMap);
                assert.ok(ev, `Quote failed verification in ${file}: ${q}`);
            }
        }
    });

    it('contains 32 clause templates across 8 categories', () => {
        const templates = JSON.parse(
            readFileSync(join(process.cwd(), 'fixtures', 'library', 'clause-templates.json'), 'utf-8')
        ) as Array<{ category: string }>;
        assert.equal(templates.length, 32);
        const categories = new Set(templates.map((t) => t.category));
        assert.equal(categories.size, 8);
    });
});
