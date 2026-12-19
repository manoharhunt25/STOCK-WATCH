<p align="center"><img src="assets/logo-wordmark.png" alt="STOCK WATCH" width="520"></p>

# STOCK Watch

[![Version](https://img.shields.io/badge/version-2.1.0-2f6fd6)](CHANGELOG.md)
[![Cloudflare Workers](https://img.shields.io/badge/hosted%20on-Cloudflare%20Workers-f38020)](https://developers.cloudflare.com/workers/)

A live market board you build yourself. Add the stocks, ETFs and crypto you care about, group them into your own categories, arrange them by dragging, and set price alerts in both directions.

**Live site:** https://stockwatch.m7labs.dev (Cloudflare Workers, `stock-watch` Worker; also at stock-watch.m7-labs.workers.dev). Works on laptops and phones, with nothing to install. The previous Netlify deployment at https://stockwatch-m7.netlify.app is kept as a fallback.

Every visitor starts with an empty board. Boards, categories and alerts are saved in each visitor's own browser, so you can share the link and everyone gets their own. Nobody needs an API key: the data keys live on the server.

**New in 2.1:** a **Forecast** tab with ranges of odds for each symbol, and one list as the default board (grouping by category is now optional).

**New in 2.0:** a redesigned interface with a light/dark toggle, company and coin logos, a heatmap of your whole portfolio for any period, paper trading, headlines from major outlets, "as of" ages on every card, and price alerts that reach your phone or computer even when STOCK Watch is closed. See the [changelog](CHANGELOG.md).

## Screenshots

<p align="center"><img src="docs/screenshots/dashboard-dark.png" alt="STOCK Watch in the dark theme: Nasdaq-100, Dow Jones and S&amp;P 500 in index points, then the board as one list of cards with company logos, prices, day change and sparklines" width="100%"></p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/forecast-dark.png" alt="Apple's Forecast tab: price over the past three months, then a cone showing the 50% and 80% ranges for the next month, with a table for one week, one month and three months and the past accuracy of each range"><br><sub><b>Forecast.</b> Where the price could be in a week, a month or three months, as ranges of odds, with a self-check of past accuracy.</sub></td>
    <td width="50%"><img src="docs/screenshots/heatmap-dark.png" alt="Heatmap of the board over one year, tiles coloured green for gains and red for losses, with a hover card for NVIDIA"><br><sub><b>Heatmap</b> of the whole board or chosen symbols, for any period.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/dashboard-light.png" alt="The board in the light theme with Group by category turned on: Big Tech, Chips, AI &amp; Cloud and Crypto sections with filter chips"><br><sub><b>Light theme, grouped by category.</b> One list is the default; turn on <b>Group by category</b> for sections.</sub></td>
    <td width="50%"><img src="docs/screenshots/paper-dark.png" alt="Paper trading view with account value, cash, invested amount, gains, a positions table and order history"><br><sub><b>Paper trading</b> with pretend cash at live prices.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/news-light.png" alt="Apple detail view with recent headlines from major outlets"><br><sub><b>News from major outlets</b>, with outlet badges and age.</sub></td>
    <td width="50%"><img src="docs/screenshots/backtest-dark.png" alt="Backtest of monthly investing in Apple over three years, portfolio value against amount invested"><br><sub><b>Backtesting</b> on daily prices, compared with buy and hold.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/phone-pair.png" alt="The board on a phone in dark and light themes: one-row add box, Filter &amp; sort button and two cards per row"><br><sub><b>On phones:</b> the board starts on the first screen, two cards per row.</sub></td>
    <td width="50%"></td>
  </tr>
</table>

<sub>Screenshots use real market data (Alpaca, FRED) and real headlines. Forecast ranges are estimates, not predictions. Not investment advice.</sub>

---

## Features

- **Your own board.** Add any US stock or ETF, or any crypto Alpaca supports, by name or ticker: type "apple", "nvidia" or "bitcoin" and pick from the dropdown, or type a ticker like TSLA. Name search runs in your browser over a list of about 5,900 US stocks and ETFs (`public/symbols.txt`, rebuilt with `node scripts/build-symbols.mjs`), so it's instant and costs no API calls. Each symbol is checked before it's added, and the company or coin name is filled in. Quick-add buttons and a sample watchlist help you get started. Remove a card with its **×**, and use **Undo** if you change your mind.
- **Import a list.** Paste tickers from anywhere (a spreadsheet, a broker's watchlist, a note) into **Import list**. Company names, prices and other text are ignored, coin tickers like BTC are added as crypto, familiar symbols are sorted into categories, and anything not found is reported. The sample watchlist can also be loaded from here at any time.
- **One list, or grouped.** The board shows every symbol in one list by default. Turn on **Group by category** (next to **Categories**) to see a section per category, with filter chips to focus on one; the choice is remembered.
- **Custom categories.** Create, rename and delete categories (for example "Long term", "Earnings this week", "Crypto"), and set a symbol's category in its detail view or when adding it.
- **Drag to arrange.** Drag cards to reorder them, on desktop or touch; with grouping on, drag them between categories too. Each card's detail view also has a category picker and **Move earlier / Move later** buttons.
- **Two-way price alerts.** For any symbol, set a *falls to* price below the current price, a *rises to* price above it, or both. When the price crosses a level you get an on-page alert, a browser notification and a short sound. Alert levels are drawn on the chart, and the **Alerts** panel lists every alert with its status. Triggered alerts turn off and can be turned back on.
- **Heatmap.** Switch the board to **Heatmap** to see every symbol as a tile coloured by how much it moved: red for losses, green for gains, deeper for bigger moves. Pick the period (1D, 5D, 1M, 3M, 6M, YTD, 1Y, 5Y or your own dates), the whole board, one category or hand-picked symbols, and equal-size tiles or tiles sized by **your holdings** (enter the shares you own in each symbol's detail view). Hover a tile, or tap it on a phone, for the logo, company name, the price at the start and end of the period, the change and your holding's value. Tiles are grouped by category, and the colour scale widens for longer periods.
- **Paper trading.** Practise with pretend money ($10,000, $100,000 or $1,000,000 to start). Open any symbol and use **Paper trade** to buy or sell at the live price (fractional amounts allowed). The **Paper trading** view shows account value, cash, positions with average cost and gains, closed-trade gains and your order history. Saved only in your browser; **Start over** resets it.
- **Notifications when the page is closed.** Turn on notifications in **Alerts** and your alerts reach that phone or computer even with STOCK Watch closed: the server checks prices every minute (stocks 4 a.m. to 8 p.m. ET on weekdays, crypto around the clock) and sends a standard web push notification. Tapping it opens that symbol. Works in Chrome, Edge and Firefox on desktop and Android, and in Safari on Mac; on iPhone and iPad, add STOCK Watch to the Home Screen first. No account or email needed.
- **Email alerts.** Prefer email? Enter your address under **Alerts by email**, confirm it from your inbox, and the same server check emails you when a level is crossed. Every email has a link to stop them.
- **Installable.** Add STOCK Watch to your phone's Home Screen or install it from the browser to use it like an app.
- **Live prices, light on requests.** While the page is in view during market hours, stocks refresh every 5 seconds and crypto every 5 seconds. In a background tab both slow to every 30 seconds, and when the market is closed stocks refresh every 5 minutes. Crypto comes straight from Alpaca's public feed, so it costs the server nothing. OTC stocks refresh every 2 minutes during market hours.
- **Price history.** Open any card for an interactive chart with **1D, 5D, 1M, 6M, YTD, 5Y and Lifetime** ranges, a hover tooltip, and range stats.
- **Forecast.** Open any card and choose **Forecast** to see where the price could be in 1 week, 1 month or 3 months, like a weather forecast: a likely range (50% chance) and a wide range (80% chance), drawn as a cone after the price chart. The ranges come from how much the price has moved day to day (recent days count more) and assume no trend up or down. A self-check replays the method over the past two years and shows how often the 80% range actually held. It shows odds, not a prediction, and isn't investment advice.
- **Backtesting.** Open any card and choose **Backtest** to test a trading rule on its daily prices over 1, 3 or 5 years or all available history. Built-in strategies: moving-average crossover (for example the 50/200 "golden cross"), RSI oversold/overbought, breakout to new highs, and monthly investing. Each result is compared with simply buying and holding, with total and yearly return, worst drop, number of trades, win rate, time invested, an approximate Sharpe ratio, an equity chart and recent trades. Settings and a per-trade cost are adjustable. Runs in the browser with no extra API keys.
- **News from major outlets.** The **News** view on each card lists the latest headlines about that company or coin from established outlets (Reuters, Bloomberg, CNBC, The Wall Street Journal, Financial Times, MarketWatch, Barron's, AP and others), searched through Google News and Bing News (plus Yahoo Finance's feed for the ticker), with outlet and age. Only stories that name the company, coin or ticker are shown. If those outlets have nothing recent, it falls back to Alpaca's news feed and says so.
- **Company logos.** Every card and detail view shows the company or coin logo; symbols without one get a coloured initials badge.
- **Freshness at a glance.** Each card shows how old its last trade is ("3m ago") once a quote is more than a minute old while its market is open, and the live dot turns amber after 5 minutes without trades.
- **Market strip.** Nasdaq-100, Dow Jones and S&P 500 in real index points: the latest official close from FRED, moved live with QQQ, DIA and SPY. Falls back to the ETF prices if `FRED_KEY` isn't set.
- **Sorting and search.** Keep your own order, or sort by biggest losers, biggest gainers, price or symbol, and filter by name.
- **Light and dark themes** with a toggle in the header. It follows the device setting until you pick one, and remembers your choice. The layout works on phones, with a swipeable market strip.

## How it works

```mermaid
flowchart LR
    B[Visitor's browser<br/>public/index.html<br/>board saved in localStorage] -->|/api/snapshots, /api/bars, /api/asset, /api/history<br/>/api/news, /api/logo, /api/indexes, /api/push<br/>/api/quote, /api/td| W[Cloudflare Worker<br/>src/worker.js → src/api.js]
    B -.->|crypto prices, public feed| A
    W -->|keys from secrets| A[Alpaca Market Data<br/>stocks, crypto, symbol lookup]
    W -->|key from secrets| T[Twelve Data<br/>OTC quotes, pre-2016 history]
    W -->|key from secrets| F[FRED<br/>official index closes]
    W --> N[Google News<br/>major-outlet headlines]
    W --> L[Financial Modeling Prep<br/>logos]
```

- **`public/index.html`** is the whole app: HTML, CSS and JavaScript in one file, with no build step. Drag and drop uses [SortableJS](https://github.com/SortableJS/Sortable) (MIT), served from `public/vendor/` rather than a third-party CDN. `public/_headers` sets the page's security headers.
- **`src/api.js`** holds all the API logic. It uses only web-standard `fetch`, `Request` and `Response`, so the same file runs on Cloudflare and Netlify. It accepts only well-formed symbols on fixed routes and marks short-lived responses as cacheable at the edge.
- **`src/worker.js`** is the Cloudflare entry point. Cloudflare serves `public/` directly; the Worker runs only for `/api/*` and shares cached responses between visitors.
- **`netlify/functions/api.mts`** is a thin Netlify wrapper around the same `src/api.js`, kept so the app can still be hosted on Netlify.
- When the page finds the API (`/api/health`), it hides the key fields. Opened as a local file, it uses keys entered on the page or in its `CONFIG` block.

### What's stored in the browser

Everything a visitor sets up is kept in `localStorage` under `sw.board.v2`:

```js
{
  items:  [{ key: "AAPL", sym: "AAPL", kind: "stock", name: "Apple Inc.", otc: false, cat: "k3x9a1" },
           { key: "BTC/USD", sym: "BTC", kind: "crypto", name: "Bitcoin", otc: false, cat: null }],
  cats:   [{ id: "k3x9a1", name: "Big Tech" }],
  alerts: [{ id: "…", key: "AAPL", dir: "below", price: 180, created: 1763900000000, fired: null }]
}
```

Array order is display order. Stocks added with v1.1's "Add stock" (`sw.custom`) are migrated automatically on first load.

### Data sources

| Data | Source | Notes |
|---|---|---|
| Live stock prices | Alpaca (IEX feed) | Free plan; real-time trades from the IEX exchange |
| Stock history | Alpaca (consolidated feed) | Free plan allows data older than 15 minutes; back to 2016 |
| Crypto prices and history | Alpaca crypto | Any X/USD pair Alpaca lists |
| Symbol lookup | Alpaca assets API | Confirms a ticker and returns its name and exchange |
| Search by name | `public/symbols.txt`, built from daily NASDAQ/NYSE/AMEX listings ([US-Stock-Symbols](https://github.com/rreichel3/US-Stock-Symbols)) plus popular ETFs | Searched in the browser; no API calls |
| News headlines | Google News and Bing News, limited to major outlets; Yahoo Finance ticker feed; Alpaca News last | No keys needed; cached 10 minutes |
| Logos | Financial Modeling Prep public logo images | No key needed; served through `/api/logo` and cached a week |
| Backtest prices | Alpaca daily bars (crypto from Alpaca's public feed; OTC from Twelve Data) | Same keys as the charts |
| OTC stock quotes | Twelve Data | Free plan: 8 requests/min, 800/day |
| Index closes (S&P 500, Dow, Nasdaq-100) | FRED, St. Louis Fed | Free key; refreshed every 3 hours and converted to live points through each index's ETF |
| Lifetime history before 2016 | Twelve Data | Same limits |

## Project structure

```
STOCK-WATCH/
├── public/
│   ├── index.html            # the page (served as static files)
│   ├── app.js                # the page's script
│   ├── theme.js              # applies the saved theme before first paint
│   ├── .well-known/security.txt  # where to report security problems
│   ├── _headers              # security headers for the page
│   ├── favicon.svg           # site icon (also favicon-32.png, apple-touch-icon.png, icon-*.png)
│   ├── sw.js                 # service worker that shows push notifications
│   ├── manifest.webmanifest  # lets people install the app
│   └── vendor/               # SortableJS (MIT), self-hosted
├── src/
│   ├── api.js                # API logic shared by both hosts
│   ├── push.js               # notifications: Web Push, alert checks every minute
│   └── worker.js             # Cloudflare Worker entry point (requests + Cron Trigger)
├── netlify/
│   └── functions/
│       └── api.mts           # Netlify wrapper around src/api.js
├── wrangler.jsonc            # Cloudflare Workers config
├── docs/
│   └── screenshots/          # images used in this README
├── assets/                   # logo files
├── netlify.toml              # Netlify config
├── package.json              # version and dev tooling
├── CHANGELOG.md              # release notes
└── README.md
```

## Setup

### 1. Get free API keys

- **Alpaca:** sign up at [alpaca.markets](https://app.alpaca.markets/signup) (no funding needed). In the **Paper** account, open **API Keys**, click **Generate**, and copy the Key ID and Secret. The Secret is shown only once.
- **Twelve Data** (optional, for OTC stocks and pre-2016 history): sign up at [twelvedata.com](https://twelvedata.com/register) and copy your API key.

### 2. Deploy on Cloudflare (recommended, free)

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Go to **Workers & Pages → Create → Import a repository**, connect GitHub and pick this repository. The Worker name must be `stock-watch` (or change `name` in `wrangler.jsonc` to match). Leave the build command empty; the deploy command is `npx wrangler deploy`.
3. Open the Worker's **Settings → Variables and Secrets**, choose **Add**, set the type to **Secret** (not Text), and add:

| Name | Value |
|---|---|
| `ALPACA_KEY_ID` | Alpaca Key ID (starts with `PK`) |
| `ALPACA_SECRET` | Alpaca Secret |
| `TWELVEDATA_KEY` | Twelve Data API key (optional) |
| `FRED_KEY` | FRED API key for index points (optional; free at fredaccount.stlouisfed.org/apikeys) |
| `RESEND_API_KEY` | Resend API key for email alerts (optional; needs a verified sending domain) |
| `MAILJET_API_KEY`, `MAILJET_SECRET_KEY` | Mailjet keys, used when Resend fails (optional) |

4. **Notifications (optional):** create a D1 database (**Storage & Databases → D1 → Create**), put its ID in the `d1_databases` entry in `wrangler.jsonc` (binding `DB`), and create the tables with the SQL at the top of `src/push.js`. The every-minute Cron Trigger is already in `wrangler.jsonc`. No keys are needed; without a database the notifications option is simply hidden. `/api/push?do=status` shows when the check last ran. Email alerts also need the database plus `RESEND_API_KEY` (or the Mailjet keys); change the sender address in `EMAIL_FROM` in `src/push.js` to one on your own verified domain.
5. Every push to `main` deploys automatically. Check the setup at `https://<your-worker>.workers.dev/api/health`, which should return `{"alpaca":true,"td":true}`.

On the Workers Free plan, function requests are limited to 100,000 a day (static files are free and unlimited). With the refresh rates above, one tab open during market hours uses about 720 requests an hour.

### Alternative: deploy on Netlify

Add the same three values under **Project configuration → Environment variables** (tick **Contains secret values**), then deploy with Node.js installed:

```bash
npx netlify-cli login
npx netlify-cli deploy --prod --build --site <your-site-id>
```

Netlify reads environment variables at deploy time, so redeploy after changing a key. On Netlify's credit-based Free plan the site pauses for the rest of the month once its credits run out.

### Run locally

Open `public/index.html` in a browser, paste your keys into the fields at the top, and click **Connect**. Keys entered this way stay in that browser.

## Backtesting: how it works

- Prices are daily closes, adjusted for splits and dividends for US stocks. Indicators are given about 300 trading days of history before the test window starts, so a 200-day average is ready on day one.
- Signals are decided at a day's close and the position changes at that close; the return of the following day is the first one earned. A strategy never uses a price it couldn't have known (there is no look-ahead).
- Every position strategy starts with $10,000 and is either fully invested or fully in cash. The optional cost per trade is taken each time the position changes.
- Monthly investing buys a fixed amount on the first trading day of each month and never sells. It's compared with investing the same total on the first day.
- Results are hypothetical. They ignore taxes, spreads and slippage beyond the cost you set, and past performance doesn't predict future results.

## Price alerts: how they behave

- An alert checks each live price update. A *falls to* alert fires when the price is at or below the level; a *rises to* alert fires at or above it.
- When creating an alert, the falls-to price must be below the current price and the rises-to price above it, so an alert can't fire the instant it's set.
- Alerts are one-shot: after firing they switch off. Use **Turn back on** in the alert list to re-arm one.
- Browser notifications are requested the first time you set an alert. If they're blocked, alerts still appear on the page.
- Alerts run while STOCK Watch is open in a browser tab (it can be in the background).
- With **notifications turned on**, the server also watches your alerts and sends a push notification within about a minute of a level being crossed, even when the page is closed. Each device you want alerts on needs notifications turned on once.
- The page keeps the server's copy in step: adding, deleting or re-arming an alert updates it, and alerts the server already sent show as triggered next time you open the page. An alert triggered on the page and on the server uses the same notification, so you don't get it twice.
- OTC stocks (priced by Twelve Data) alert only while the page is open.

## Versioning and contributing

- Releases follow [Semantic Versioning](https://semver.org) and are tagged `vMAJOR.MINOR.PATCH`. See [CHANGELOG.md](CHANGELOG.md) for what changed in each release.
- Work happens on short-lived branches (`feature/…`, `fix/…`) merged into `main`; `main` is always what's deployed.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `docs:`, `chore:`).
- When releasing, update the version in `package.json` and `VERSION` in `public/index.html`, add a CHANGELOG entry, and tag the merge commit.

## Security

- **Keys stay on the server.** API keys are stored only as Cloudflare secrets (or Netlify environment variables) and used by the server code. They never reach the browser and have never been committed to this repository.
- **Narrow API.** The proxy accepts only GET requests to fixed routes with well-formed symbols (at most 80 stocks or 40 crypto pairs per request), so it can't be used as a general relay. Provider keys are trimmed, and any provider error that repeats a key has it removed before it reaches the browser. The edge cache keys only on the parameters a route reads, so random extra parameters can't be used to skip the cache.
- **Rate limits.** On Cloudflare, each visitor (by IP) is limited to 150 API requests a minute, and 20 a minute for the Twelve Data routes, which protects the shared daily quotas from scripted abuse. Normal use is about 12 a minute.
- **Shared caching.** Live snapshots are cached per symbol for 3 seconds inside the Worker, so visitors watching the same tickers share one request to Alpaca even when their boards differ. Symbol lists are sorted so identical boards send identical requests, which also lets Cloudflare's edge cache share them on the custom domain (stockwatch.m7labs.dev).
- **Logos are images only.** `/api/logo` passes on PNG, JPEG, WebP or GIF only (never SVG), under 512 KB, with `Content-Security-Policy: default-src 'none'`, so nothing scriptable is ever served from the site's origin.
- **Browser hardening.** The page runs no inline script: its Content Security Policy allows only the site's own script files (`script-src 'self'`), only the data providers it talks to, and no framing (clickjacking), plugins or form submissions elsewhere. The page also sends HSTS (with subdomains), `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy: same-origin`, and turns off camera, microphone, location, payment and device APIs. API responses carry `Content-Security-Policy: default-src 'none'`, `nosniff`, `Cross-Origin-Resource-Policy: same-origin` and `Referrer-Policy: no-referrer`. No third-party scripts are loaded.
- **Abuse limits on sign-ups.** Each visitor (by a one-way hash of the IP address, never the address itself) can ask for 5 confirmation emails and add 20 new notification devices a day. The site sends at most 40 confirmation emails a day, so alert emails always have room in the daily 90. Old counters are deleted daily.
- **Untrusted text.** Names, headlines and messages from the data providers, and anything saved in the browser, are inserted as text rather than HTML. News links are only followed if they are ordinary web addresses, and open in a new tab without access to the page.
- **Private boards.** Visitors' boards and categories never leave their browser. Alerts stay in the browser too, unless the visitor turns on notifications: then the server stores that browser's push address and its alerts (symbol, direction and price only) in Cloudflare D1. No names or accounts. Turning notifications off deletes both.
- **Email addresses** are stored only for visitors who sign up for email alerts, together with their alerts, and get mail only after the owner confirms from the inbox. Unconfirmed sign-ups are deleted after 7 days; the stop link in every email deletes the address at once. Addresses are never shown, shared or used for anything else.
- **Push notifications.** Messages are encrypted end to end to the visitor's browser (RFC 8291) and signed with the site's own VAPID key (RFC 8292), which the Worker generates on first use and keeps in D1, so there is no push secret to manage. Subscriptions are accepted only for the browser makers' push services (Google, Mozilla, Apple, Microsoft), only from the site's own pages, and push addresses that stop working are deleted automatically.
- **Reporting a problem:** see [SECURITY.md](SECURITY.md) (also linked from `/.well-known/security.txt`).
- **If a key is exposed**, regenerate it at the provider and update the secret on your host (on Netlify, redeploy afterwards).

## Known limitations

- Notifications with the page closed are checked once a minute, so they can arrive up to a minute after the price crosses. On iPhone and iPad they need STOCK Watch on the Home Screen (iOS 16.4 or later).
- Boards are per browser and don't sync between devices.
- In the heatmap, OTC stocks show only for 1D; longer periods use Alpaca history, which starts in 2016.
- Free live stock data comes from one exchange (IEX), so prices can differ by a few cents from the full market price.
- Alpaca history begins in 2016 (2021 for crypto); Twelve Data fills in older Lifetime data.
- Prices outside regular trading hours reflect the last trade.
- News comes from search results limited to major outlets, so very small companies may have little coverage (then Alpaca's feed is used). Google News often refuses requests from cloud servers, so most headlines arrive through Bing News.
- Index points are estimated from each index's ETF (official close × live ETF move). They usually land within a few points of the real index; on an ETF's ex-dividend day they can read about 0.3% low until FRED publishes that day's close.

## Disclaimer

For information and education only. This is not investment advice.
