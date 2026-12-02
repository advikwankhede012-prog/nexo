const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const genericFailure = { ok: false, data: null, error: { code: 'AI_UNAVAILABLE', message: 'Temporary AI service issue. Please try again.' } };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== 'POST') return new Response(JSON.stringify(genericFailure), { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const url = `${Deno.env.get('SUPABASE_URL') ?? ''}/functions/v1/ai-router`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: req.headers.get('Authorization') ?? '',
        apikey: req.headers.get('apikey') ?? '',
        'Content-Type': 'application/json',
      },
      body: await req.text(),
    });
    const body = await response.json().catch(() => genericFailure);
    return new Response(JSON.stringify(body), { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch {
    return new Response(JSON.stringify(genericFailure), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});

