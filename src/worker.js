// Cloudflare Worker entry point. Static files in public/ are served directly
// by Cloudflare; this script only runs for /api/* (see wrangler.jsonc).
import { handleApi, SECURITY } from "./api.js";

// Query parameters any route reads. The edge cache key keeps only these (sorted), so
// random extra parameters can't be used to skip the cache and drain provider quotas.
const KNOWN_PARAMS = new Set(["symbols", "symbol", "name", "limit", "timeframe", "start", "end", "sort", "page_token",
  "adjustment", "interval", "outputsize", "start_date", "order"]);
export function cacheKey(url) {
  const u = new URL(url), keep = [...u.searchParams].filter(([k]) => KNOWN_PARAMS.has(k)).sort(([a], [b]) => a.localeCompare(b));
  u.search = new URLSearchParams(keep).toString(); u.hash = "";
  return new Request(u.toString(), { method: "GET" });
}
import { handlePush, runAlertCheck, emailSetupCheck } from "./push.js";

export default {
  /**
   * @param {Request} request
   * @param {{ASSETS: Fetcher, API_LIMIT?: RateLimit, TD_LIMIT?: RateLimit, ALPACA_KEY_ID?: string, ALPACA_SECRET?: string, TWELVEDATA_KEY?: string, DB?: D1Database}} env
   * @param {ExecutionContext} ctx
   */
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/api\/([a-z]+)\/?$/);
    if (!match) return env.ASSETS.fetch(request);

    // Per-visitor rate limits protect the shared data-provider quotas from
    // scripted abuse. Twelve Data routes get a tighter limit (800 calls/day).
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const route = match[1];
    const limiter = route === "td" || route === "quote" ? env.TD_LIMIT : env.API_LIMIT;
    if (limiter) {
      const { success } = await limiter.limit({ key: `${route === "td" || route === "quote" ? "td" : "api"}:${ip}` });
      if (!success) {
        return new Response(JSON.stringify({ message: "Too many requests. Try again in a minute." }), {
          status: 429,
          headers: { "content-type": "application/json", "Cache-Control": "no-store", "Retry-After": "60", ...SECURITY },
        });
      }
    }

    // Notification subscriptions and alert syncing (never cached)
    if (route === "push") return handlePush(request, env);

    // Share short-lived responses between visitors through Cloudflare's edge
    // cache (honours s-maxage; caching is skipped on workers.dev hostnames).
    const cache = caches.default, key = cacheKey(request.url);
    if (request.method === "GET") {
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    const res = await handleApi(request, env, route);
    if (request.method === "GET" && res.ok && /s-maxage=\d+/.test(res.headers.get("Cache-Control") || "")) {
      ctx.waitUntil(cache.put(key, res.clone()));
    }
    return res;
  },

  /**
   * Cron Trigger (every minute): check watched price alerts and send push notifications.
   * @param {ScheduledController} controller
   */
  async scheduled(controller, env, ctx) {
    ctx.waitUntil((async () => {
      let note;
      try { const r = await runAlertCheck(env, new Date(controller.scheduledTime)); note = { ok: true, ...r }; if (r.fired) console.log("alerts", JSON.stringify(r)); }
      catch (e) { note = { ok: false, error: String(e?.message || e).slice(0, 200) }; console.error("alert check failed", e); }
      // Heartbeat: when the last check ran and how it went (shown by /api/push?do=status)
      await env.DB?.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('lastcheck', ?)").bind(JSON.stringify({ at: Date.now(), ...note })).run().catch(() => {});
      await emailSetupCheck(env).catch((e) => console.error("email check failed", e));
    })());
  },
};
