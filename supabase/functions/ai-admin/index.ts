import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const serviceClient = createClient(supabaseUrl, serviceRoleKey);
const providerCatalog = [
  { id: 'openai', label: 'OpenAI', model: Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o-mini', key: 'OPENAI_API_KEY' },
  { id: 'gemini', label: 'Google Gemini', model: Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.0-flash', key: 'GEMINI_API_KEY' },
  { id: 'anthropic', label: 'Anthropic Claude', model: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-3-5-haiku-latest', key: 'ANTHROPIC_API_KEY' },
  { id: 'groq', label: 'Groq', model: Deno.env.get('GROQ_MODEL') ?? 'llama-3.3-70b-versatile', key: 'GROQ_API_KEY' },
  { id: 'mistral', label: 'Mistral AI', model: Deno.env.get('MISTRAL_MODEL') ?? 'mistral-small-latest', key: 'MISTRAL_API_KEY' },
  { id: 'openrouter', label: 'OpenRouter', model: Deno.env.get('OPENROUTER_MODEL') ?? 'openrouter/auto', key: 'OPENROUTER_API_KEY' },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function getAdminId(req: Request): Promise<string | null> {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return null;
  const { data: authData } = await serviceClient.auth.getUser(authorization.slice(7));
  const userId = authData.user?.id;
  if (!userId) return null;
  const { data: profile } = await serviceClient.from('profiles').select('role').eq('id', userId).maybeSingle();
  return profile?.role === 'admin' ? userId : null;
}

function round(value: number, decimals = 2): number {
  const multiplier = 10 ** decimals;
  return Math.round(value * multiplier) / multiplier;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== 'GET') return jsonResponse({ ok: false, data: null, error: { code: 'METHOD_NOT_ALLOWED', message: 'Unable to process that request.' } }, 405);

  try {
    const adminId = await getAdminId(req);
    if (!adminId) return jsonResponse({ ok: false, data: null, error: { code: 'FORBIDDEN', message: 'You do not have access to this area.' } }, 403);

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: logs, error } = await serviceClient
      .from('ai_request_logs')
      .select('provider,status,latency_ms,estimated_cost_usd,created_at')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(10000);
    if (error) throw error;

    const stats = new Map<string, { requests: number; successes: number; errors: number; latency: number; cost: number; lastSuccessAt: string | null }>();
    for (const log of logs ?? []) {
      const current = stats.get(log.provider) ?? { requests: 0, successes: 0, errors: 0, latency: 0, cost: 0, lastSuccessAt: null };
      current.requests += 1;
      if (log.status === 'success') {
        current.successes += 1;
        current.lastSuccessAt ??= log.created_at;
      } else {
        current.errors += 1;
      }
      current.latency += Number(log.latency_ms) || 0;
      current.cost += Number(log.estimated_cost_usd) || 0;
      stats.set(log.provider, current);
    }

    const providers = providerCatalog.map((provider) => {
      const current = stats.get(provider.id);
      const configured = Boolean(Deno.env.get(provider.key));
      const successRate = current && current.requests > 0 ? current.successes / current.requests : null;
      const status = !configured ? 'disabled' : successRate !== null && successRate < 0.8 ? 'degraded' : 'available';
      return {
        id: provider.id,
        label: provider.label,
        model: provider.model,
        configured,
        status,
        requests24h: current?.requests ?? 0,
        successes24h: current?.successes ?? 0,
        errors24h: current?.errors ?? 0,
        successRate: successRate === null ? null : round(successRate * 100),
        averageLatencyMs: current && current.requests > 0 ? round(current.latency / current.requests) : null,
        costUsd24h: round(current?.cost ?? 0, 6),
        lastSuccessAt: current?.lastSuccessAt ?? null,
      };
    });

    const totals = providers.reduce((result, provider) => ({
      requests: result.requests + provider.requests24h,
      errors: result.errors + provider.errors24h,
      costUsd: result.costUsd + provider.costUsd24h,
    }), { requests: 0, errors: 0, costUsd: 0 });
    const activeProvider = providers.find((provider) => provider.configured && provider.status !== 'degraded')?.id ?? providers.find((provider) => provider.configured)?.id ?? null;

    return jsonResponse({ ok: true, data: { generatedAt: new Date().toISOString(), window: '24h', activeProvider, providers, totals: { ...totals, costUsd: round(totals.costUsd, 6) } }, error: null });
  } catch {
    return jsonResponse({ ok: false, data: null, error: { code: 'ADMIN_DATA_UNAVAILABLE', message: 'Admin data is temporarily unavailable.' } }, 503);
  }
});

