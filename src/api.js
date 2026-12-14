// STOCK Watch API, shared by the Cloudflare Worker (src/worker.js) and the
// Netlify Function (netlify/functions/api.mts). Uses only web-standard fetch,
// Request and Response, so it runs on either platform unchanged.
//
// Keys come from the host's secret store and never reach the browser.
// Only well-formed symbols on a fixed set of routes are accepted:
//
//   GET /api/health                     which providers are configured
//   GET /api/snapshots?symbols=A,B      live stock snapshots (Alpaca, IEX feed)
//   GET /api/bars?symbol=A&timeframe=…  stock history (Alpaca, consolidated feed)
//   GET /api/crypto?symbols=BTC/USD,…   live crypto snapshots (Alpaca)
//   GET /api/asset?symbol=A|BTC/USD     confirm a symbol exists, get its name
//   GET /api/news?symbol=A&name=Apple   headlines from major outlets (Google News, Bing News, Yahoo Finance), Alpaca last
//   GET /api/logo?symbol=A|BTC/USD      company / coin logo (PNG, cached a week)
//   GET /api/indexes                    S&P 500 / Dow / Nasdaq-100 calibration (FRED + Alpaca)
//   GET /api/history?symbols=A,BTC/USD&start=2026-01-01[&end=…]  closes at a period's start and end (heatmap)
//   GET /api/quote?symbol=A             latest quote for OTC stocks (Twelve Data)
//   GET /api/td?symbol=A&interval=…     long-range history (Twelve Data)

const ALP = "https://data.alpaca.markets";
const TRADING = "https://paper-api.alpaca.markets"; // asset lookups work with paper-account keys
const TICKER = /^[A-Z][A-Z0-9.]{0,9}$/;
const PAIR = /^[A-Z0-9]{1,10}\/USD$/;
const MAX_STOCKS = 80;
const MAX_PAIRS = 40;

/** Headers for a response that shared caches may keep for `seconds`. */
function cached(seconds) {
  return {
    "content-type": "application/json",
    // Browsers revalidate; edge caches (Cloudflare, Netlify) keep it briefly.
    "Cache-Control": `public, max-age=0, s-maxage=${seconds}`,
    "Netlify-CDN-Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${seconds}, durable`,
    ...SECURITY,
  };
}
// Added to every API response: don't sniff types, don't let other sites embed or frame
// responses, and never treat a response as a page that could run anything
export const SECURITY = { "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'", "Referrer-Policy": "no-referrer" };
const noStore = { "content-type": "application/json", "Cache-Control": "no-store", ...SECURITY };
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers });
const fail = (message, status) => json({ message }, status, noStore);

async function relay(res, seconds, secrets = []) {
  let body = await res.text();
  // Never pass a key back to the browser, even if a provider echoes it in an error
  for (const s of secrets) if (s && s.length >= 8) body = body.split(s).join("[hidden]");
  return new Response(body, { status: res.status, headers: res.ok ? cached(seconds) : noStore });
}
function copy(from, keys) {
  const out = new URLSearchParams();
  for (const k of keys) {
    const v = from.get(k);
    if (v) out.set(k, v.slice(0, 64));
  }
  return out;
}
function list(raw, test, max) {
  return [...new Set((raw ?? "").toUpperCase().split(",").filter((s) => test.test(s)))].slice(0, max);
}

// Index points without a paid index feed: each index's official daily close
// (FRED) divided by its tracking ETF's close on the same day gives a ratio.
// Live ETF price x ratio = live index level (ETFs track their index tightly).
const INDEXES = [
  { code: "SPX", fred: "SP500", etf: "SPY" },
  { code: "DJI", fred: "DJIA", etf: "DIA" },
  { code: "NDX", fred: "NASDAQ100", etf: "QQQ" },
];
let indexMemo = null; // per-isolate cache; edge caching doesn't apply on workers.dev
async function indexCalibration(fredKey, alpHeaders) {
  if (indexMemo && Date.now() - indexMemo.at < 3 * 3600e3) return indexMemo.data;
  const start = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10);
  const series = await Promise.all(INDEXES.map((ix) =>
    fetch("https://api.stlouisfed.org/fred/series/observations?" + new URLSearchParams({
      series_id: ix.fred, api_key: fredKey, file_type: "json", observation_start: start, sort_order: "desc", limit: "15",
    })).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
  const bars = await fetch(`${ALP}/v2/stocks/bars?` + new URLSearchParams({
    symbols: INDEXES.map((ix) => ix.etf).join(","), timeframe: "1Day", start: start + "T00:00:00Z",
    end: new Date(Date.now() - 16 * 60e3).toISOString(), feed: "sip", adjustment: "raw", limit: "1000",
  }), { headers: alpHeaders }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const out = {};
  INDEXES.forEach((ix, i) => {
    const official = new Map();
    for (const o of series[i]?.observations ?? []) { const v = parseFloat(o.value); if (isFinite(v) && v > 0) official.set(o.date, v); }
    const etfClose = new Map();
    for (const b of bars?.bars?.[ix.etf] ?? []) etfClose.set(String(b.t).slice(0, 10), b.c); // daily bars are stamped at midnight ET
    const date = [...official.keys()].filter((d) => etfClose.has(d)).sort().pop();
    if (date) out[ix.code] = { etf: ix.etf, date, close: official.get(date), ratio: official.get(date) / etfClose.get(date) };
  });
  if (Object.keys(out).length) indexMemo = { at: Date.now(), data: out };
  return out;
}

// Live snapshots shared between visitors, per symbol (per-isolate memory)
const snapMemo = new Map();
const SNAP_TTL = 3000;

// ---------- News from established outlets ----------
// Searched on Google News (then Bing News, then Yahoo Finance's ticker feed), limited to these sites, newest first.
const NEWS_SITES = [
  "reuters.com", "bloomberg.com", "wsj.com", "ft.com", "cnbc.com", "marketwatch.com", "barrons.com",
  "apnews.com", "finance.yahoo.com", "investors.com", "morningstar.com", "fortune.com", "forbes.com",
  "businessinsider.com", "nytimes.com", "axios.com", "techcrunch.com", "fool.com", "nasdaq.com",
  "coindesk.com", "theblock.co", "decrypt.co",
];
const newsMemo = new Map(); // per-isolate, 10 minutes
const decodeXml = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&");
const tag = (x, name) => { const m = x.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? decodeXml(m[1]).trim() : ""; };
/** Company name as people search it: "Apple Inc." -> "Apple". */
export function searchName(raw) {
  return String(raw ?? "").replace(/[^A-Za-z0-9 .&'-]/g, " ")
    .replace(/\b(incorporated|inc|corporation|corp|company|co|holdings?|group|ltd|limited|plc|n\.?v|s\.?a|ag|se|class [a-c]|common stock|the)\b\.?/gi, " ")
    .replace(/[\s.,-]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 50);
}
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const isMajor = (host) => NEWS_SITES.some((d) => host === d || host.endsWith("." + d));
const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const OUTLET_NAMES = { "reuters.com": "Reuters", "bloomberg.com": "Bloomberg", "wsj.com": "The Wall Street Journal", "ft.com": "Financial Times",
  "cnbc.com": "CNBC", "marketwatch.com": "MarketWatch", "barrons.com": "Barron's", "apnews.com": "AP News", "finance.yahoo.com": "Yahoo Finance",
  "investors.com": "Investor's Business Daily", "morningstar.com": "Morningstar", "fortune.com": "Fortune", "forbes.com": "Forbes",
  "businessinsider.com": "Business Insider", "nytimes.com": "The New York Times", "axios.com": "Axios", "techcrunch.com": "TechCrunch",
  "fool.com": "The Motley Fool", "nasdaq.com": "Nasdaq", "coindesk.com": "CoinDesk", "theblock.co": "The Block", "decrypt.co": "Decrypt" };

/** Parse an RSS document (Google News, Bing News or Yahoo Finance) into the app's news item shape. */
export function parseRss(xml, fallbackSource = "") {
  const out = [];
  for (const chunk of String(xml).split("<item>").slice(1)) {
    const item = chunk.split("</item>")[0];
    const srcUrl = (item.match(/<source url="([^"]+)"/) || [])[1] || "";
    const source = tag(item, "source") || tag(item, "News:Source") || fallbackSource;
    let headline = tag(item, "title").replace(/<[^>]*>/g, "");
    if (source && headline.endsWith(" - " + source)) headline = headline.slice(0, -(source.length + 3));
    let url = tag(item, "link");
    // Bing wraps links in a click-tracking address; use the article's own address inside it
    if (/bing\.com\/news\/apiclick/i.test(url)) { try { url = new URL(url).searchParams.get("url") || url; } catch {} }
    const when = Date.parse(tag(item, "pubDate"));
    if (!headline || !/^https:\/\//.test(url)) continue;
    const site = hostOf(srcUrl) || hostOf(url);
    const summary = tag(item, "description").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    out.push({ headline, url, source: (OUTLET_NAMES[site] || source || site).replace(/\.com$/, ""), site, created_at: isFinite(when) ? new Date(when).toISOString() : null,
      summary: /news\.google\.com/.test(url) ? "" : summary.slice(0, 300) });
  }
  return out;
}
export const parseGoogleNews = (xml) => parseRss(xml);

const downUntil = {}; // a source that just failed is skipped for a few minutes (per isolate)
/** Test helper: forget cached news and source failures. */
export function resetNewsState() { for (const k in downUntil) delete downUntil[k]; newsMemo.clear(); }
async function getRss(name, url) {
  if (downUntil[name] > Date.now()) throw new Error(`${name} skipped`);
  const res = await fetch(url, { signal: AbortSignal.timeout(name === "google" ? 2500 : 4000), headers: { "User-Agent": BROWSER_UA, Accept: "application/rss+xml, application/xml;q=0.9, */*;q=0.5", "Accept-Language": "en-US,en;q=0.8" } });
  if (!res.ok) { if (res.status === 429 || res.status >= 500) downUntil[name] = Date.now() + 5 * 60e3; throw new Error(`${name} ${res.status}`); }
  const text = await res.text();
  if (!text.includes("<rss") && !text.includes("<channel")) throw new Error(`${name} non-rss`);
  return text;
}
const TOP_SITES = ["reuters.com", "bloomberg.com", "wsj.com", "ft.com", "cnbc.com", "marketwatch.com", "barrons.com", "apnews.com"];
const siteFilter = (sites = NEWS_SITES) => `(${sites.map((d) => "site:" + d).join(" OR ")})`;
const googleNews = async (terms, days) => parseRss(await getRss("google", "https://news.google.com/rss/search?" +
  new URLSearchParams({ q: `${terms} when:${days}d ${siteFilter()}`, hl: "en-US", gl: "US", ceid: "US:en" })));
// Bing takes the same site filter; results are checked again by the article's own address
const bingNews = async (terms, sites) => parseRss(await getRss("bing", "https://www.bing.com/news/search?" +
  new URLSearchParams({ q: `${terms} ${siteFilter(sites)}`, format: "rss", mkt: "en-US" }))).filter((n) => isMajor(n.site));
// Yahoo Finance's per-symbol feed: always about the right ticker; links to other sites are kept only for major outlets
const yahooNews = async (symbol, isCrypto) => parseRss(await getRss("yahoo", "https://feeds.finance.yahoo.com/rss/2.0/headline?" +
  new URLSearchParams({ s: isCrypto ? symbol + "-USD" : symbol.replace(".", "-"), region: "US", lang: "en-US" })))
  .filter((n) => isMajor(n.site)).map((n) => ({ ...n, source: OUTLET_NAMES[n.site] || n.source }));

const GENERIC_FIRST = new Set(("american,america,united,first,general,international,national,global,advanced,new,old,china,chinese,japan,taiwan,india," +
  "indonesia,korea,canadian,canada,british,europe,european,texas,pacific,atlantic,southern,northern,western,eastern,bank,energy,applied,digital," +
  "data,power,health,the,royal,golden,blue,green,red,silver,smart,super,micro,united,us,u.s.,world,universal,standard,service,public").split(","));
async function majorNews(symbol, name, isCrypto, limit) {
  const key = `${symbol}|${name}|${limit}`, hit = newsMemo.get(key);
  if (hit && Date.now() - hit.at < 10 * 60e3) return hit.items;
  // Quote the name and ticker so "Apple" doesn't match fruit stories; coins search by name alone.
  const terms = isCrypto ? `"${name || symbol}"` : name && name.toUpperCase() !== symbol ? `("${name}" OR "${symbol} stock")` : `"${symbol} stock"`;
  const errors = [], vias = [];
  let items = [];
  const add = async (name, fn) => {
    try { const r = await fn(); if (r.length) { items = items.concat(r.map((n) => ({ ...n, via: name }))); vias.push(name); } }
    catch (e) { errors.push(String(e.message || e)); }
  };
  // Bing reads plain words best ("Microsoft", "Ecovyst"); quoted OR queries get loose results
  const bingTerms = name ? name.split(" ").slice(0, 2).join(" ") : isCrypto ? symbol : `${symbol} stock`;
  // Google and Bing run side by side (Google often refuses cloud servers)
  await Promise.all([add("google", () => googleNews(terms, 7)), add("bing", () => bingNews(bingTerms, TOP_SITES)), add("bing", () => bingNews(bingTerms, NEWS_SITES))]);
  if (items.length < 4) await add("yahoo", () => yahooNews(symbol, isCrypto));
  // Keep only stories that name the company (or coin) or its ticker
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // One distinctive word is enough ("Palantir"); a generic first word ("Indonesia Energy") needs the two-word phrase
  const words = name.split(" ").filter(Boolean), first = (words[0] || "").replace(/'s$/i, "");
  const phrase = GENERIC_FIRST.has(first.toLowerCase()) && words.length > 1 ? words.slice(0, 2).join(" ") : first;
  const nameRe = phrase.length >= 3 ? new RegExp(`\\b${esc(phrase)}`, "i") : null, tickRe = new RegExp(`\\b${esc(symbol)}\\b`);
  items = items.filter((n) => { const t = `${n.headline} ${n.summary}`; return (nameRe && nameRe.test(t)) || tickRe.test(t); });
  const seen = new Set();
  items = items.filter((n) => { const k = n.url.split("?")[0] + "|"; const h = n.headline.toLowerCase(); if (seen.has(k) || seen.has(h)) return false; seen.add(k); seen.add(h); return true; })
    .sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0)).slice(0, limit);
  if (!items.length && errors.length) throw new Error(errors.join("; "));
  newsMemo.set(key, { at: Date.now(), items });
  if (newsMemo.size > 300) newsMemo.delete(newsMemo.keys().next().value);
  return items;
}

// ---------- Period history for the heatmap ----------
// For each symbol: the last daily close on or before `start` (the period's
// reference price) and, when `end` is given, the last close on or before `end`.
// Only two short windows of daily bars are fetched, however long the period.
const DAY = 864e5;
const isoDay = (t) => new Date(t).toISOString().slice(0, 10);
function lastCloses(bars, keys) {
  const out = {};
  for (const k of keys) {
    const list = bars?.[k];
    if (list?.length) { const b = list[list.length - 1]; out[k] = { d: String(b.t).slice(0, 10), c: b.c }; }
  }
  return out;
}
async function barsWindow(url, params, headers, keys) {
  // Multi-symbol daily bars for a short window; follows pages (rarely more than one)
  const all = {};
  let token = null, guard = 0;
  do {
    const p = new URLSearchParams(params);
    if (token) p.set("page_token", token);
    const res = await fetch(`${url}?${p}`, { headers });
    if (!res.ok) throw Object.assign(new Error("upstream " + res.status), { status: res.status });
    const j = await res.json();
    for (const [k, list] of Object.entries(j.bars ?? {})) (all[k] ??= []).push(...list);
    token = j.next_page_token;
  } while (token && ++guard < 5);
  return lastCloses(all, keys);
}

/**
 * Handle one API request.
 * @param {Request} request
 * @param {{ALPACA_KEY_ID?: string, ALPACA_SECRET?: string, TWELVEDATA_KEY?: string, FRED_KEY?: string}} env
 * @param {string} route  the path segment after /api/
 * @returns {Promise<Response>}
 */
export async function handleApi(request, env, route) {
  if (request.method !== "GET" && request.method !== "HEAD") return fail("Method not allowed.", 405);
  const q = new URL(request.url).searchParams;
  // Trim so a stray space or line break pasted into a secret doesn't break auth
  const keyId = env.ALPACA_KEY_ID?.trim();
  const secret = env.ALPACA_SECRET?.trim();
  const tdKey = env.TWELVEDATA_KEY?.trim();
  const fredKey = env.FRED_KEY?.trim();
  const hasAlpaca = !!(keyId && secret);
  const alpHeaders = { "APCA-API-KEY-ID": keyId ?? "", "APCA-API-SECRET-KEY": secret ?? "" };

  switch (route) {
    case "health":
      return json({ alpaca: hasAlpaca, td: !!tdKey, indexes: !!fredKey, push: !!env.DB, email: !!env.RESEND_API_KEY?.trim(), emailBackup: !!(env.MAILJET_API_KEY?.trim() && env.MAILJET_SECRET_KEY?.trim()) }, 200, noStore);

    case "snapshots": {
      if (!hasAlpaca) return fail("Live prices aren't set up on this site yet.", 503);
      const symbols = list(q.get("symbols"), TICKER, MAX_STOCKS);
      if (!symbols.length) return fail("No valid symbols requested.", 400);
      // Per-symbol sharing: snapshots fetched in the last 3 s (by any visitor this
      // Worker instance served) are reused; only the rest are asked of Alpaca, in one call.
      const now = Date.now(), out = {}, misses = [];
      for (const s of symbols) {
        const m = snapMemo.get(s);
        if (m && now - m.at < SNAP_TTL) { if (m.data) out[s] = m.data; } else misses.push(s);
      }
      if (misses.length) {
        const res = await fetch(`${ALP}/v2/stocks/snapshots?` + new URLSearchParams({ symbols: misses.join(","), feed: "iex" }), { headers: alpHeaders });
        if (!res.ok) return relay(res, 3, [keyId, secret]);
        const j = await res.json();
        const map = j.snapshots ?? j;
        for (const s of misses) {
          const data = map[s] ?? null; // remember unknown symbols too, so they aren't re-asked every poll
          snapMemo.delete(s); snapMemo.set(s, { at: now, data });
          if (data) out[s] = data;
        }
        while (snapMemo.size > 3000) snapMemo.delete(snapMemo.keys().next().value);
      }
      return json(out, 200, { ...cached(3), "X-Cache-Shared": String(symbols.length - misses.length) });
    }

    case "bars": {
      if (!hasAlpaca) return fail("Price history isn't set up on this site yet.", 503);
      const symbol = q.get("symbol") ?? "";
      if (!TICKER.test(symbol)) return fail("Unsupported symbol.", 400);
      const p = copy(q, ["timeframe", "start", "end", "limit", "sort", "page_token", "adjustment"]);
      p.set("feed", "sip");
      const tf = p.get("timeframe") ?? "";
      const seconds = tf.endsWith("Min") ? 120 : tf.endsWith("Hour") ? 900 : 3600;
      const res = await fetch(`${ALP}/v2/stocks/${encodeURIComponent(symbol)}/bars?${p}`, { headers: alpHeaders });
      return relay(res, seconds, [keyId, secret]);
    }

    case "crypto": {
      const pairs = list(q.get("symbols"), PAIR, MAX_PAIRS);
      if (!pairs.length) return fail("No valid crypto pairs requested.", 400);
      const res = await fetch(`${ALP}/v1beta3/crypto/us/snapshots?` + new URLSearchParams({ symbols: pairs.join(",") }), {
        headers: hasAlpaca ? alpHeaders : undefined,
      });
      return relay(res, 3, [keyId, secret]);
    }

    case "asset": {
      if (!hasAlpaca) return fail("Symbol lookup isn't set up on this site yet.", 503);
      const symbol = (q.get("symbol") ?? "").toUpperCase();
      const isPair = PAIR.test(symbol);
      if (!isPair && !TICKER.test(symbol)) return fail("That doesn't look like a ticker symbol.", 400);
      const res = await fetch(`${TRADING}/v2/assets/${encodeURIComponent(symbol)}`, { headers: alpHeaders });
      if (res.status === 404) return fail(isPair ? `No crypto found for ${symbol.split("/")[0]}.` : `No US stock or ETF found for ${symbol}.`, 404);
      if (!res.ok) return fail("Symbol lookup failed. Try again in a moment.", 502);
      const a = await res.json();
      return json({ symbol: a.symbol, name: a.name, exchange: a.exchange, assetClass: a.class, status: a.status }, 200, cached(86400));
    }

    case "news": {
      // symbol: a stock ticker or a coin pair (BTC/USD). "symbols" is the v1.x name, still accepted.
      const raw = (q.get("symbol") ?? q.get("symbols") ?? "").toUpperCase().split(",")[0];
      const isCrypto = PAIR.test(raw);
      if (!isCrypto && !TICKER.test(raw)) return fail("No valid symbol requested.", 400);
      const symbol = isCrypto ? raw.split("/")[0] : raw;
      const name = searchName(q.get("name"));
      const limit = Math.min(20, Math.max(1, parseInt(q.get("limit") ?? "12", 10) || 12));
      let why = "no results";
      try {
        const items = await majorNews(symbol, name, isCrypto, limit);
        if (items.length) return json({ provider: [...new Set(items.map((n) => n.via))].join("+"), news: items }, 200, cached(600));
      } catch (e) { why = String(e.message || e).slice(0, 160); }
      if (!hasAlpaca) return json({ provider: "none", news: [] }, 200, cached(300));
      const res = await fetch(`${ALP}/v1beta1/news?` + new URLSearchParams({ symbols: isCrypto ? symbol + "USD" : symbol, limit: String(limit), sort: "desc" }), { headers: alpHeaders });
      if (!res.ok) return json({ provider: "none", news: [] }, 200, cached(120));
      const j = await res.json().catch(() => ({}));
      return json({ provider: "alpaca", fallback: why, news: (j.news ?? []).slice(0, limit) }, 200, cached(300));
    }

    case "logo": {
      // Logos come from Financial Modeling Prep's public image set (no key). Only
      // raster images are passed on, never SVG, so nothing scriptable is served.
      const raw = (q.get("symbol") ?? "").toUpperCase();
      const file = PAIR.test(raw) ? raw.replace("/", "") : TICKER.test(raw) ? raw : null;
      if (!file) return fail("No valid symbol requested.", 400);
      const res = await fetch(`https://financialmodelingprep.com/image-stock/${encodeURIComponent(file)}.png`).catch(() => null);
      const type = res?.headers.get("content-type") ?? "";
      if (!res?.ok || !/^image\/(png|jpeg|webp|gif)$/.test(type.split(";")[0].trim())) {
        return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400", ...SECURITY } });
      }
      const body = await res.arrayBuffer();
      if (body.byteLength > 512 * 1024) return fail("Logo too large.", 502);
      return new Response(body, { status: 200, headers: {
        "content-type": type.split(";")[0].trim(), "Cache-Control": "public, max-age=604800, s-maxage=604800",
        "Content-Security-Policy": "default-src 'none'", ...SECURITY } });
    }

    case "indexes": {
      if (!fredKey || !hasAlpaca) return fail("Index points aren't set up on this site yet.", 503);
      const data = await indexCalibration(fredKey, alpHeaders);
      if (!Object.keys(data).length) return fail("Index data is temporarily unavailable.", 502);
      return json(data, 200, cached(3 * 3600));
    }

    case "history": {
      const raw = (q.get("symbols") ?? "").toUpperCase().split(",");
      const stocks = [...new Set(raw.filter((s) => TICKER.test(s)))].slice(0, MAX_STOCKS);
      const coins = [...new Set(raw.filter((s) => PAIR.test(s)))].slice(0, MAX_PAIRS);
      if (!stocks.length && !coins.length) return fail("No valid symbols requested.", 400);
      if (stocks.length && !hasAlpaca) return fail("Price history isn't set up on this site yet.", 503);
      const DATE = /^\d{4}-\d{2}-\d{2}$/;
      const start = q.get("start") ?? "", end = q.get("end") ?? "";
      const startT = Date.parse(start + "T23:59:59Z"), endT = end ? Date.parse(end + "T23:59:59Z") : null;
      if (!DATE.test(start) || !isFinite(startT) || startT < Date.parse("2016-01-01") || startT > Date.now()) return fail("Pick a start date from 2016 onwards.", 400);
      if (end && (!DATE.test(end) || !isFinite(endT) || endT <= startT)) return fail("The end date must be after the start date.", 400);
      // Stock bars on the free plan must be at least 15 minutes old
      const latest = Date.now() - 16 * 60e3;
      const win = (t) => ({ start: isoDay(t - 10 * DAY), end: new Date(Math.min(t, latest)).toISOString() });
      const stockQ = (t) => ({ symbols: stocks.join(","), timeframe: "1Day", ...win(t), adjustment: "all", feed: "sip", limit: "10000" });
      const coinQ = (t) => ({ symbols: coins.join(","), timeframe: "1Day", ...win(t), limit: "10000" });
      const jobs = [];
      const out = {};
      const put = (part, rows) => { for (const [k, v] of Object.entries(rows)) (out[k] ??= {})[part] = v; };
      for (const [part, t] of [["start", startT], ...(endT ? [["end", endT]] : [])]) {
        if (stocks.length) jobs.push(barsWindow(`${ALP}/v2/stocks/bars`, stockQ(t), alpHeaders, stocks).then((r) => put(part, r)));
        if (coins.length) jobs.push(barsWindow(`${ALP}/v1beta3/crypto/us/bars`, coinQ(t), hasAlpaca ? alpHeaders : undefined, coins).then((r) => put(part, r)));
      }
      try { await Promise.all(jobs); }
      catch (e) { return fail(e.status === 403 || e.status === 401 ? "The data key was rejected." : "Price history is temporarily unavailable.", 502); }
      // A finished period never changes; one that runs to today refreshes hourly
      return json(out, 200, cached(endT && endT < Date.now() - DAY ? 86400 : 3600));
    }

    case "quote": {
      if (!tdKey) return fail("OTC quotes aren't set up on this site yet.", 503);
      const symbol = q.get("symbol") ?? "";
      if (!TICKER.test(symbol)) return fail("Unsupported symbol.", 400);
      const res = await fetch("https://api.twelvedata.com/quote?" + new URLSearchParams({ symbol, apikey: tdKey }));
      return relay(res, 120, [tdKey]);
    }

    case "td": {
      if (!tdKey) return fail("Long-range history isn't set up on this site yet.", 503);
      const symbol = q.get("symbol") ?? "";
      if (!TICKER.test(symbol) && !PAIR.test(symbol)) return fail("Unsupported symbol.", 400);
      const p = copy(q, ["symbol", "interval", "outputsize", "start_date", "order"]);
      p.set("apikey", tdKey);
      const iv = p.get("interval") ?? "";
      const seconds = iv.endsWith("min") ? 300 : iv.endsWith("h") ? 900 : 3600;
      const res = await fetch("https://api.twelvedata.com/time_series?" + p);
      return relay(res, seconds, [tdKey]);
    }
  }
  return fail("Not found.", 404);
}
