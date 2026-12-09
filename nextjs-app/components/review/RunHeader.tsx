'use client';

import { useState } from 'react';
import { Download, Send, AlertTriangle } from 'lucide-react';

export interface RunHeaderProps {
    title: string;
    pages: number;
    counts: { critical: number; high: number; medium: number; low: number };
    coverage: { clausesFound: number; clausesAssessed: number; unverified: number };
    producer: string;
    degradedSummary?: string;
    durationLabel: string;
    costUsd: number;
    onExport: () => void;
    onSendForSignature: () => void;
}

export function RunHeader({
    title,
    pages,
    counts,
    coverage,
    producer,
    degradedSummary,
    durationLabel,
    costUsd,
    onExport,
    onSendForSignature,
}: RunHeaderProps) {
    const [showDegraded, setShowDegraded] = useState(false);
    const total = Math.max(1, counts.critical + counts.high + counts.medium + counts.low);

    return (
        <header className="sticky top-0 z-20 bg-[var(--bg-surface)] border-b border-[var(--border)] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                        <h1 className="type-h1 text-[var(--text)] truncate">{title}</h1>
                        <span className="type-ui text-[var(--text-secondary)] tabular-nums">
                            {pages} pages · {coverage.clausesFound} clauses
                        </span>
                    </div>
                    <p className="type-caption text-[var(--text-secondary)] mt-1 tabular-nums">
                        {coverage.clausesAssessed} of {coverage.clausesFound} clauses assessed · {coverage.unverified} unverified · measured on this run
                    </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                    {degradedSummary ? (
                        <button
                            type="button"
                            onClick={() => setShowDegraded((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#bb6b0018] text-[#bb6b00] border border-[#bb6b0044]"
                        >
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Degraded ({producer})</span>
                        </button>
                    ) : (
                        <span className="type-mono px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                            {producer}
                        </span>
                    )}

                    <span className="type-ui text-[var(--text-secondary)] tabular-nums">
                        {durationLabel} · ${costUsd.toFixed(4)}
                    </span>

                    <button
                        type="button"
                        onClick={onExport}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] type-ui hover:bg-[var(--bg-hover)]"
                    >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Export report</span>
                    </button>

                    <button
                        type="button"
                        onClick={onSendForSignature}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[var(--primary)] text-[var(--text-inverse)] type-ui hover:opacity-90"
                    >
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>Send for signature</span>
                    </button>
                </div>
            </div>

            {showDegraded && degradedSummary && (
                <div className="mt-2 px-3 py-2 rounded-[4px] bg-[#bb6b0014] border border-[#bb6b0033] text-sm text-[var(--text)]">
                    {degradedSummary}
                </div>
            )}

            <div className="mt-3 flex h-2 w-full rounded-full overflow-hidden bg-[var(--bg-subtle)]" aria-label="Severity distribution">
                {counts.critical > 0 && (
                    <div style={{ width: `${(counts.critical / total) * 100}%`, backgroundColor: '#9b2226' }} title={`Critical: ${counts.critical}`} />
                )}
                {counts.high > 0 && (
                    <div style={{ width: `${(counts.high / total) * 100}%`, backgroundColor: '#bb6b00' }} title={`High: ${counts.high}`} />
                )}
                {counts.medium > 0 && (
                    <div style={{ width: `${(counts.medium / total) * 100}%`, backgroundColor: '#8a6d1f' }} title={`Medium: ${counts.medium}`} />
                )}
                {counts.low > 0 && (
                    <div style={{ width: `${(counts.low / total) * 100}%`, backgroundColor: '#6B7280' }} title={`Low: ${counts.low}`} />
                )}
            </div>
        </header>
    );
}
