import { z } from 'zod';
import { ClauseType, SeveritySchema } from './taxonomy';

export const PlaybookEntrySchema = z.object({
    preferred: z.string().min(1),
    fallback: z.array(z.string().min(1)),
    red_line: z.string().min(1),
    indicators: z.array(z.string().min(1)),
    severity_floor: SeveritySchema,
});

export type PlaybookEntry = z.infer<typeof PlaybookEntrySchema>;

export const DEFAULT_PLAYBOOK: Partial<Record<ClauseType, PlaybookEntry>> = {
    limitation_of_liability: {
        preferred: 'Liability capped at 12 months of fees paid, excluding gross negligence and willful misconduct.',
        fallback: ['Cap at 24 months of fees.', 'Cap at a fixed amount >= contract value.'],
        red_line: 'Unlimited liability, or a cap that excludes the customer direct damages.',
        indicators: ['unlimited', 'without limitation', 'consequential damages', 'in no event'],
        severity_floor: 'medium',
    },
    indemnity: {
        preferred: 'Mutual indemnification for third-party IP infringement and bodily injury/property damage, capped at liability cap.',
        fallback: ['Uncapped IP indemnity only; all other claims capped at 24 months of fees.'],
        red_line: 'One-sided uncapped indemnity for any breach or third-party claim.',
        indicators: ['indemnify', 'hold harmless', 'defend', 'unlimited'],
        severity_floor: 'medium',
    },
    termination: {
        preferred: 'Termination for convenience on 30 days written notice; termination for cause on 30 days cure period.',
        fallback: ['Termination for convenience on 60 days notice; 15 days cure period for cause.'],
        red_line: 'No termination for convenience with automatic multi-year lock-in.',
        indicators: ['terminate', 'written notice', 'cure period', 'for cause'],
        severity_floor: 'low',
    },
    auto_renewal: {
        preferred: 'No automatic renewal; renewal requires written mutual agreement.',
        fallback: ['Annual auto-renewal with at least 30 days opt-out notice prior to renewal.'],
        red_line: 'Silent auto-renewal for >1 year with >60 days notice window.',
        indicators: ['automatically renew', 'successive', 'opt-out', 'prior written notice'],
        severity_floor: 'medium',
    },
    data_protection: {
        preferred: 'GDPR/CCPA compliant DPA with 24-hour breach notification and no secondary use of customer data.',
        fallback: ['48-hour breach notification; aggregated/anonymized telemetry only.'],
        red_line: 'Vendor may sell, train AI models on, or share raw customer data with third parties.',
        indicators: ['personal data', 'breach', 'subprocessor', 'DPA', 'GDPR'],
        severity_floor: 'high',
    },
};

export function getPlaybookEntry(type: ClauseType): PlaybookEntry | undefined {
    return DEFAULT_PLAYBOOK[type];
}
