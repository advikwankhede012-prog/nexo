import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

export interface TokenUsage {
  quota: number;
  used: number;
  remaining: number;
  period_start: string;
  period_end: string;
}

export function useTokenUsage() {
  const { user } = useAuth();
  const [usage, setUsage] = useState<TokenUsage | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase.rpc('get_my_token_usage');
    const row = Array.isArray(data) ? data[0] : null;
    if (!error && row) {
      setUsage({
        quota: Number(row.quota),
        used: Number(row.used),
        remaining: Number(row.remaining),
        period_start: row.period_start,
        period_end: row.period_end,
      });
    }
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { usage, refresh };
}
