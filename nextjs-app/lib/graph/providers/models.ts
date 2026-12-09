import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { AIMessage } from '@langchain/core/messages';
import { ChatOpenAI } from '@langchain/openai';
import { ChatOllama } from '@langchain/ollama';

export type TaskName = 'segment' | 'classify' | 'assess' | 'redline' | 'review';
export type Tier = 'cheap' | 'strong';
export type ProviderId = 'openai' | 'grok' | 'local';

export interface ModelSlot {
    id: ProviderId;
    tier: Tier;
    supportsTasks: TaskName[];
    model: BaseChatModel;
    resolvedModel: string;
}

export interface Producer {
    provider: ProviderId | 'unknown';
    model: string;
    tier: Tier | 'unknown';
    degraded: boolean;
}

export interface ProviderHealth {
    id: ProviderId;
    ok: boolean;
    reason?: string;
}

/**
 * Resolve Grok model ID from GROK_MODEL env or GET https://api.x.ai/v1/models.
 * Never hardcodes a Grok model ID.
 */
export async function resolveGrokModelId(apiKey = process.env.XAI_API_KEY): Promise<string> {
    if (process.env.GROK_MODEL) {
        return process.env.GROK_MODEL;
    }
    if (!apiKey) {
        return '<unconfigured>';
    }
    try {
        const res = await fetch('https://api.x.ai/v1/models', {
            headers: { Authorization: `Bearer ${apiKey}` },
            signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) return '<unresolved>';
        const data = (await res.json()) as { data?: Array<{ id: string }> };
        return data.data?.[0]?.id ?? '<unresolved>';
    } catch {
        return '<unresolved>';
    }
}

export function buildSlots(grokResolvedModel = process.env.GROK_MODEL ?? '<resolved at boot>'): ModelSlot[] {
    const openaiModel = process.env.AUTOLAWYER_MODEL ?? 'gpt-4o-mini';
    const localModel = process.env.LOCAL_LLM_MODEL ?? 'qwen2.5:7b';
    const localBaseUrl = process.env.LOCAL_LLM_BASE_URL ?? 'http://127.0.0.1:11434';

    return [
        {
            id: 'openai',
            tier: 'cheap',
            resolvedModel: openaiModel,
            supportsTasks: ['segment', 'classify', 'assess', 'redline', 'review'],
            model: new ChatOpenAI({
                model: openaiModel,
                temperature: 0,
                timeout: 30_000,
                maxRetries: 0,
            }),
        },
        {
            id: 'grok',
            tier: 'strong',
            resolvedModel: grokResolvedModel,
            supportsTasks: ['segment', 'classify', 'assess', 'redline', 'review'],
            model: new ChatOpenAI({
                model: grokResolvedModel,
                apiKey: process.env.XAI_API_KEY || 'missing-xai-key',
                configuration: { baseURL: 'https://api.x.ai/v1' },
                temperature: 0,
                timeout: 30_000,
                maxRetries: 0,
            }),
        },
        {
            id: 'local',
            tier: 'cheap',
            resolvedModel: localModel,
            supportsTasks: ['segment', 'classify'], // Never assess, redline, or review
            model: new ChatOllama({
                baseUrl: localBaseUrl,
                model: localModel,
                temperature: 0,
                maxRetries: 0,
            }),
        },
    ];
}

export function logBootSlots(slots: ModelSlot[]): string[] {
    const lines = slots.map((s) => `${s.id}:${s.resolvedModel} -> ${s.supportsTasks.join(', ')}`);
    for (const line of lines) {
        console.log(`[providers] ${line}`);
    }
    return lines;
}

/**
 * Attribute the answering model from the raw AIMessage response_metadata.
 */
export function producerOf(raw: AIMessage | Record<string, unknown>, slots: ModelSlot[]): Producer {
    const meta = ((raw as AIMessage)?.response_metadata ?? {}) as Record<string, unknown>;
    const name = String(meta.model_name ?? meta.model ?? meta.ls_provider ?? '');
    const slot = slots.find((s) => name.length > 0 && (name.includes(s.resolvedModel) || name === s.id));
    return {
        provider: slot?.id ?? 'unknown',
        model: name || 'unknown',
        tier: slot?.tier ?? 'unknown',
        degraded: slot ? slot.id !== 'openai' : true,
    };
}

/**
 * Free health check (no token burn):
 * - Ollama: GET {baseUrl}/api/tags (returns no_local_host on Vercel)
 * - OpenAI / xAI: GET /v1/models
 */
export async function checkProviderHealth(slot: ModelSlot): Promise<ProviderHealth> {
    if (slot.id === 'local') {
        if (process.env.VERCEL) {
            return { id: 'local', ok: false, reason: 'no_local_host' };
        }
        const baseUrl = process.env.LOCAL_LLM_BASE_URL ?? 'http://127.0.0.1:11434';
        try {
            const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
            return res.ok ? { id: 'local', ok: true } : { id: 'local', ok: false, reason: `http_${res.status}` };
        } catch {
            return { id: 'local', ok: false, reason: 'no_local_host' };
        }
    }

    const apiKey = slot.id === 'openai' ? process.env.OPENAI_API_KEY : process.env.XAI_API_KEY;
    if (!apiKey) {
        return { id: slot.id, ok: false, reason: 'missing_api_key' };
    }
    const baseUrl = slot.id === 'openai' ? 'https://api.openai.com/v1' : 'https://api.x.ai/v1';
    try {
        const res = await fetch(`${baseUrl}/models`, {
            headers: { Authorization: `Bearer ${apiKey}` },
            signal: AbortSignal.timeout(3000),
        });
        return res.ok ? { id: slot.id, ok: true } : { id: slot.id, ok: false, reason: `http_${res.status}` };
    } catch {
        return { id: slot.id, ok: false, reason: 'unreachable' };
    }
}
