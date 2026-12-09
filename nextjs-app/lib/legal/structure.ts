import crypto from 'crypto';

export interface PageSpan {
    page: number;
    startOffset: number;
    endOffset: number;
}

export interface Section {
    id: string;
    heading: string;
    level: number;
    startOffset: number;
    endOffset: number;
    page: number;
    text: string;
}

/**
 * Normalise raw extracted text for consistent offset slicing:
 * - Convert CRLF / CR to LF
 * - Replace form-feed page breaks with double newline (after pageMap is built, or keep single \n)
 * - Collapse 3+ consecutive newlines to 2
 */
export function normaliseDocumentText(raw: string): string {
    return raw
        .replace(/\r\n?/g, '\n')
        .replace(/\f/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

/**
 * Build a pageMap from raw text (using form-feed `\f` page breaks when present).
 * Offsets map into `normaliseDocumentText(raw)`.
 */
export function buildPageMap(rawText: string): PageSpan[] {
    const rawPages = rawText.replace(/\r\n?/g, '\n').split('\f');
    const normalisedFull = normaliseDocumentText(rawText);

    if (rawPages.length <= 1) {
        return [{ page: 1, startOffset: 0, endOffset: normalisedFull.length }];
    }

    const pageMap: PageSpan[] = [];
    let cursor = 0;

    for (let i = 0; i < rawPages.length; i++) {
        const pageNorm = normaliseDocumentText(rawPages[i]);
        if (pageNorm.length === 0) continue;

        const foundIdx = normalisedFull.indexOf(pageNorm, cursor);
        const startOffset = foundIdx >= 0 ? foundIdx : cursor;
        const endOffset = Math.min(normalisedFull.length, startOffset + pageNorm.length);

        pageMap.push({
            page: i + 1,
            startOffset,
            endOffset,
        });
        cursor = endOffset;
    }

    if (pageMap.length === 0) {
        return [{ page: 1, startOffset: 0, endOffset: normalisedFull.length }];
    }

    return pageMap;
}

export function getPageForOffset(offset: number, pageMap: PageSpan[]): number {
    for (const span of pageMap) {
        if (offset >= span.startOffset && offset <= span.endOffset) {
            return span.page;
        }
    }
    return pageMap[pageMap.length - 1]?.page ?? 1;
}

const HEADING_PATTERNS: { regex: RegExp; level: number }[] = [
    // ARTICLE I, ARTICLE 1, SECTION 2, etc.
    { regex: /^(?:ARTICLE|SECTION)\s+(?:[IVXLCDM]+|\d+)[\s.:—–-]+(.+)$/i, level: 1 },
    // 1. Heading or 1.0 Heading
    { regex: /^(\d+(?:\.\d+)*)\.?\s+([A-Z][^\n]{2,80})$/, level: 1 },
    // ALL-CAPS heading (3 to 80 chars, at least 2 letters, no trailing period)
    { regex: /^([A-Z][A-Z0-9\s,&/()-]{2,78}[A-Z0-9)])$/, level: 1 },
];

function matchHeading(line: string): { heading: string; level: number } | null {
    const trimmed = line.trim();
    if (trimmed.length < 3 || trimmed.length > 100) return null;

    for (const { regex, level } of HEADING_PATTERNS) {
        if (regex.test(trimmed)) {
            return { heading: trimmed, level };
        }
    }
    return null;
}

export function stableId(sourceId: string, startOffset: number): string {
    return crypto
        .createHash('sha256')
        .update(`${sourceId}:${startOffset}`)
        .digest('hex')
        .slice(0, 16);
}

/**
 * Deterministic section tree detector. No LLM.
 * Produces monotonic, non-overlapping sections whose `text` equals
 * `normalisedText.slice(startOffset, endOffset)`.
 */
export function detectSections(
    normalisedText: string,
    pageMap: PageSpan[],
    sourceId: string = 'doc'
): Section[] {
    if (!normalisedText.trim()) return [];

    const lines = normalisedText.split('\n');
    const headingOffsets: { offset: number; heading: string; level: number }[] = [];

    let offset = 0;
    for (const line of lines) {
        const match = matchHeading(line);
        if (match) {
            headingOffsets.push({
                offset,
                heading: match.heading,
                level: match.level,
            });
        }
        offset += line.length + 1; // +1 for '\n'
    }

    // If no headings detected, return the whole document as one section
    if (headingOffsets.length === 0) {
        return [
            {
                id: stableId(sourceId, 0),
                heading: 'Document Body',
                level: 1,
                startOffset: 0,
                endOffset: normalisedText.length,
                page: getPageForOffset(0, pageMap),
                text: normalisedText,
            },
        ];
    }

    const rawSections: Section[] = [];

    // Include preamble if first heading doesn't start at 0
    if (headingOffsets[0].offset > 0) {
        const end = headingOffsets[0].offset;
        rawSections.push({
            id: stableId(sourceId, 0),
            heading: 'Preamble',
            level: 1,
            startOffset: 0,
            endOffset: end,
            page: getPageForOffset(0, pageMap),
            text: normalisedText.slice(0, end),
        });
    }

    for (let i = 0; i < headingOffsets.length; i++) {
        const start = headingOffsets[i].offset;
        const end = i + 1 < headingOffsets.length ? headingOffsets[i + 1].offset : normalisedText.length;
        rawSections.push({
            id: stableId(sourceId, start),
            heading: headingOffsets[i].heading,
            level: headingOffsets[i].level,
            startOffset: start,
            endOffset: end,
            page: getPageForOffset(start, pageMap),
            text: normalisedText.slice(start, end),
        });
    }

    // Merge tiny sections (< 40 chars) into their neighbour
    const merged: Section[] = [];
    for (const sec of rawSections) {
        if (sec.text.trim().length < 40 && merged.length > 0) {
            const prev = merged[merged.length - 1];
            prev.endOffset = sec.endOffset;
            prev.text = normalisedText.slice(prev.startOffset, prev.endOffset);
        } else {
            merged.push(sec);
        }
    }

    return merged;
}
