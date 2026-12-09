'use client';

import { diffWords } from 'diff';
import { SeverityBadge, BadgeVariant } from '../SeverityBadge';

export interface ClauseDetail {
    id: string;
    heading: string;
    type: string;
    severity: BadgeVariant;
    riskScore: number;
    deviation: string;
    playbookRuleId: string;
    rationale: string;
    evidenceQuotes: string[];
    unverified?: boolean;
    redline?: {
        originalQuote: string;
        proposedText: string;
        rationale: string;
    };
}

interface DetailPaneProps {
    detail: ClauseDetail | null;
    onAcceptRedline?: (clauseId: string) => void;
    onMarkReviewed?: (clauseId: string) => void;
}

export function DetailPane({ detail, onAcceptRedline, onMarkReviewed }: DetailPaneProps) {
    if (!detail) {
        return (
            <aside aria-label="Clause detail" className="w-full xl:w-[380px] shrink-0 border-t xl:border-t-0 xl:border-l border-[var(--border)] bg-[var(--bg-surface)] p-6">
                <p className="type-ui text-[var(--text-secondary)]">Select a clause to inspect its risk assessment and redline.</p>
            </aside>
        );
    }

    const diffParts = detail.redline
        ? diffWords(detail.redline.originalQuote, detail.redline.proposedText)
        : [];

    return (
        <aside aria-label="Clause detail" className="w-full xl:w-[380px] shrink-0 border-t xl:border-t-0 xl:border-l border-[var(--border)] bg-[var(--bg-surface)] p-5 overflow-y-auto max-h-[calc(100vh-140px)] space-y-5">
            <div>
                <div className="flex items-center justify-between gap-2">
                    <SeverityBadge variant={detail.severity} />
                    <SeverityBadge variant={detail.unverified ? 'unverified' : 'verified'} />
                </div>
                <h2 className="type-h2 text-[var(--text)] mt-2">{detail.heading}</h2>
                <p className="type-mono text-[var(--text-secondary)] mt-1 tabular-nums">
                    Score {detail.riskScore.toFixed(2)} · {detail.deviation} · rule:{detail.playbookRuleId}
                </p>
            </div>

            <div>
                <h3 className="type-caption text-[var(--text-secondary)] mb-1">Rationale</h3>
                <p className="type-ui text-[var(--text)]">{detail.rationale}</p>
            </div>

            <div>
                <h3 className="type-caption text-[var(--text-secondary)] mb-1">Evidence quotes</h3>
                <ul className="space-y-1.5">
                    {detail.evidenceQuotes.map((q, i) => (
                        <li key={i} className="type-mono p-2 rounded-[4px] bg-[var(--bg-subtle)] text-[var(--text)] border-l-2 border-[var(--accent)]">
                            &ldquo;{q}&rdquo;
                        </li>
                    ))}
                </ul>
            </div>

            {detail.redline && (
                <div>
                    <h3 className="type-caption text-[var(--text-secondary)] mb-2">Proposed redline</h3>
                    <div className="p-3 rounded-[4px] border border-[var(--border)] bg-[var(--bg)] type-ui leading-relaxed">
                        {diffParts.map((part, i) => (
                            <span
                                key={i}
                                className={
                                    part.added
                                        ? 'bg-[#2d6a4f22] text-[#2d6a4f] underline'
                                        : part.removed
                                        ? 'bg-[#9b222622] text-[#9b2226] line-through'
                                        : ''
                                }
                            >
                                {part.value}
                            </span>
                        ))}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => onAcceptRedline?.(detail.id)}
                            className="px-3 py-1.5 rounded-[4px] bg-[var(--primary)] text-[var(--text-inverse)] type-ui hover:opacity-90"
                        >
                            Accept redline
                        </button>
                        <button
                            type="button"
                            onClick={() => onMarkReviewed?.(detail.id)}
                            className="px-3 py-1.5 rounded-[4px] border border-[var(--border-strong)] type-ui hover:bg-[var(--bg-hover)]"
                        >
                            Mark reviewed
                        </button>
                    </div>
                </div>
            )}
        </aside>
    );
}
