export interface ProviderHealth {
  id: string;
  label: string;
  model: string;
  configured: boolean;
  status: 'available' | 'degraded' | 'disabled';
  requests24h: number;
  successes24h: number;
  errors24h: number;
  successRate: number | null;
  averageLatencyMs: number | null;
  costUsd24h: number;
  lastSuccessAt: string | null;
}

export interface AdminMetrics {
  generatedAt: string;
  window: string;
  activeProvider: string | null;
  providers: ProviderHealth[];
  totals: {
    requests: number;
    errors: number;
    costUsd: number;
  };
}

export async function fetchAdminMetrics(accessToken: string): Promise<AdminMetrics> {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-admin`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
  });
  const payload = await response.json().catch(() => null) as { ok?: boolean; data?: AdminMetrics | null } | null;
  if (!response.ok || !payload?.ok || !payload.data) {
    throw new Error('Admin data is temporarily unavailable.');
  }
  return payload.data;
}
