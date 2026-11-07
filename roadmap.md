# SISC Mock Exchange Roadmap

- [x] Apply 0.5% AI quote steps and price/cost-aware profit decisions through migration 0011; 13 AI/news tests passed. Latest trade and recent mean guide direction, news retains priority, normal sell quotes respect acquisition cost; 50-share lots and existing controls preserved.
- [ ] Verify new AI orders through signed-in UI — no injected session and bot_tick has not run since migration; requires preview sign-in. Rule deployment is complete but live trading remains unverified.
- [x] Add lower traded-share volume histogram and true 10-day daily-close moving average; three calculation tests and build passed.
- [ ] Verify indicators through signed-in chart UI — requesting user's account could not be matched for test login; requires preview sign-in. Fewer than ten days of history intentionally shows no moving average.
- [x] Add supplied Google AdSense publisher script to the document head.
- [x] User will configure advertising directly in Google AdSense; no manual ad unit requested. Publisher script does not guarantee bottom-only placement.
- [x] Explain AdSense earnings accumulation, account verification, bank payment setup and monthly payout conditions using Google's guidance.

- [x] Administrator global news: selected-stock AI analysis, atomic publication and shared title/body with publication-relative price changes; administrator publish/read/delete verified and 11 rule tests passed. Latest active news directs existing bot orders without forced price moves.
- [ ] Publish news UI and cleanup endpoint, then confirm hourly cleanup delivery; managed schedule created but endpoint awaits publication. News hides and stops affecting AI at five days; physical deletion within the following hour after deployment.

- [x] Improve Google discovery for “모의주식” without visible explanation: live metadata and public sitemap verified; Google ownership verified, property added and sitemap submitted. Rankings/indexing timing remain Google's decision.

- [x] One-time deletion of 759,590 filled/cancelled orders; preserved open orders and trade history; AI unchanged. New completed orders continue accumulating.
- [x] Keep nickname wealth rankings and implement admin-created shared view-only indices that sum component prices; schema and six rule tests passed.
- [ ] Verify index creation/readback through administrator UI — blocked by declined administrator test sign-in. User must sign in as administrator to complete verification.

- [x] Add player nickname total-wealth rankings visible to every player; authenticated UI verified with 516 players, reservation totals, own rank, desktop/mobile and tests.
- [x] Diagnose current Cloud database pressure, identify likely cause, and compare optimization versus instance cost without resizing; current snapshots stable, historical disk I/O warning, polling and order churn identified, costs explained. No pressure-related changes authorized or applied.

- [x] Priority: repaired AI controls, set 20 active AI with $50,000 starting cash, individual wealth/reset/off controls, 2% quote steps and 50-share orders; administrator UI and rule tests verified.

- [x] Phase 1 (free): name+password login, language pick (8 langs), currency view, SISC order-book trading, 3 AI traders, candle chart (3H/1D), order book, news, stock info, open orders/cancel, market/limit buy & sell, position P/L, admin (news, delist)
- [ ] Phase 2 (in progress): admin-only company founding before payments (name, logo upload), product production & sale probability model (1.5–2×: 30–0%), stock listing (min $0.1/share, 100,000 shares), auto news for company events, country markets by location
- [x] Priority: added administrator AI count control (10–100) and cash reset/recovery ($50,000 initial, $5,000, $10,000), preserving shares; rule tests passed
- [x] Verify AI controls end-to-end as administrator: population and bulk reset succeeded; individual reset/off/on verified through UI.
- [ ] Phase 3: space industry (globe, rockets 70% success, satellites earning per minute incl. offline time)
- [ ] Phase 4: Pro (₩3,000/mo: 5% daily dividend, x2/x3 leverage) and Pro+ (₩15,000/mo: 10% dividend, x5/x10, inverse ETF, liquidation) — needs real payments
