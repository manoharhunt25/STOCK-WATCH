// Builds public/symbols.txt: the US stock and ETF directory the page searches when you add a symbol by name.
// Source: daily NASDAQ/NYSE/AMEX listings published at github.com/rreichel3/US-Stock-Symbols, plus popular ETFs.
// Run: node scripts/build-symbols.mjs   (re-run now and then to pick up new listings)
// Line format: SYMBOL|Name|rank  (rank 0-300 from market cap; higher ranks first when names tie)
import { writeFileSync } from "node:fs";

const SRC = "https://raw.githubusercontent.com/rreichel3/US-Stock-Symbols/main";
const TICKER = /^[A-Z][A-Z0-9.]{0,9}$/;
const SKIP = /\b(warrants?|rights?|units?|preferred|depositary shares,|notes? due|debentures?|subordinated|trust preferred|%)/i;

// Popular ETFs (the listing feeds cover operating companies only). Rank stands in for fund size.
const ETFS = [
  ["SPY", "SPDR S&P 500 ETF Trust", 290], ["VOO", "Vanguard S&P 500 ETF", 288], ["IVV", "iShares Core S&P 500 ETF", 285],
  ["QQQ", "Invesco QQQ Trust (Nasdaq-100)", 287], ["VTI", "Vanguard Total Stock Market ETF", 284], ["DIA", "SPDR Dow Jones Industrial Average ETF", 270],
  ["IWM", "iShares Russell 2000 ETF", 272], ["QQQM", "Invesco Nasdaq-100 ETF", 255], ["SPLG", "SPDR Portfolio S&P 500 ETF", 255],
  ["RSP", "Invesco S&P 500 Equal Weight ETF", 250], ["VEA", "Vanguard FTSE Developed Markets ETF", 262], ["VWO", "Vanguard FTSE Emerging Markets ETF", 258],
  ["VXUS", "Vanguard Total International Stock ETF", 258], ["VT", "Vanguard Total World Stock ETF", 255], ["EFA", "iShares MSCI EAFE ETF", 255],
  ["EEM", "iShares MSCI Emerging Markets ETF", 250], ["ITOT", "iShares Core S&P Total US Stock Market ETF", 250], ["IJH", "iShares Core S&P Mid-Cap ETF", 255],
  ["IJR", "iShares Core S&P Small-Cap ETF", 252], ["MDY", "SPDR S&P MidCap 400 ETF Trust", 240], ["VUG", "Vanguard Growth ETF", 262],
  ["VTV", "Vanguard Value ETF", 260], ["SCHG", "Schwab US Large-Cap Growth ETF", 248], ["SPYG", "SPDR Portfolio S&P 500 Growth ETF", 245],
  ["VGT", "Vanguard Information Technology ETF", 258], ["SCHD", "Schwab US Dividend Equity ETF", 258], ["VIG", "Vanguard Dividend Appreciation ETF", 255],
  ["VYM", "Vanguard High Dividend Yield ETF", 250], ["JEPI", "JPMorgan Equity Premium Income ETF", 245], ["JEPQ", "JPMorgan Nasdaq Equity Premium Income ETF", 242],
  ["VNQ", "Vanguard Real Estate ETF", 245], ["XLK", "Technology Select Sector SPDR Fund", 255], ["XLF", "Financial Select Sector SPDR Fund", 252],
  ["XLE", "Energy Select Sector SPDR Fund", 245], ["XLV", "Health Care Select Sector SPDR Fund", 248], ["XLY", "Consumer Discretionary Select Sector SPDR Fund", 242],
  ["XLP", "Consumer Staples Select Sector SPDR Fund", 238], ["XLI", "Industrial Select Sector SPDR Fund", 240], ["XLU", "Utilities Select Sector SPDR Fund", 238],
  ["XLC", "Communication Services Select Sector SPDR Fund", 235], ["XLB", "Materials Select Sector SPDR Fund", 228], ["XLRE", "Real Estate Select Sector SPDR Fund", 225],
  ["SMH", "VanEck Semiconductor ETF", 248], ["SOXX", "iShares Semiconductor ETF", 240], ["XBI", "SPDR S&P Biotech ETF", 232],
  ["KRE", "SPDR S&P Regional Banking ETF", 228], ["ARKK", "ARK Innovation ETF", 230], ["AGG", "iShares Core US Aggregate Bond ETF", 255],
  ["BND", "Vanguard Total Bond Market ETF", 255], ["TLT", "iShares 20+ Year Treasury Bond ETF", 245], ["IEF", "iShares 7-10 Year Treasury Bond ETF", 235],
  ["SHY", "iShares 1-3 Year Treasury Bond ETF", 230], ["SGOV", "iShares 0-3 Month Treasury Bond ETF", 238], ["HYG", "iShares iBoxx High Yield Corporate Bond ETF", 232],
  ["LQD", "iShares iBoxx Investment Grade Corporate Bond ETF", 235], ["GLD", "SPDR Gold Shares", 258], ["IAU", "iShares Gold Trust", 245],
  ["SLV", "iShares Silver Trust", 238], ["USO", "United States Oil Fund", 220], ["UNG", "United States Natural Gas Fund", 210],
  ["IBIT", "iShares Bitcoin Trust ETF", 255], ["FBTC", "Fidelity Wise Origin Bitcoin Fund", 238], ["GBTC", "Grayscale Bitcoin Trust ETF", 232],
  ["ETHA", "iShares Ethereum Trust ETF", 232], ["BITO", "ProShares Bitcoin Strategy ETF", 215], ["TQQQ", "ProShares UltraPro QQQ", 240],
  ["SQQQ", "ProShares UltraPro Short QQQ", 225], ["SOXL", "Direxion Daily Semiconductor Bull 3X Shares", 228], ["UVXY", "ProShares Ultra VIX Short-Term Futures ETF", 210],
];

const clean = (n) => String(n)
  .replace(/\s+American Depositary (Shares?|Receipts?).*$/i, "")
  .replace(/\s+(Common Stock|Common Shares|Ordinary Shares|Capital Stock|Class [A-Z] Ordinary Shares|Shares of Beneficial Interest|Subordinate Voting Shares|New)\b.*$/i, "")
  .replace(/\s*\(The\)\s*/g, " ").replace(/\s+/g, " ").trim();
const rank = (cap) => { const c = parseFloat(cap); return c > 0 ? Math.max(0, Math.min(300, Math.round(300 * (Math.log10(c) - 6) / 7))) : 0; };

const out = new Map();
for (const ex of ["nasdaq", "nyse", "amex"]) {
  const res = await fetch(`${SRC}/${ex}/${ex}_full_tickers.json`);
  if (!res.ok) throw new Error(`${ex}: HTTP ${res.status}`);
  for (const r of await res.json()) {
    const sym = String(r.symbol).trim().replace("/", ".");
    if (!TICKER.test(sym) || SKIP.test(r.name)) continue;
    const name = clean(r.name);
    if (name && !out.has(sym)) out.set(sym, [sym, name, rank(r.marketCap)]);
  }
}
for (const [sym, name, rk] of ETFS) out.set(sym, [sym, name, rk]);
const rows = [...out.values()].sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0]));
if (rows.length < 3000) throw new Error(`Only ${rows.length} symbols; the source looks broken, so nothing was written.`);
writeFileSync(new URL("../public/symbols.txt", import.meta.url), rows.map((r) => r.join("|").replace(/\n/g, " ")).join("\n") + "\n");
console.log(`Wrote ${rows.length} symbols to public/symbols.txt`);
