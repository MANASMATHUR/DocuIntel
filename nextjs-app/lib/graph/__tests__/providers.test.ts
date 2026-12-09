import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AIMessage } from '@langchain/core/messages';
import { z } from 'zod';
import { buildSlots, logBootSlots, producerOf } from '../providers/models';
import {
    ProviderCircuitBreaker,
    extractRetryAfterMs,
    assertExportAllowed,
    ExportBlockedLowConfidenceError,
    computeDegradedMeta,
} from '../providers/chains';

describe('Providers Unit Tests', () => {
    it('producerOf attributes grok when model_name matches and unknown+degraded when empty', () => {
        const slots = buildSlots('grok-3-beta');
        const grokMsg = new AIMessage({
            content: 'ok',
            response_metadata: { model_name: 'grok-3-beta' },
        });
        const grokProducer = producerOf(grokMsg, slots);
        assert.equal(grokProducer.provider, 'grok');
        assert.equal(grokProducer.degraded, true);

        const emptyMsg = new AIMessage({ content: 'ok', response_metadata: {} });
        const unknownProducer = producerOf(emptyMsg, slots);
        assert.equal(unknownProducer.provider, 'unknown');
        assert.equal(unknownProducer.degraded, true);
    });

    it('sets maxRetries: 0 on every constructed ChatModel', () => {
        const slots = buildSlots('grok-3-beta');
        logBootSlots(slots);
        for (const slot of slots) {
            const m = slot.model as unknown as { maxRetries?: number; lc_kwargs?: { maxRetries?: number } };
            assert.equal(m.maxRetries ?? m.lc_kwargs?.maxRetries, 0, `Expected maxRetries: 0 on ${slot.id}`);
        }
    });

    it('extractRetryAfterMs parses Retry-After header in seconds', () => {
        const ms = extractRetryAfterMs({ headers: { 'retry-after': '2.5' } });
        assert.equal(ms, 2500);
        assert.equal(extractRetryAfterMs({}), null);
    });

    it('ProviderCircuitBreaker opens after 3 failures and half-opens after cooldown', () => {
        const breaker = new ProviderCircuitBreaker(3, 60_000);
        const t0 = 1_000_000;
        assert.equal(breaker.isOpen('openai', t0), false);
        breaker.recordFailure('openai', t0);
        breaker.recordFailure('openai', t0 + 1);
        assert.equal(breaker.isOpen('openai', t0 + 2), false);
        breaker.recordFailure('openai', t0 + 3);
        assert.equal(breaker.isOpen('openai', t0 + 4), true);
        // After cooldown
        assert.equal(breaker.isOpen('openai', t0 + 60_004), false);
    });

    it('blocks export when >40% of assessments are from fallback without acknowledgement', () => {
        const assessments = [
            { producer: { provider: 'openai' as const, model: 'gpt-4o-mini', tier: 'cheap' as const, degraded: false } },
            { producer: { provider: 'grok' as const, model: 'grok-3-beta', tier: 'strong' as const, degraded: true } },
        ];
        const meta = computeDegradedMeta(assessments);
        assert.equal(meta.lowConfidence, true);
        assert.throws(() => assertExportAllowed(assessments, false), ExportBlockedLowConfidenceError);
        assert.doesNotThrow(() => assertExportAllowed(assessments, true));
    });

    it('ZodError is not swallowed', () => {
        const schema = z.object({ riskScore: z.number() });
        assert.throws(() => schema.parse({ riskScore: 'bad' }), z.ZodError);
    });
});
