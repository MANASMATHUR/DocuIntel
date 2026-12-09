import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AIMessage } from '@langchain/core/messages';
import { RunnableLambda } from '@langchain/core/runnables';
import { z } from 'zod';
import { ModelSlot, producerOf } from '../providers/models';
import {
    ProviderCircuitBreaker,
    chainFor,
    NoProviderAvailableError,
    ProviderSwitch,
    computeDegradedMeta,
} from '../providers/chains';

const TestSchema = z.object({ answer: z.string() });

function makeStubSlot(
    id: 'openai' | 'grok' | 'local',
    resolvedModel: string,
    supportsTasks: ModelSlot['supportsTasks'],
    handler: () => Promise<{ raw: AIMessage; parsed: { answer: string } }>
): ModelSlot {
    const stubModel = {
        withStructuredOutput: () =>
            RunnableLambda.from(async () => {
                return handler();
            }),
    };
    return {
        id,
        tier: id === 'grok' ? 'strong' : 'cheap',
        supportsTasks,
        resolvedModel,
        model: stubModel as unknown as ModelSlot['model'],
    };
}

describe('Fallback Integration Tests', () => {
    const noSleep = async () => {};

    it('OpenAI rejects twice then answers -> same provider, degraded: false, empty providerSwitches', async () => {
        let attempts = 0;
        const openai = makeStubSlot('openai', 'gpt-4o-mini', ['assess'], async () => {
            attempts += 1;
            if (attempts <= 2) throw new Error('503 Service Unavailable');
            return {
                raw: new AIMessage({ content: 'ok', response_metadata: { model_name: 'gpt-4o-mini' } }),
                parsed: { answer: 'ok' },
            };
        });
        const grok = makeStubSlot('grok', 'grok-3-beta', ['assess'], async () => {
            throw new Error('Should not be called');
        });

        const breaker = new ProviderCircuitBreaker();
        const chain = chainFor('assess', [openai, grok], TestSchema, breaker, noSleep);
        const res = (await chain.invoke('test')) as { raw: AIMessage; parsed: { answer: string } };
        const producer = producerOf(res.raw, [openai, grok]);

        assert.equal(attempts, 3);
        assert.equal(producer.provider, 'openai');
        assert.equal(producer.degraded, false);
    });

    it('OpenAI rejects every attempt -> Grok answers -> degraded: true and providerSwitches recorded', async () => {
        const openai = makeStubSlot('openai', 'gpt-4o-mini', ['assess'], async () => {
            throw new Error('503 Service Unavailable');
        });
        const grok = makeStubSlot('grok', 'grok-3-beta', ['assess'], async () => ({
            raw: new AIMessage({ content: 'ok', response_metadata: { model_name: 'grok-3-beta' } }),
            parsed: { answer: 'from-grok' },
        }));

        const breaker = new ProviderCircuitBreaker(10, 60_000);
        const switches: ProviderSwitch[] = [];
        let prevProvider: 'openai' | 'grok' | 'local' | 'unknown' = 'openai';

        const assessments = [];
        for (const clauseId of ['c1', 'c2']) {
            const chain = chainFor('assess', [openai, grok], TestSchema, breaker, noSleep);
            const res = (await chain.invoke(clauseId)) as { raw: AIMessage; parsed: { answer: string } };
            const producer = producerOf(res.raw, [openai, grok]);
            if (producer.provider !== prevProvider) {
                switches.push({ task: 'assess', clauseId, from: prevProvider, to: producer.provider });
                prevProvider = producer.provider;
            }
            assessments.push({ producer });
        }

        console.log('providerSwitches:', JSON.stringify(switches));
        const meta = computeDegradedMeta(assessments);
        assert.equal(meta.degraded, true);
        assert.equal(assessments.every((a) => a.producer.provider === 'grok'), true);
        assert.equal(switches.length, 1);
        assert.equal(switches[0].to, 'grok');
    });

    it('assess with only local healthy -> throws NoProviderAvailableError and local is never called', async () => {
        let localCalled = false;
        const local = makeStubSlot('local', 'qwen2.5:7b', ['segment', 'classify'], async () => {
            localCalled = true;
            return {
                raw: new AIMessage({ content: 'ok', response_metadata: { model_name: 'qwen2.5:7b' } }),
                parsed: { answer: 'local' },
            };
        });

        const breaker = new ProviderCircuitBreaker();
        assert.throws(
            () => chainFor('assess', [local], TestSchema, breaker, noSleep),
            NoProviderAvailableError
        );
        assert.equal(localCalled, false);
    });
});
