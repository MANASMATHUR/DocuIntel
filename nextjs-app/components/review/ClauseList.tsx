'use client';

import { useState, useEffect } from 'react';
import { SeverityBadge, BadgeVariant } from '../SeverityBadge';

export interface ClauseItem {
    id: string;
    type: string;
    heading: string;
    severity: BadgeVariant;
    riskScore: number;
}

interface ClauseListProps {
    clauses: ClauseItem[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}

export function ClauseList({ clauses, selectedId, onSelect }: ClauseListProps) {
    const [filter, setFilter] = useState<'all' | 'critical' | 'high'>('all');

    const filtered = clauses.filter((c) => {
        if (filter === 'critical') return c.severity === 'critical';
        if (filter === 'high') return c.severity === 'high';
        return true;
    });

    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
            if (e.key !== 'j' && e.key !== 'k') return;
            if (filtered.length === 0) return;
            const idx = filtered.findIndex((c) => c.id === selectedId);
            const nextIdx =
                e.key === 'j'
                    ? Math.min(filtered.length - 1, idx + 1)
                    : Math.max(0, idx <= 0 ? 0 : idx - 1);
            onSelect(filtered[nextIdx].id);
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [filtered, selectedId, onSelect]);

    return (
        <aside aria-label="Clauses" className="w-full xl:w-[280px] shrink-0 border-b xl:border-b-0 xl:border-r border-[var(--border)] bg-[var(--bg-surface)] flex flex-col">
            <div className="p-3 border-b border-[var(--border)] flex items-center gap-1.5 flex-wrap">
                <span className="type-caption text-[var(--text-secondary)] mr-auto">Clauses ({clauses.length})</span>
                {(['all', 'critical', 'high'] as const).map((f) => (
                    <button
                        key={f}
                        type="button"
                        onClick={() => setFilter(f)}
                        className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                            filter === f
                                ? 'bg-[var(--primary)] text-[var(--text-inverse)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                    >
                        {f}
                    </button>
                ))}
            </div>

            <ul className="divide-y divide-[var(--border)] overflow-y-auto max-h-[220px] xl:max-h-[calc(100vh-180px)]">
                {filtered.map((c) => {
                    const active = c.id === selectedId;
                    return (
                        <li key={c.id}>
                            <button
                                type="button"
                                onClick={() => onSelect(c.id)}
                                className={`w-full text-left px-3 py-2.5 transition-colors ${
                                    active ? 'bg-[#c0783018] border-l-2 border-[var(--accent)]' : 'hover:bg-[var(--bg-hover)]'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <SeverityBadge variant={c.severity} />
                                    <span className="type-mono text-[var(--text-secondary)] tabular-nums">
                                        {c.riskScore.toFixed(2)}
                                    </span>
                                </div>
                                <p className="type-ui text-[var(--text)] mt-1 truncate">{c.heading}</p>
                                <p className="type-caption text-[var(--text-dim)] mt-0.5">{c.type}</p>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </aside>
    );
}
