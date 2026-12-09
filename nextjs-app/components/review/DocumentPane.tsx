'use client';

import { useEffect, useRef } from 'react';

export interface DocumentClauseSpan {
    id: string;
    startOffset: number;
    endOffset: number;
    evidenceOffsets: Array<{ startOffset: number; endOffset: number }>;
}

interface DocumentPaneProps {
    normalisedText: string;
    clauses: DocumentClauseSpan[];
    selectedClauseId: string | null;
}

export function DocumentPane({ normalisedText, clauses, selectedClauseId }: DocumentPaneProps) {
    const selectedRef = useRef<HTMLSpanElement | null>(null);

    useEffect(() => {
        if (selectedRef.current) {
            selectedRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [selectedClauseId]);

    const selected = clauses.find((c) => c.id === selectedClauseId);
    if (!selected) {
        return (
            <section aria-label="Document" className="flex-1 min-w-0 p-6 overflow-y-auto bg-[var(--bg)]">
                <pre className="type-body whitespace-pre-wrap font-sans text-[var(--text)]">{normalisedText}</pre>
            </section>
        );
    }

    const before = normalisedText.slice(0, selected.startOffset);
    const activeText = normalisedText.slice(selected.startOffset, selected.endOffset);
    const after = normalisedText.slice(selected.endOffset);

    return (
        <section aria-label="Document" className="flex-1 min-w-0 p-6 overflow-y-auto max-h-[calc(100vh-140px)] bg-[var(--bg)]">
            <div className="max-w-3xl mx-auto bg-[var(--bg-surface)] border border-[var(--border)] rounded-[6px] p-6 type-body whitespace-pre-wrap text-[var(--text)]">
                <span>{before}</span>
                <span
                    ref={selectedRef}
                    className="bg-[#c078301a] border-b border-dotted border-[var(--accent)] px-0.5 rounded-[2px]"
                >
                    {activeText}
                </span>
                <span>{after}</span>
            </div>
        </section>
    );
}
