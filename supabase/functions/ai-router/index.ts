import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const serviceClient = createClient(supabaseUrl, serviceRoleKey);
const requestTimeoutMs = 30000;
const genericFailureMessage = 'Temporary AI service issue. Please try again.';
const quotaExceededMessage = 'You have used all the tokens available in your plan. Upgrade your plan or wait for your monthly reset to keep chatting.';

const planQuotas: Record<string, number> = {
  trial: 50_000,
  student: 500_000,
  basic: 1_000_000,
  premium: 2_500_000,
  pro: 5_000_000,
  team: 20_000_000,
};

type ProviderId = 'openai' | 'gemini' | 'anthropic' | 'groq' | 'mistral' | 'openrouter';
type ChatRole = 'user' | 'assistant';

interface ChatMessage {
  role: ChatRole;
  content: string;
}

interface Usage {
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
}

interface ProviderResult {
  content: string;
  model: string;
  usage: Usage;
}

interface ProviderDefinition {
  id: ProviderId;
  model: string;
  key: string;
  generate: (messages: ChatMessage[], model: string) => Promise<ProviderResult>;
}

class ProviderFailure extends Error {
  readonly provider: ProviderId;
  readonly code: string;

  constructor(provider: ProviderId, code: string) {
    super(code);
    this.provider = provider;
    this.code = code;
  }
}

const providerCatalog: ProviderDefinition[] = [
  {
    id: 'openai',
    model: Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o-mini',
    key: Deno.env.get('OPENAI_API_KEY') ?? '',
    generate: (messages, model) => callOpenAiCompatible('openai', 'https://api.openai.com/v1/chat/completions', Deno.env.get('OPENAI_API_KEY') ?? '', model, messages),
  },
  {
    id: 'gemini',
    model: Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.0-flash',
    key: Deno.env.get('GEMINI_API_KEY') ?? '',
    generate: (messages, model) => callGemini(Deno.env.get('GEMINI_API_KEY') ?? '', model, messages),
  },
  {
    id: 'anthropic',
    model: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-3-5-haiku-latest',
    key: Deno.env.get('ANTHROPIC_API_KEY') ?? '',
    generate: (messages, model) => callAnthropic(Deno.env.get('ANTHROPIC_API_KEY') ?? '', model, messages),
  },
  {
    id: 'groq',
    model: Deno.env.get('GROQ_MODEL') ?? 'llama-3.3-70b-versatile',
    key: Deno.env.get('GROQ_API_KEY') ?? '',
    generate: (messages, model) => callOpenAiCompatible('groq', 'https://api.groq.com/openai/v1/chat/completions', Deno.env.get('GROQ_API_KEY') ?? '', model, messages),
  },
  {
    id: 'mistral',
    model: Deno.env.get('MISTRAL_MODEL') ?? 'mistral-small-latest',
    key: Deno.env.get('MISTRAL_API_KEY') ?? '',
    generate: (messages, model) => callOpenAiCompatible('mistral', 'https://api.mistral.ai/v1/chat/completions', Deno.env.get('MISTRAL_API_KEY') ?? '', model, messages),
  },
  {
    id: 'openrouter',
    model: Deno.env.get('OPENROUTER_MODEL') ?? 'openrouter/auto',
    key: Deno.env.get('OPENROUTER_API_KEY') ?? '',
    generate: (messages, model) => callOpenAiCompatible('openrouter', 'https://openrouter.ai/api/v1/chat/completions', Deno.env.get('OPENROUTER_API_KEY') ?? '', model, messages),
  },
];

const activeProviders = providerCatalog.filter((provider) => provider.key.length > 0);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizeMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 50) return null;
  const messages = value.filter((message): message is ChatMessage => {
    if (!message || typeof message !== 'object') return false;
    const candidate = message as Record<string, unknown>;
    return (candidate.role === 'user' || candidate.role === 'assistant')
      && typeof candidate.content === 'string'
      && candidate.content.trim().length > 0
      && candidate.content.length <= 20000;
  });
  if (messages.length !== value.length) return null;
  const totalLength = messages.reduce((total, message) => total + message.content.length, 0);
  return totalLength <= 100000 ? messages : null;
}

async function providerFetch(provider: ProviderId, url: string, init: RequestInit): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) throw new ProviderFailure(provider, `provider_http_${response.status}`);
    const payload = await response.json().catch(() => null);
    if (!payload || typeof payload !== 'object') throw new ProviderFailure(provider, 'provider_invalid_response');
    return payload as Record<string, unknown>;
  } catch (error) {
    if (error instanceof ProviderFailure) throw error;
    throw new ProviderFailure(provider, error instanceof DOMException && error.name === 'AbortError' ? 'provider_timeout' : 'provider_network_error');
  } finally {
    clearTimeout(timeout);
  }
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function readNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function estimateCost(provider: ProviderId, inputTokens: number, outputTokens: number): number {
  const rates: Record<ProviderId, [number, number]> = {
    openai: [0.15, 0.60],
    gemini: [0.10, 0.40],
    anthropic: [0.80, 4.00],
    groq: [0.59, 0.79],
    mistral: [0.20, 0.60],
    openrouter: [0.50, 1.50],
  };
  const [inputRate, outputRate] = rates[provider];
  return Number(((inputTokens * inputRate + outputTokens * outputRate) / 1_000_000).toFixed(8));
}

function finishResult(provider: ProviderId, model: string, content: string, inputTokens: number, outputTokens: number): ProviderResult {
  if (!content.trim()) throw new ProviderFailure(provider, 'provider_empty_response');
  return {
    content,
    model,
    usage: {
      inputTokens,
      outputTokens,
      estimatedCostUsd: estimateCost(provider, inputTokens, outputTokens),
    },
  };
}

async function callOpenAiCompatible(provider: ProviderId, url: string, apiKey: string, model: string, messages: ChatMessage[]): Promise<ProviderResult> {
  const payload = await providerFetch(provider, url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 4096 }),
  });
  const choices = Array.isArray(payload.choices) ? payload.choices : [];
  const firstChoice = choices[0] as Record<string, unknown> | undefined;
  const message = firstChoice?.message as Record<string, unknown> | undefined;
  const content = readText(message?.content);
  const usage = payload.usage as Record<string, unknown> | undefined;
  return finishResult(provider, model, content, readNumber(usage?.prompt_tokens), readNumber(usage?.completion_tokens));
}

async function callGemini(apiKey: string, model: string, messages: ChatMessage[]): Promise<ProviderResult> {
  const contents = messages.map((message) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));
  const payload = await providerFetch('gemini', `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents, generationConfig: { temperature: 0.7, maxOutputTokens: 4096 } }),
  });
  const candidates = Array.isArray(payload.candidates) ? payload.candidates : [];
  const content = candidates.map((candidate) => {
    const candidateRecord = candidate as Record<string, unknown>;
    const candidateContent = candidateRecord.content as Record<string, unknown> | undefined;
    const parts = Array.isArray(candidateContent?.parts) ? candidateContent.parts : [];
    return parts.map((part) => readText((part as Record<string, unknown>).text)).join('');
  }).join('');
  const usage = payload.usageMetadata as Record<string, unknown> | undefined;
  return finishResult('gemini', model, content, readNumber(usage?.promptTokenCount), readNumber(usage?.candidatesTokenCount));
}

async function callAnthropic(apiKey: string, model: string, messages: ChatMessage[]): Promise<ProviderResult> {
  const payload = await providerFetch('anthropic', 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model, max_tokens: 4096, messages: messages.map((message) => ({ role: message.role === 'assistant' ? 'assistant' : 'user', content: message.content })) }),
  });
  const blocks = Array.isArray(payload.content) ? payload.content : [];
  const content = blocks.map((block) => readText((block as Record<string, unknown>).text)).join('');
  const usage = payload.usage as Record<string, unknown> | undefined;
  return finishResult('anthropic', model, content, readNumber(usage?.input_tokens), readNumber(usage?.output_tokens));
}

async function logAttempt(requestId: string, userId: string, provider: string, model: string, status: 'success' | 'failure', latencyMs: number, usage: Usage, errorCode: string | null): Promise<void> {
  try {
    await serviceClient.from('ai_request_logs').insert({
      request_id: requestId,
      user_id: userId,
      provider,
      model,
      status,
      latency_ms: latencyMs,
      input_tokens: usage.inputTokens,
      output_tokens: usage.outputTokens,
      estimated_cost_usd: usage.estimatedCostUsd,
      error_code: errorCode,
    });
  } catch {
    // Telemetry failure must never affect a user request.
  }
}

async function getUserId(req: Request): Promise<string | null> {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return null;
  const token = authorization.slice(7);
  const { data } = await serviceClient.auth.getUser(token);
  return data.user?.id ?? null;
}

async function getTokensRemaining(userId: string): Promise<number | null> {
  try {
    const { data: profile } = await serviceClient.from('profiles').select('plan').eq('id', userId).maybeSingle();
    if (!profile?.plan) return null;
    const quota = planQuotas[profile.plan] ?? planQuotas.trial;
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const { data: logs } = await serviceClient
      .from('ai_request_logs')
      .select('input_tokens, output_tokens')
      .eq('user_id', userId)
      .eq('status', 'success')
      .gte('created_at', monthStart.toISOString());
    const used = (logs ?? []).reduce((total, log) => total + log.input_tokens + log.output_tokens, 0);
    return Math.max(quota - used, 0);
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ ok: false, data: null, error: { code: 'METHOD_NOT_ALLOWED', message: 'Unable to process that request.' } }, 405);

  try {
    const userId = await getUserId(req);
    if (!userId) return jsonResponse({ ok: false, data: null, error: { code: 'UNAUTHORIZED', message: 'Please sign in to continue.' } }, 401);

    const tokensRemaining = await getTokensRemaining(userId);
    if (tokensRemaining === 0) {
      return jsonResponse({ ok: false, data: null, error: { code: 'TOKENS_EXHAUSTED', message: quotaExceededMessage } });
    }

    const body = await req.json().catch(() => null);
    const messages = normalizeMessages(body && typeof body === 'object' ? (body as Record<string, unknown>).messages : null);
    if (!messages) return jsonResponse({ ok: false, data: null, error: { code: 'INVALID_REQUEST', message: 'Please try again with a valid message.' } }, 400);

    const requestId = crypto.randomUUID();
    let lastProvider: ProviderDefinition | null = null;
    let sawAuthFailure = false;

    for (const provider of activeProviders) {
      lastProvider = provider;
      const startedAt = Date.now();
      try {
        const result = await provider.generate(messages, provider.model);
        await logAttempt(requestId, userId, provider.id, result.model, 'success', Date.now() - startedAt, result.usage, null);
        return jsonResponse({
          ok: true,
          data: {
            requestId,
            content: result.content,
            provider: provider.id,
            model: result.model,
            usage: result.usage,
          },
          error: null,
        });
      } catch (error) {
        const failure = error instanceof ProviderFailure ? error : new ProviderFailure(provider.id, 'provider_unknown_error');
        if (failure.code === 'provider_http_401' || failure.code === 'provider_http_403') sawAuthFailure = true;
        await logAttempt(requestId, userId, provider.id, provider.model, 'failure', Date.now() - startedAt, { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 }, failure.code);
      }
    }

    await logAttempt(requestId, userId, lastProvider?.id ?? 'router', lastProvider?.model ?? 'none', 'failure', 0, { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 }, activeProviders.length === 0 ? 'no_provider_configured' : 'all_providers_failed');
    if (sawAuthFailure) {
      return jsonResponse({ ok: false, data: null, error: { code: 'PROVIDER_AUTH_FAILED', message: 'No AI provider accepted its API key. An administrator needs to update the provider keys.' } });
    }
    return jsonResponse({ ok: false, data: null, error: { code: 'AI_UNAVAILABLE', message: genericFailureMessage } });
  } catch {
    return jsonResponse({ ok: false, data: null, error: { code: 'REQUEST_FAILED', message: genericFailureMessage } });
  }
});

