import type { ApiProvider, ProviderOptions, ProviderResponse } from 'promptfoo';

export default class CustomChatProvider implements ApiProvider {
  protected providerId: string;
  public config: Record<string, any>;

  constructor(options: ProviderOptions) {
    this.providerId = options.id || 'company-rag-bot';
    this.config = options.config || {};
  }

  id(): string {
    return this.providerId;
  }

  async callApi(prompt: string, context?: { vars?: Record<string, any> }): Promise<ProviderResponse> {
    const endpoint = this.config.endpoint || 'http://localhost:3000/api/chat';
    const maxTokenBudget = this.config.maxTokenBudget ?? 150;
    const sessionId = context?.vars?.sessionId || `session-${Date.now()}-${Math.random()}`;
    const startTime = performance.now();

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, sessionId }),
      });

      const latencyMs = Math.round(performance.now() - startTime);

      if (!response.ok) {
        return { error: `API error: ${response.status} ${response.statusText}` };
      }

      const data = await response.json();
      const totalTokens = data.usage?.total ?? 0;
      // FinOps Token-Budget Gate: Fail immediately if token usage exceeds configured ceiling
      if (totalTokens > maxTokenBudget) {
        return {
          error: `Token budget exceeded: used ${totalTokens} tokens (max allowed: ${maxTokenBudget})`,
          latencyMs,
          tokenUsage: data.usage,
        };
      }

      return {
        output: data.reply,
        latencyMs,
        tokenUsage: data.usage,
        metadata: {
          context: data.retrievedContext,
        },
      };
    } catch (err: any) {
      return { error: `Network failure: ${err.message}` };
    }
  }
}
