'use client';

import { AlertOctagon, AlertTriangle, Diamond, Circle, Check, AlertCircle } from 'lucide-react';

export type BadgeVariant = 'critical' | 'high' | 'medium' | 'low' | 'verified' | 'unverified';

const CONFIG: Record<BadgeVariant, { label: string; color: string; bg: string; Icon: typeof Circle }> = {
    critical: { label: 'Critical', color: '#9b2226', bg: '#9b222614', Icon: AlertOctagon },
    high: { label: 'High', color: '#bb6b00', bg: '#bb6b0014', Icon: AlertTriangle },
    medium: { label: 'Medium', color: '#8a6d1f', bg: '#8a6d1f14', Icon: Diamond },
    low: { label: 'Low', color: '#6B7280', bg: '#6B728014', Icon: Circle },
    verified: { label: 'Verified', color: '#2d6a4f', bg: '#2d6a4f14', Icon: Check },
    unverified: { label: 'Unverified', color: '#9b2226', bg: '#9b222614', Icon: AlertCircle },
};

export function SeverityBadge({ variant, className = '' }: { variant: BadgeVariant; className?: string }) {
    const { label, color, bg, Icon } = CONFIG[variant];
    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${className}`}
            style={{ color, backgroundColor: bg, border: `1px solid ${color}33` }}
        >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
        </span>
    );
}
