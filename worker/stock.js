// Cloudflare Worker: how many of each model are left, read from the Stripe Payment Links.
// Needs a secret named STRIPE_KEY: a Stripe restricted key with "Payment Links: Read" and nothing else.
// Answers with {"LCD":3,"AMOLED":1}.
const LINKS = {
  LCD: 'https://buy.stripe.com/3cI00jb5F6TMgeIdMD1oI01',
  AMOLED: 'https://buy.stripe.com/cNi4gz8XxdiaaUocIz1oI02',
};

let cache = null, cachedAt = 0;

export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=30', 'Content-Type': 'application/json' };
    if (!cache || Date.now() - cachedAt > 30000) {
      const res = await fetch('https://api.stripe.com/v1/payment_links?limit=100', {
        headers: { Authorization: 'Bearer ' + env.STRIPE_KEY },
      });
      if (!res.ok) return new Response('{"error":"stripe"}', { status: 502, headers: { ...headers, 'Cache-Control': 'no-store' } });
      const { data } = await res.json();
      const stock = {};
      for (const [model, url] of Object.entries(LINKS)) {
        const link = data.find((l) => l.url === url);
        const sessions = link?.restrictions?.completed_sessions;
        if (!sessions) continue; // no limit set: say nothing about this model
        stock[model] = link.active ? Math.max(0, sessions.limit - sessions.count) : 0;
      }
      cache = JSON.stringify(stock);
      cachedAt = Date.now();
    }
    return new Response(cache, { headers });
  },
};
