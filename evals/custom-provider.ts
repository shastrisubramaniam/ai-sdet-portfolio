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

  async callApi(prompt: string): Promise<ProviderResponse> {
    const endpoint = this.config.endpoint || 'http://localhost:3000/api/chat';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt }),
      });

      if (!response.ok) {
        return { error: `API error: ${response.status} ${response.statusText}` };
      }

      const data = await response.json();
      return {
        output: data.reply,
        tokenUsage: data.usage, // Optional: track token costs in CI
      };
    } catch (err: any) {
      return { error: `Network failure: ${err.message}` };
    }
  }
}
