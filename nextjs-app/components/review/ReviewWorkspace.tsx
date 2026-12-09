'use client';

import { useState } from 'react';
import { RunHeader, RunHeaderProps } from './RunHeader';
import { ClauseList, ClauseItem } from './ClauseList';
import { DocumentPane, DocumentClauseSpan } from './DocumentPane';
import { DetailPane, ClauseDetail } from './DetailPane';

export interface ReviewWorkspaceProps {
    header: RunHeaderProps;
    normalisedText: string;
    clauses: Array<ClauseItem & DocumentClauseSpan & ClauseDetail>;
    onAcceptRedline?: (clauseId: string) => void;
    onMarkReviewed?: (clauseId: string) => void;
}

export function ReviewWorkspace({
    header,
    normalisedText,
    clauses,
    onAcceptRedline,
    onMarkReviewed,
}: ReviewWorkspaceProps) {
    const [selectedId, setSelectedId] = useState<string | null>(clauses[0]?.id ?? null);
    const selectedDetail = clauses.find((c) => c.id === selectedId) ?? null;

    return (
        <div className="min-h-screen flex flex-col bg-[var(--bg)]">
            <RunHeader {...header} />
            <div className="flex-1 flex flex-col xl:flex-row min-h-0">
                <ClauseList clauses={clauses} selectedId={selectedId} onSelect={setSelectedId} />
                <DocumentPane normalisedText={normalisedText} clauses={clauses} selectedClauseId={selectedId} />
                <DetailPane
                    detail={selectedDetail}
                    onAcceptRedline={onAcceptRedline}
                    onMarkReviewed={onMarkReviewed}
                />
            </div>
        </div>
    );
}
