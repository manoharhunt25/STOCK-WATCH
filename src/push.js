// Price alerts that reach people when STOCK Watch isn't open: standard Web Push
// (RFC 8030 / 8291 / 8292) with no third-party service.
//
//  - The Worker makes its own VAPID key pair on first use and keeps it in D1, so
//    there is no secret to configure and nothing sensitive in the repository.
//  - Browsers subscribe and send the alerts they want watched (/api/push).
//  - A Cron Trigger runs every minute, fetches prices for watched symbols,
//    and sends an encrypted push for every alert whose level was crossed.
//
// Storage (D1 binding DB). Tables:
//   CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
//   CREATE TABLE subs (id TEXT PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL);
//   CREATE TABLE alerts (sub_id TEXT NOT NULL, id TEXT NOT NULL, sym TEXT NOT NULL, kind TEXT NOT NULL, dir TEXT NOT NULL, price REAL NOT NULL, fired INTEGER, fired_px REAL, PRIMARY KEY (sub_id, id));
//   CREATE INDEX alerts_open ON alerts(sym) WHERE fired IS NULL;

const ALP = "https://data.alpaca.markets";
const TICKER = /^[A-Z][A-Z0-9.]{0,9}$/;
const PAIR = /^[A-Z0-9]{1,10}\/USD$/;
const SITE = "https://stockwatch.m7labs.dev";
const MAX_ALERTS_PER_SUB = 100;
const MAX_PUSHES_PER_RUN = 25; // stays inside the free plan's 50 subrequests per invocation

// Push services run by browser makers. Endpoints elsewhere are refused, so the
// Worker can't be used to send requests to arbitrary addresses.
const PUSH_HOSTS = ["fcm.googleapis.com", "android.googleapis.com", "push.services.mozilla.com", "web.push.apple.com", "notify.windows.com", "push.apple.com"];
export function validEndpoint(u) {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && !url.port && u.length < 1024 &&
      PUSH_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith("." + h));
  } catch { return false; }
}

// ---------- base64url and byte helpers ----------
const enc = new TextEncoder();
export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)), (c) => c.charCodeAt(0));
const concat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

// ---------- VAPID (RFC 8292) ----------
let vapidMemo = null;
async function vapidKeys(db) {
  if (vapidMemo) return vapidMemo;
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'vapid'").first();
  let jwk;
  if (row) jwk = JSON.parse(row.v);
  else {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    // INSERT OR IGNORE: if two requests race, the first key wins and both re-read it
    await db.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('vapid', ?)").bind(JSON.stringify(jwk)).run();
    jwk = JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'vapid'").first()).v);
  }
  const privateKey = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const publicKey = b64u(concat(new Uint8Array([4]), unb64u(jwk.x), unb64u(jwk.y))); // uncompressed point
  vapidMemo = { privateKey, publicKey };
  return vapidMemo;
}
async function vapidHeader(endpoint, keys) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.privateKey, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.publicKey}`;
}

// ---------- Message encryption (RFC 8291, aes128gcm) ----------
export async function encryptPayload(payload, p256dh, authSecret) {
  const uaPublic = unb64u(p256dh), auth = unb64u(authSecret);
  if (uaPublic.length !== 65 || auth.length !== 16) throw new Error("bad subscription keys");
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  // IKM = HKDF(auth, ecdh, "WebPush: info" || 0 || ua_public || as_public, 32)
  const prkKey = await hmac(auth, shared);
  const ikm = await hmac(prkKey, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plain = concat(enc.encode(payload), new Uint8Array([2])); // single record, delimiter 0x02
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, plain));
  const header = new Uint8Array(21); header.set(salt, 0); new DataView(header.buffer).setUint32(16, 4096); header[20] = 65;
  return concat(header, asPublic, cipher);
}

/** Send one push. Returns the push service's HTTP status (201 = accepted, 404/410 = subscription gone). */
export async function sendPush(sub, message, keys) {
  const body = await encryptPayload(JSON.stringify(message), sub.p256dh, sub.auth);
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidHeader(sub.endpoint, keys),
      "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
      TTL: "86400", Urgency: "high", Topic: String(message.tag || "alert").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32),
    },
    body,
  });
  return res.status;
}

// ---------- HTTP API: /api/push?do=key|subscribe|sync|test|unsubscribe ----------
const H = { "content-type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: H });

function cleanAlerts(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const a of list.slice(0, MAX_ALERTS_PER_SUB)) {
    const sym = String(a?.key ?? "").toUpperCase(), price = Number(a?.price), id = String(a?.id ?? "");
    const kind = PAIR.test(sym) ? "crypto" : TICKER.test(sym) ? "stock" : null;
    if (!kind || !/^[A-Za-z0-9_-]{1,40}$/.test(id) || !(a.dir === "above" || a.dir === "below") || !(price > 0 && price < 1e9)) continue;
    out.push({ id, sym, kind, dir: a.dir, price });
  }
  return out;
}

async function subFor(db, endpoint) {
  return endpoint ? db.prepare("SELECT id, endpoint, p256dh, auth FROM subs WHERE endpoint = ?").bind(endpoint).first() : null;
}

/** Replace a subscription's watched alerts; report (and forget) alerts the server already sent. */
async function syncAlerts(db, subId, alerts) {
  const fired = (await db.prepare("SELECT id, fired, fired_px FROM alerts WHERE sub_id = ? AND fired IS NOT NULL").bind(subId).all()).results ?? [];
  const firedIds = new Set(fired.map((f) => f.id));
  const stmts = [db.prepare("DELETE FROM alerts WHERE sub_id = ?").bind(subId)];
  for (const a of alerts) if (!firedIds.has(a.id)) {
    stmts.push(db.prepare("INSERT OR REPLACE INTO alerts (sub_id, id, sym, kind, dir, price) VALUES (?, ?, ?, ?, ?, ?)").bind(subId, a.id, a.sym, a.kind, a.dir, a.price));
  }
  stmts.push(db.prepare("UPDATE subs SET seen = ? WHERE id = ?").bind(Date.now(), subId));
  await db.batch(stmts);
  return fired.map((f) => ({ id: f.id, fired: f.fired, px: f.fired_px }));
}

/**
 * @param {Request} request
 * @param {{DB?: D1Database}} env
 */
export async function handlePush(request, env) {
  const db = env.DB;
  if (!db) return reply({ message: "Notifications aren't set up on this site." }, 503);
  const action = new URL(request.url).searchParams.get("do");

  if (request.method === "GET" && action === "key") {
    return reply({ key: (await vapidKeys(db)).publicKey });
  }
  if (request.method === "GET" && action === "status") {
    // Public health of the alert checker: when it last ran and what it found (no personal data)
    const row = await db.prepare("SELECT v FROM meta WHERE k = 'lastcheck'").first();
    const last = row ? JSON.parse(row.v) : null;
    const em = await db.prepare("SELECT v FROM meta WHERE k = 'emailcheck'").first();
    return reply({ lastCheck: last, healthy: !!last && last.ok && Date.now() - last.at < 3 * 60e3, emailCheck: em ? (({ keyTail, ...rest }) => rest)(JSON.parse(em.v)) : null });
  }
  if (request.method !== "POST") return reply({ message: "Method not allowed." }, 405);
  // Only this site's own pages may change subscriptions (blocks cross-site form posts)
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return reply({ message: "Forbidden." }, 403);
  if (!(request.headers.get("content-type") || "").includes("application/json")) return reply({ message: "Send JSON." }, 415);
  const raw = await request.text();
  if (raw.length > 64 * 1024) return reply({ message: "Too much data." }, 413);
  let body; try { body = JSON.parse(raw); } catch { return reply({ message: "Invalid JSON." }, 400); }
  const endpoint = String(body?.subscription?.endpoint ?? body?.endpoint ?? "");
  if (!validEndpoint(endpoint)) return reply({ message: "This browser's push address isn't supported." }, 400);

  if (action === "subscribe") {
    const k = body.subscription?.keys ?? {};
    try { if (unb64u(k.p256dh).length !== 65 || unb64u(k.auth).length !== 16) throw 0; } catch { return reply({ message: "Invalid subscription keys." }, 400); }
    const count = await db.prepare("SELECT COUNT(*) AS n FROM subs").first();
    const existing = await subFor(db, endpoint);
    if (!existing && count.n >= 5000) return reply({ message: "Notifications are full right now. Try again later." }, 503);
    const id = existing?.id ?? crypto.randomUUID();
    await db.prepare(`INSERT INTO subs (id, endpoint, p256dh, auth, created, seen) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, seen = excluded.seen`)
      .bind(id, endpoint, k.p256dh, k.auth, Date.now(), Date.now()).run();
    const fired = await syncAlerts(db, id, cleanAlerts(body.alerts));
    return reply({ ok: true, fired });
  }

  const sub = await subFor(db, endpoint);
  if (!sub) return reply({ message: "This browser isn't subscribed.", subscribed: false }, 404);

  if (action === "sync") return reply({ ok: true, fired: await syncAlerts(db, sub.id, cleanAlerts(body.alerts)) });

  if (action === "test") {
    const status = await sendPush(sub, { title: "Notifications are on", body: "STOCK Watch will alert you here when a price crosses one of your levels, even with the page closed.", tag: "test", url: "/" }, await vapidKeys(db));
    if (status === 404 || status === 410) await db.batch([db.prepare("DELETE FROM alerts WHERE sub_id = ?").bind(sub.id), db.prepare("DELETE FROM subs WHERE id = ?").bind(sub.id)]);
    return reply({ ok: status >= 200 && status < 300, status }, status >= 200 && status < 300 ? 200 : 502);
  }

  if (action === "unsubscribe") {
    await db.batch([db.prepare("DELETE FROM alerts WHERE sub_id = ?").bind(sub.id), db.prepare("DELETE FROM subs WHERE id = ?").bind(sub.id)]);
    return reply({ ok: true });
  }
  return reply({ message: "Unknown action." }, 400);
}

// ---------- Scheduled check (Cron Trigger, every minute) ----------
/** US stock trading window incl. pre- and after-hours, Mon–Fri 4:00–20:00 New York time. */
export function stockHoursOpen(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hourCycle: "h23" })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return !["Sat", "Sun"].includes(p.weekday) && +p.hour >= 4 && +p.hour < 20;
}
const fmtPx = (v) => "$" + (v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 2 }) : v >= 1 ? v.toFixed(2) : v.toPrecision(3));

/**
 * @param {{DB?: D1Database, ALPACA_KEY_ID?: string, ALPACA_SECRET?: string}} env
 * @returns {Promise<{checked: number, fired: number, sent: number}>}
 */
export async function runAlertCheck(env, now = new Date()) {
  const db = env.DB;
  if (!db) return { checked: 0, fired: 0, sent: 0 };
  const stocksOpen = stockHoursOpen(now);
  const open = (await db.prepare(`SELECT a.sub_id, a.id, a.sym, a.kind, a.dir, a.price, s.endpoint, s.p256dh, s.auth
    FROM alerts a JOIN subs s ON s.id = a.sub_id WHERE a.fired IS NULL ${stocksOpen ? "" : "AND a.kind = 'crypto'"} LIMIT 5000`).all()).results ?? [];
  if (!open.length) return { checked: 0, fired: 0, sent: 0 };

  // Latest prices: one call for all stocks (Alpaca, IEX), one for all coins (public feed)
  const prices = {};
  const stocks = [...new Set(open.filter((a) => a.kind === "stock").map((a) => a.sym))].slice(0, 300);
  const coins = [...new Set(open.filter((a) => a.kind === "crypto").map((a) => a.sym))].slice(0, 200);
  const key = env.ALPACA_KEY_ID?.trim(), secret = env.ALPACA_SECRET?.trim();
  if (stocks.length && key && secret) {
    const r = await fetch(`${ALP}/v2/stocks/snapshots?` + new URLSearchParams({ symbols: stocks.join(","), feed: "iex" }), { headers: { "APCA-API-KEY-ID": key, "APCA-API-SECRET-KEY": secret } }).catch(() => null);
    const j = r?.ok ? await r.json() : {};
    for (const [s, d] of Object.entries(j.snapshots ?? j)) { const p = d?.latestTrade?.p ?? d?.minuteBar?.c; if (p > 0) prices[s] = p; }
  }
  if (coins.length) {
    const r = await fetch(`${ALP}/v1beta3/crypto/us/latest/trades?` + new URLSearchParams({ symbols: coins.join(",") })).catch(() => null);
    const j = r?.ok ? await r.json() : {};
    for (const [s, t] of Object.entries(j.trades ?? {})) if (t?.p > 0) prices[s] = t.p;
  }

  const hits = open.filter((a) => { const p = prices[a.sym]; return p != null && (a.dir === "above" ? p >= a.price : p <= a.price); });
  if (!hits.length) return { checked: open.length, fired: 0, sent: 0 };

  // Mark first, then send: a slow or failed push must never cause a repeat alert
  const batch = hits.slice(0, MAX_PUSHES_PER_RUN);
  const ts = now.getTime();
  await db.batch(batch.map((a) => db.prepare("UPDATE alerts SET fired = ?, fired_px = ? WHERE sub_id = ? AND id = ? AND fired IS NULL").bind(ts, prices[a.sym], a.sub_id, a.id)));
  const keys = await vapidKeys(db);
  const gone = new Set();
  let sent = 0;
  await Promise.all(batch.map(async (a) => {
    const sym = a.sym.replace(/\/USD$/, ""), px = prices[a.sym];
    const msg = { title: `${sym} ${a.dir === "above" ? "rose to" : "fell to"} ${fmtPx(a.price)}`, body: `Now ${fmtPx(px)}. This alert is now off; turn it back on in STOCK Watch.`, tag: a.id, url: `/?open=${encodeURIComponent(a.sym)}` };
    try { const st = await sendPush(a, msg, keys); if (st === 404 || st === 410) gone.add(a.sub_id); else if (st < 300) sent++; } catch { /* counted as not sent */ }
  }));
  if (gone.size) {
    await db.batch([...gone].flatMap((id) => [db.prepare("DELETE FROM alerts WHERE sub_id = ?").bind(id), db.prepare("DELETE FROM subs WHERE id = ?").bind(id)]));
  }
  return { checked: open.length, fired: batch.length, sent };
}

// ---------- Email setup check ----------
// Every 6 hours (from the Cron Trigger), send one message to Resend's test inbox
// (delivered@resend.dev, which accepts mail and delivers it nowhere). This proves the
// key works and the sending domain is verified, without emailing a real person.
export const EMAIL_FROM = "STOCK Watch <alerts@m7labs.dev>";
export async function emailSetupCheck(env, now = Date.now()) {
  const db = env.DB, key = env.RESEND_API_KEY?.trim();
  if (!db) return null;
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'emailcheck'").first();
  const prev = row ? JSON.parse(row.v) : null;
  if (!key) { if (prev) await db.prepare("DELETE FROM meta WHERE k = 'emailcheck'").run(); return null; }
  if (prev && prev.keyTail === key.slice(-4) && now - prev.at < (prev.ok ? 6 * 3600e3 : 10 * 60e3)) return prev;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: EMAIL_FROM, to: ["delivered@resend.dev"], subject: "STOCK Watch email setup check", text: "Automatic check that STOCK Watch can send email." }),
  }).catch((e) => ({ ok: false, status: 0, json: async () => ({ message: String(e) }) }));
  const j = await res.json().catch(() => ({}));
  const note = { at: now, provider: "resend", ok: res.ok, status: res.status, message: res.ok ? "Resend accepted a test email from alerts@m7labs.dev." : String(j.message || j.name || "Request failed").slice(0, 200), keyTail: key.slice(-4) };
  await db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('emailcheck', ?)").bind(JSON.stringify(note)).run();
  return note;
}
