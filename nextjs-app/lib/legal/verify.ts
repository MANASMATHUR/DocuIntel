import { Evidence } from './taxonomy';
import { getPageForOffset, PageSpan } from './structure';

/**
 * Normalise whitespace and quote/dash characters for verbatim matching.
 */
export function normaliseForMatch(text: string): string {
    return text
        .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
        .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Verify that `quote` appears verbatim (after whitespace/quote normalisation)
 * inside `normalisedText` within `clauseRange`.
 * Returns `Evidence` with exact offsets into `normalisedText`, or `null` on mismatch.
 */
export function verifyEvidenceQuote(
    quote: string,
    normalisedText: string,
    clauseRange: { startOffset: number; endOffset: number },
    pageMap: PageSpan[]
): Evidence | null {
    const trimmedQuote = quote.trim();
    if (!trimmedQuote) return null;

    const slice = normalisedText.slice(clauseRange.startOffset, clauseRange.endOffset);

    // 1. Exact substring match first
    const exactIdx = slice.indexOf(trimmedQuote);
    if (exactIdx !== -1) {
        const startOffset = clauseRange.startOffset + exactIdx;
        const endOffset = startOffset + trimmedQuote.length;
        return {
            quote: trimmedQuote,
            startOffset,
            endOffset,
            page: getPageForOffset(startOffset, pageMap),
        };
    }

    // 2. Normalised match (whitespace + smart quotes/dashes)
    const normQuote = normaliseForMatch(trimmedQuote);
    if (!normQuote) return null;

    // Build a mapping from normalised slice indices back to original slice indices
    const normChars: string[] = [];
    const origIndices: number[] = [];
    let inSpace = false;

    for (let i = 0; i < slice.length; i++) {
        let ch = slice[i];
        if (ch === '\u201C' || ch === '\u201D' || ch === '\u201E' || ch === '\u201F') ch = '"';
        else if (ch === '\u2018' || ch === '\u2019' || ch === '\u201A' || ch === '\u201B') ch = "'";
        else if (ch === '\u2013' || ch === '\u2014') ch = '-';

        if (/\s/.test(ch)) {
            if (normChars.length > 0 && !inSpace) {
                normChars.push(' ');
                origIndices.push(i);
                inSpace = true;
            }
        } else {
            normChars.push(ch);
            origIndices.push(i);
            inSpace = false;
        }
    }

    const normSlice = normChars.join('').trimEnd();
    const normIdx = normSlice.indexOf(normQuote);
    if (normIdx === -1) return null;

    const startOffset = clauseRange.startOffset + origIndices[normIdx];
    const lastNormIdx = normIdx + normQuote.length - 1;
    const endOffset = clauseRange.startOffset + origIndices[lastNormIdx] + 1;

    return {
        quote: normalisedText.slice(startOffset, endOffset),
        startOffset,
        endOffset,
        page: getPageForOffset(startOffset, pageMap),
    };
}

/**
 * Validate that segment spans are monotonic, non-overlapping, and within [0, docLength].
 */
export function validateSegmentSpans(
    spans: Array<{ startOffset: number; endOffset: number }>,
    docLength: number
): boolean {
    if (spans.length === 0) return false;
    let prevEnd = 0;
    for (const span of spans) {
        if (span.startOffset < prevEnd) return false;
        if (span.endOffset <= span.startOffset) return false;
        if (span.endOffset > docLength) return false;
        prevEnd = span.endOffset;
    }
    return true;
}
