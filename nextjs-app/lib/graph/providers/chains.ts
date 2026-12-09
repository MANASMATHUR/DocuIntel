import { z } from 'zod';
import { Runnable } from '@langchain/core/runnables';
import { AIMessage } from '@langchain/core/messages';
import { ModelSlot, Producer, ProviderId, TaskName, producerOf } from './models';

export class NoProviderAvailableError extends Error {
    constructor(task: TaskName) {
        super(`No healthy provider available for task "${task}"`);
        this.name = 'NoProviderAvailableError';
    }
}

export class ExportBlockedLowConfidenceError extends Error {
    constructor(fallbackRatio: number) {
        super(`Export blocked: ${Math.round(fallbackRatio * 100)}% of assessments came from a fallback (>40% threshold). Reviewer acknowledgement required.`);
        this.name = 'ExportBlockedLowConfidenceError';
    }
}

interface BreakerState {
    failures: number;
    openUntil: number;
}

export class ProviderCircuitBreaker {
    private states = new Map<ProviderId, BreakerState>();
    constructor(
        private readonly threshold = 3,
        private readonly cooldownMs = 60_000
    ) {}

    isOpen(id: ProviderId, now = Date.now()): boolean {
        const state = this.states.get(id);
        if (!state) return false;
        if (now > state.openUntil) {
            // Half-open: allow next attempt
            return false;
        }
        return state.failures >= this.threshold;
    }

    recordFailure(id: ProviderId, now = Date.now()): void {
        const state = this.states.get(id) ?? { failures: 0, openUntil: 0 };
        state.failures += 1;
        if (state.failures >= this.threshold) {
            state.openUntil = now + this.cooldownMs;
        }
        this.states.set(id, state);
    }

    recordSuccess(id: ProviderId): void {
        this.states.delete(id);
    }
}

export function extractRetryAfterMs(err: unknown): number | null {
    const anyErr = err as { headers?: Record<string, string>; response?: { headers?: Record<string, string> } };
    const headers = anyErr?.headers ?? anyErr?.response?.headers;
    if (!headers) return null;
    const raw = headers['retry-after'] ?? headers['Retry-After'];
    if (!raw) return null;
    const seconds = Number(raw);
    if (!Number.isNaN(seconds) && seconds >= 0) {
        return seconds * 1000;
    }
    return null;
}

export type SleepFn = (ms: number) => Promise<void>;
const defaultSleep: SleepFn = (ms) => new Promise((r) => setTimeout(r, ms));

export function structuredWithRetry<T extends z.ZodTypeAny>(
    slot: ModelSlot,
    schema: T,
    name: TaskName,
    breaker: ProviderCircuitBreaker,
    sleepFn: SleepFn = defaultSleep
): Runnable {
    const structured = slot.model.withStructuredOutput(schema, {
        name,
        includeRaw: true,
        method: 'jsonSchema',
    });

    return structured.withRetry({
        stopAfterAttempt: 3,
        onFailedAttempt: async (err: unknown) => {
            breaker.recordFailure(slot.id);
            const retryAfter = extractRetryAfterMs(err);
            const delayMs = retryAfter ?? 500 + Math.floor(Math.random() * 250);
            await sleepFn(delayMs);
        },
    });
}

export function chainFor<T extends z.ZodTypeAny>(
    task: TaskName,
    slots: ModelSlot[],
    schema: T,
    breaker: ProviderCircuitBreaker,
    sleepFn: SleepFn = defaultSleep
): Runnable {
    const eligible = slots.filter(
        (s) => s.supportsTasks.includes(task) && !breaker.isOpen(s.id)
    );

    if (eligible.length === 0) {
        throw new NoProviderAvailableError(task);
    }

    const [primary, ...fallbacks] = eligible.map((s) =>
        structuredWithRetry(s, schema, task, breaker, sleepFn)
    );

    if (fallbacks.length === 0) {
        return primary;
    }

    return primary.withFallbacks(fallbacks);
}

export interface ProviderSwitch {
    task: TaskName;
    clauseId: string;
    from: ProviderId | 'unknown';
    to: ProviderId | 'unknown';
}

export function attributeResult<T>(
    result: { raw: AIMessage; parsed: T },
    slots: ModelSlot[],
    breaker: ProviderCircuitBreaker
): { parsed: T; producer: Producer } {
    const producer = producerOf(result.raw, slots);
    if (producer.provider !== 'unknown') {
        breaker.recordSuccess(producer.provider);
    }
    return { parsed: result.parsed, producer };
}

export function computeDegradedMeta(assessments: Array<{ producer?: Producer }>) {
    if (assessments.length === 0) {
        return { degraded: false, lowConfidence: false, fallbackRatio: 0, summary: '' };
    }
    const fallbackItems = assessments.filter((a) => a.producer?.degraded);
    const fallbackRatio = fallbackItems.length / assessments.length;
    const lowConfidence = fallbackRatio > 0.4;
    const providers = Array.from(new Set(fallbackItems.map((a) => a.producer?.provider ?? 'unknown'))).join(', ');
    const summary =
        fallbackItems.length > 0
            ? `${fallbackItems.length} of ${assessments.length} clauses assessed by ${providers} (openai unavailable)`
            : '';

    return {
        degraded: fallbackItems.length > 0,
        lowConfidence,
        fallbackRatio,
        summary,
    };
}

export function assertExportAllowed(assessments: Array<{ producer?: Producer }>, acknowledged: boolean): void {
    const meta = computeDegradedMeta(assessments);
    if (meta.lowConfidence && !acknowledged) {
        throw new ExportBlockedLowConfidenceError(meta.fallbackRatio);
    }
}
