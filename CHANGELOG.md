# Changelog

All notable changes to STOCK Watch are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/).

## [2.1.0] - 2026-12-19

### Added
- **Forecast tab** in each symbol's detail view, like a weather forecast for the price: a likely range (50% chance) and a wide range (80% chance) for 1 week, 1 month and 3 months (7, 30 and 90 days for crypto), drawn as a cone after the recent price line, with a plain-language summary, the typical daily move and a table of all three horizons.
  - The spread comes from daily volatility: half a recent-weighted average (RiskMetrics, λ = 0.94), half the past year. There is no trend: the middle of the range is today's price.
  - A **self-check** replays the method over the past two years and shows how often the 80% range held, says whether the range has run too narrow or too wide, and warns when the check rests on only a few separate periods.
  - Uses the same daily prices as **Backtest**, so it makes no extra API calls. Tested on simulated random walks, where the 80% range holds 79–81% of the time.
- **Group by category** switch next to **Categories**. Off by default.

### Changed
- **The board is one list by default**, with every symbol together. Category sections, filter chips and the category picker next to **Add** appear when **Group by category** is on; the choice is remembered. Dragging in the single list only reorders cards and keeps their categories.
- The heatmap's whole-board view follows the same setting: one group by default, grouped by category when grouping is on.
- README screenshots refreshed for the new interface: board, forecast, heatmap, paper trading, light theme with grouping, news, backtest and phones.

## [2.0.2] - 2026-12-19

### Changed
- **Phones: the board starts on the first screen.** The add box is one row (search and **Add**), with stock or crypto, category and a new **Filter & sort** button under it. Filter, sort, **Import list** and **Categories** open from that button, which shows a dot while a filter or sort is on.
- **Phones: two compact cards per row**, so twice as many symbols fit on screen. The day's range bar and quote age are left to the detail view there.
- **Phones: switching to Heatmap or Paper trading scrolls the view into place** instead of leaving it below the fold.
- **Phones: the header credit no longer gets cut off.** On narrow screens **Alerts** shows as a bell with its count (screen readers still hear "Alerts").
- The view switch (**Cards**, **Heatmap**, **Paper trading**) and the board's up/down summary share one row.
- Coin cards drop the redundant "Crypto" tag, so names like Bitcoin and Ethereum are no longer cut short. Quote ages over two days read in days ("5d ago").
- Logos show the coloured initials straight away and swap in the logo once it loads, so a slow or missing logo never leaves an empty white disc.
- With a mouse, a card's **×** appears on hover or keyboard focus; touch screens still always show it.
- The drag tip has a **Got it** button and stays hidden after it is used or after the first drag.
- The data-source notes in the footer fold under **About the data**.

## [2.0.1] - 2026-12-15

### Changed
- "A product of M7 FOUNDRY" now sits under the STOCK Watch name in the header, on every screen size, and links to the author's GitHub profile. It replaces the bottom-left corner badge, which was hidden on phones.

## [2.0.0] - 2026-12-05

### Added
- **"Product of M7 FOUNDRY" credit.** A small badge in the bottom-left corner on desktop and a line in the footer on every screen, both linking to the author's GitHub profile.
- **Add by name.** Type a company or coin name ("apple", "nvidia", "bitcoin", "s&p 500") and pick it from a dropdown, or keep typing tickers. Matching runs in the browser over `public/symbols.txt` (about 5,900 US stocks and ETFs, ranked by size), so it is instant and uses no API calls. Arrow keys, Enter, Tab and Escape work, and screen readers get a proper combobox. OTC and brand-new tickers typed in capitals still add as before. Rebuild the list with `node scripts/build-symbols.mjs`.
- **Light/dark theme toggle** in the header. Follows the device setting until a choice is made, remembers it, and applies it before the page paints (no flash).
- **Company and coin logos** on every card and in the detail view, from Financial Modeling Prep's public logo set through a new `/api/logo` route (cached a week). Symbols without a logo get a coloured initials badge.
- **"As of" ages.** Cards show how old the last trade is ("3m ago") when a quote is over a minute old during market hours (always for crypto); the live dot turns amber after 5 minutes without trades.
- **Per-symbol shared caching.** The Worker keeps each live snapshot for 3 seconds and only asks Alpaca for symbols nobody fetched in that window, so overlapping boards share requests.
- **Heatmap view.** A **Cards / Heatmap** switch on the board. Tiles are coloured by the change over 1D, 5D, 1M, 3M, 6M, YTD, 1Y, 5Y or a custom date range, for the whole board (grouped by category), one category or chosen symbols, with equal sizes or sized by holding value. Hover or tap a tile for the logo, name, start and end prices, change and holding. The summary shows the average move, or your holdings' gain or loss in dollars. Settings are remembered.
- **Paper trading.** A practice account kept in the browser: choose $10,000, $100,000 or $1,000,000 of pretend cash; buy and sell any board symbol at the live price from its detail view (fractional quantities, **Max** button, cost estimate, checks for cash and shares owned); a **Paper trading** board view with account value, cash, invested, total, open-position and closed-trade gains, a positions table and order history; **Start over** with confirmation.
- **Holdings.** A **Your holding** field in each symbol's detail view (shares or coins owned), saved in the browser and used to size heatmap tiles.
- API: `/api/history` returns each symbol's close at a period's start (and end) date for up to 80 stocks and 40 coins per request, fetching only two short windows of daily bars however long the period.
- **Notifications when the page is closed.** A new section in **Alerts** turns on push notifications for that device. The server checks watched alerts every minute (stocks 4 a.m. to 8 p.m. ET on weekdays, crypto around the clock) and sends a notification when a level is crossed; tapping it opens that symbol. Uses standard Web Push with no third-party service, account or email.
- **Installable app.** A web app manifest and icons let people add STOCK Watch to their Home Screen or install it from the browser (needed for notifications on iPhone and iPad).
- Server: `src/push.js` with RFC 8291 message encryption and RFC 8292 (VAPID) signing using the Worker's own key, generated on first use and stored in D1; `/api/push` for subscribing, syncing alerts, test notifications and turning off; an every-minute Cron Trigger; a Cloudflare D1 database for subscriptions and alerts.
- Service worker (`public/sw.js`) that shows notifications and tells open tabs when an alert fired.
- `/api/push?do=status` shows when the minute check last ran and whether it's healthy.
- **Email alerts.** A new **Alerts by email** section in **Alerts**: enter an address, confirm it from the inbox, and every alert the server watches is also emailed when its level is crossed (alerts crossed in the same minute come in one email). Each email has a stop link and one-click unsubscribe headers; the stop link and **Stop emails** delete the address and its alerts. Sent from `alerts@m7labs.dev` through Resend, with Mailjet as the backup when Resend is down or out of quota.
- Email limits: one confirmation email per address every 10 minutes and three a day, 10 alert emails per minute check, 90 emails a day for the whole site; sign-ups not confirmed within 7 days are deleted.
- **Custom domain.** The site now lives at [stockwatch.m7labs.dev](https://stockwatch.m7labs.dev) (the workers.dev address still works). A setup check emails Resend's test inbox every 6 hours and reports the result in `/api/push?do=status`.

### Security
- The page's script moved out of `index.html` into `app.js` and `theme.js`, so the Content Security Policy now forbids inline scripts (`script-src 'self'`). This blocks most cross-site scripting even if untrusted text ever reached the page as HTML.
- New page headers: HSTS with `includeSubDomains`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none`, `upgrade-insecure-requests`, and more browser features turned off in `Permissions-Policy`.
- Every API response now carries `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` and `Referrer-Policy: no-referrer`, including rate-limit replies.
- Provider error messages are scrubbed of API keys before they are passed on.
- The edge cache key keeps only known query parameters (sorted), so cache-busting parameters can't drain provider quotas.
- Per-visitor daily limits: 5 confirmation emails and 20 new notification devices. Site-wide cap of 40 confirmation emails a day. Visitors are counted by a hashed IP address; counters are deleted after the day ends.
- Added `SECURITY.md` and `/.well-known/security.txt` with a private reporting channel.

### Changed
- **Visual overhaul.** New type (Manrope with tabular figures) replaces the condensed caps and monospace numbers; calmer colour palettes for both themes; sentence-case labels; larger, clearer prices and index points; rounder cards with logos; softer change pills; frosted sticky header. On phones the header is compact and the market strip swipes sideways.
- **News view redesigned** with outlet badges, bolder headlines and a note on where headlines come from.
- Symbol lists in live requests are sorted, so identical boards produce identical (cacheable) requests.
- `/api/news` now takes `symbol` and `name` (the old `symbols` parameter still works for stocks).
- The page keeps the server's copy of alerts in step whenever alerts change, and marks alerts the server already sent as triggered.
- On-page alert notifications go through the service worker with the same tag as the server's push, so an alert never shows twice.
- OTC stock alerts stay page-only (Twelve Data's free limits are too low to check every minute).
- Content Security Policy allows the site's own service worker and manifest.

### Fixed
- **News now comes from established outlets.** Alpaca's feed had switched to a single AI-summary source and returned nothing for crypto and OTC symbols. Headlines are now searched across Reuters, Bloomberg, CNBC, WSJ, FT, MarketWatch, Barron's, AP, Yahoo Finance and other major outlets (CoinDesk, The Block and Decrypt for crypto) through Google News and Bing News in parallel, with Yahoo Finance's per-ticker feed as a top-up and Alpaca as the last fallback. Only stories that name the company, coin or ticker are kept, newest first. Bing links go straight to the article. Each source has a 2.5–4 s timeout, and a source that refuses is skipped for 5 minutes, so the News tab stays quick.

## [1.9.0] - 2026-12-02

### Added
- **Real index points.** The market strip now shows the S&P 500, Dow Jones and Nasdaq-100 in index points instead of ETF prices. Each index's latest official close (FRED, St. Louis Fed, free key) is paired with its ETF's close on the same day, and the live ETF price is converted with that ratio, so the level updates in real time on free data. Hover a tile for the official close and its date.
- API: `/api/indexes` route returning the calibration, cached for 3 hours; `/api/health` reports whether index points are set up.

### Changed
- The S&P 500 tile tracks SPY instead of VOO (most traded S&P 500 ETF, so the tightest live tracking).
- Without a `FRED_KEY` secret the strip keeps showing ETF prices, as before.

## [1.8.0] - 2026-12-01

### Added
- **Backtesting.** A Backtest view on every card tests trading rules on daily prices over 1, 3 or 5 years or all available history: moving-average crossover, RSI oversold/overbought, breakout to new highs, and monthly investing (DCA). Results are compared with buy-and-hold: total and yearly return, worst drop, trades, win rate, time invested, approximate Sharpe ratio, an equity chart and recent trades. Settings and a per-trade cost are adjustable. No extra API keys needed.
- **News.** A News view on every card lists recent Benzinga headlines (via Alpaca) with source and age, linking to the articles.
- API: `/api/news` route, cached for 5 minutes and covered by the per-visitor rate limit.
- The detail view has a Chart / Backtest / News switcher and remembers the last view.
- STOCK WATCH logo (glasses with a candlestick chart and a rising line, for "watching" the market): app icon and wordmark in `assets/`, shown at the top of the README and next to the title in the app header.
- Site icon for browser tabs and bookmarks (`favicon.svg`, `favicon-32.png`), an Apple touch icon for adding the site to a phone's home screen, and a dark theme colour for mobile browsers.

### Fixed
- News links are only followed if they are ordinary web addresses, and headlines are shown as plain text.
- On narrow phones the chart and alerts view no longer overflows sideways, which had cut off the Close button and the Lifetime range tab. Range tabs are tighter on small screens.

## [1.7.1] - 2026-11-23

### Security
- Per-visitor rate limits on the Cloudflare API: 150 requests a minute, 20 a minute for the Twelve Data routes.
- Security headers for the page via `public/_headers`: Content Security Policy, frame blocking, `nosniff`, referrer and permissions policies, HSTS.
- API responses add `X-Content-Type-Options: nosniff` and `Cross-Origin-Resource-Policy: same-origin`.
- SortableJS is now served from the site itself instead of a third-party CDN.
- Category menus are built from text nodes instead of HTML strings.

### Fixed
- Provider keys are trimmed, so a stray space or line break pasted into a secret no longer causes "Key rejected".
- Deploys from Git no longer remove variables added in the Cloudflare dashboard (`keep_vars`).

## [1.7.0] - 2026-11-23

### Added
- **Import list.** Paste tickers from anywhere to add them in one go. Lines that aren't tickers (company names, prices) are ignored; coin tickers such as BTC, ETH and SOL, or anything written as BTC-USD, are added as crypto; familiar symbols are sorted into categories; symbols already on the board are skipped and unknown ones are listed.
- The sample watchlist can be loaded from the Import dialog even when the board isn't empty (it only adds what's missing).
- Adding a coin ticker in Stock mode (for example BTC, which is a Grayscale Bitcoin fund on the stock market) now suggests switching to Crypto.

## [1.6.0] - 2026-11-23

### Added
- **Cloudflare Workers hosting.** `wrangler.jsonc` and `src/worker.js` deploy the app on Cloudflare's free plan: static files from `public/`, the API on `/api/*`, with short-lived responses shared between visitors through the edge cache.

### Changed
- API logic moved into `src/api.js`, shared by Cloudflare and Netlify; `netlify/functions/api.mts` is now a thin wrapper.
- Refresh rates now adapt to save requests: stocks every 5 s while the page is in view during market hours (was 3 s), 15 s before and after hours, 30 s in a background tab and 5 min when the market is closed. Crypto every 5 s, 30 s in the background.
- Crypto prices are fetched straight from Alpaca's public feed, falling back to `/api/crypto` only if the browser can't reach it.
- The page refreshes immediately when a tab comes back into view.
- The API rejects anything other than GET and HEAD.

## [1.5.0] - 2026-11-23

### Added
- **Personal boards.** Every visitor starts with an empty board and builds their own; it's saved in their browser.
- **Crypto on the board.** Add any crypto Alpaca lists (BTC, ETH, SOL, DOGE and more) alongside stocks, using a Stock / Crypto switch.
- **Quick start.** Quick-add buttons for popular symbols and a one-click sample watchlist.
- **Custom categories.** Create, rename and delete categories; the board shows a section per category with filter chips.
- **Drag to arrange.** Reorder cards and move them between categories by dragging (desktop and touch), or with the category picker and Move earlier / Move later in each card's detail view.
- **Two-way price alerts.** Set a falls-to and/or rises-to price per symbol. Alerts fire as an on-page alert, a browser notification and a sound while the page is open, are drawn on the chart, and are managed in a new Alerts panel.
- **Undo** after removing a card (its alerts come back too).
- Version number shown in the header and footer.
- API: `/api/crypto` accepts any list of X/USD pairs; `/api/asset` resolves crypto pairs as well as stock tickers.

### Changed
- The board no longer ships with a fixed 37-stock watchlist; that list is now the optional sample watchlist.
- The market strip shows the Nasdaq-100, Dow Jones and S&P 500 only (BTC and ETH can be added to the board instead).
- Crypto prices and daily change now come from Alpaca for every coin; CoinGecko is no longer used.
- The live status on each card is a small dot instead of a text label.
- The API proxy validates symbols by format instead of a fixed allowlist.

### Migrated
- Stocks added with v1.1's "Add stock" are moved onto the new board automatically on first visit.

## [1.1.0] - 2026-11-19

### Added
- **Add stock.** Visitors can add any US stock or ETF by ticker; it's checked against Alpaca's asset list and saved in their browser under a "My stocks" group.
- API: `/api/asset` lookup route; the proxy accepts any well-formed ticker.

## [1.0.0] - 2026-11-10

### Added
- Live dashboard for a 37-stock watchlist plus BTC, ETH, SOL and XRP, with Nasdaq-100, Dow and S&P 500 benchmarks.
- 1D, 5D, 1M, 6M, YTD, 5Y and Lifetime history charts.
- Netlify Function proxy that keeps API keys on the server so anyone with the link gets live data.
- Light and dark themes and a phone layout.

[2.0.1]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v1.9.0...v2.0.0
[1.9.0]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v1.7.1...v1.8.0
[1.7.1]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v1.1.0...v1.5.0
[1.1.0]: https://github.com/manoharhunt25/STOCK-WATCH/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/manoharhunt25/STOCK-WATCH/releases/tag/v1.0.0
