import OpenAI from 'openai';

export class OpenAIUnavailableError extends Error {
    readonly code = 'NO_OPENAI_KEY';
    constructor() {
        super('OPENAI_API_KEY is not set');
        this.name = 'OpenAIUnavailableError';
    }
}

let client: OpenAI | null = null;

/**
 * Lazy OpenAI client.
 *
 * Never construct OpenAI at module scope: `next build` imports every route to
 * collect page data, so a module-scope constructor makes the build depend on a
 * runtime secret. Call this inside a handler instead.
 */
export function getOpenAI(): OpenAI {
    if (client) return client;
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new OpenAIUnavailableError();
    client = new OpenAI({ apiKey });
    return client;
}
