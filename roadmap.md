# SISC Mock Exchange Roadmap

- [x] Paid versions: existing PayApp 30-day passes, verified confirmation/cancellation, offline Pro 5% / Pro+ 10% daily dividends at Korea midnight, Pro x2/x3 and Pro+ x5/x10/inverse positions with permanent zero-value liquidation, Pro+ company access and position-aware rankings. 51 focused tests passed; transactional database checks passed with all credits rolled back; signed-in x10/inverse open/close/reload, company founding, free-user denials and mobile plans verified. Temporary fixtures removed.
- [ ] Live payment acceptance: publish the updated app before enabling payments in the administrator panel, then confirm a real PayApp purchase. No real charge was made; payments remain disabled.

- [x] Public spectator first screen: signed-out visitors and crawlers get the server-rendered market, chart, order book, news, indices and stock info; order forms are replaced by a login button. Verified signed-out in the browser; signed-in trading not re-checked.

- [x] Fix stalled login and AI requests: restore missing account plan schema, bounded account loading with retry/logout recovery, and stable translation callbacks to prevent tick restarts. Signed-in AI trades resumed; 1-share buy completed in 0.37s and sell completed with no seller fee. No AI population or cash reset.
- [x] Add buyer-only 0.1% executed-trade fees split 90% to administrator and 10% to stock manager; verified 1-share fee and administrator assignment/read-back, then restored the original manager.
- [x] Add player-to-player donations from rankings and recipient history; ordinary donation and administrator government-support transfers both completed and read back in the UI. Temporary records and roles removed.

- [x] Add administrator-assigned deputy permissions: ordinary player features plus global news publication only. Assignment/revocation UI and focused role tests passed; live news publication was not executed to avoid publishing test news.

- [x] Fix only the selected company-logo storage read finding: owner-only direct access and authenticated stock-reference-validated shared signing. Eleven focused tests and build passed; signed-in owner access, other-owner unpublished denial, direct shared-download denial and market/trading photo display verified. Temporary fixtures removed; unrelated findings unchanged.

- [x] Reset the existing admin password securely and add server-authorized player account search/listing and password resets in the administrator panel. Feature changes saved; temporary ADMIN_ACCOUNT_RESET_PASSWORD secret deleted after the reset.

- [x] Sweep all administrator entry points after the local-flag fix: reviewed every related screen, server action, live role/storage/news policy and background path; regular-user calls to 16 admin RPCs plus news publication and role insertion were denied. Shared index/treemap views stayed available; no additional rule violations found and no existing business records or settings changed.

- [x] Replace client account administrator flags with authenticated server role checks across administrator UI; independently authorize panel data before delivery. Signed-in regular-user forged account/is_admin responses denied, real administrator panel verified, temporary role removed; eight tests passed and build OK.

- [x] Let players choose the listing market directly: Global plus every ISO country (flag and player-language name) in both company listing and administrator stock issuance; unselected falls back to the detected country, and the server rejects anything else. 46 rule tests, build OK, and two test stocks stored KR and DE exactly as picked, then removed.
- [x] Address selected private market access findings: stock_info wealth is owner-only, treemap base rows are creator-scoped with a safe shared listing RPC, and logo downloads are uploader-or-stock-linked. Live policies/grants and 18 focused tests passed; three findings marked fixed and four intentional shared market/news/index reads dismissed. Unselected findings untouched.
- [ ] Enable leaked-password protection in More → Users → Auth settings → Email → Password HIBP check. Hosted diagnostics do not expose the other required auth switches, so they could not be safely preserved through configure_auth; the selected password finding remains active for manual action.

- [x] Correct AI tick-internal price chasing, inventory-blind fixed liquidity roles, cost-floor sell gaps and unenforced market sweep protection. Frozen per-tick quote base, inventory-weighted liquidity flow and matching-enforced 1.5% sweep caps applied; 39 tests and build passed. After deployment all nine stocks traded and eight showed both directions in the initial observation; TG Energy did not show upticks, so no guarantee against trends.
- [ ] Verify this AI correction through the signed-in chart — requesting-user session mint failed because no matching account; user sign-in in preview is needed. Public login checked without runtime errors.

- [x] Add administrator-only per-stock chart AI direction arrows, separate stop, and reference-price band limited to AI trades. Verified administrator save/reload/up/down/stop/reference-clear, desktop and 619px controls, read-only grants and admin policy, both matching-side guards, 34 rule tests and build OK. Test direction and reference were cleared afterward; price movement is not guaranteed.

- [x] Correct over-locked candle direction: preserved completed-candle reversal bias, allowed counter-direction trades and opposite liquidity partners, reduced synchronized aggressive participation. 26 tests and build passed; authenticated chart had no runtime errors; eight of nine stocks showed both upticks and downticks in the observed two minutes (SISC only upticks), so candle shape is not guaranteed.

- [x] Replace intra-candle AI reversion with fixed next-six-minute-candle decisions: three consecutive completed directional bodies or +50%/-30% trigger 80% reversal intent. SQL boundary/probability checks and 29 tests passed, build OK; live ticks cached all nine stocks and recorded 406 fills/minute. Market outcome probability is not guaranteed. Signed-in UI verification unavailable because requesting-user session mint failed.

- [x] Add multiple shared saved treemaps with administrator-only creation and constituent editing; verified two saves, reload, constituent edits, read-only player grants and admin-validated saving.
- [x] Restrict treemap naming and renaming to administrators; administrator create/rename/read-back verified in UI, with database checks before every save.

- [x] Continue the exact ten-candle moving average from the first visible candle using nine preceding candles for stocks and composite indices. Eight tests passed; signed-in intraday/daily and index charts and hide/show verified; build OK.

- [x] Add daily red/blue stock row changes and gain sorting; keep six-minute trading totals; replace Market grouping with selectable market-cap-weighted percentage treemap. Eleven rules tests and build passed; daily baseline checked against live stock data.

- [x] Replace economic market popup with a URL-backed primary screen; add rolling six-minute value/volume and percentage-gain sorting, market grouping and name/change/price rows. Six tests and build passed; authenticated-only metrics verified.
- [ ] Verify economic market sorting, treemap selection and stock-to-chart navigation on signed-in desktop/mobile screens — requesting user's account could not be minted; needs user sign-in in preview.

- [x] Show detected country flags beside player nicknames in wealth rankings; detect country on player login, use a globe when unknown. Verified authenticated 547-row rankings, desktop/mobile display, restricted reads and five tests.

- [x] Stop runaway one-way trends: AI reverts to 3-hour median price, market orders only within 3% of fair price; DWIMS 2-2 settled near its average, crashed 2-4/SISC recovered through trading. DWIMS 2-3 has no AI-held shares left, so it can't trade until players sell.
- [x] Composite indices shown as 10-minute / 1-day candle charts (verified in UI)
- [x] 50% and All buttons for buy and sell quantity (verified in UI)
- [x] Profit/loss amount next to return % (verified in UI)
- [x] News Translate / Show original button (verified English translation)
- [ ] Admin additional share issuance for listed stocks — built; not executed in testing to avoid changing real share counts

- [x] Moving average now uses the latest 10 visible candles with a working show/hide button; fully filled orders are batch-deleted after trade recording, with historical filled rows cleaned in batches. Verified signed-in chart toggling, three calculation tests, 447 new trades with zero retained filled orders, preserved open/partial reservations and trade history, and successful AI execution in 2.12 seconds.
- [x] Added symmetric AI market buys/sells and 100-trade mean-reversion actions, reduced orders to 10–300 shares, and preserved 0.5% spacing. Three successful live ticks produced 304 AI-to-AI fills with both upward and downward executions; all new open orders were within the size range, 13 rule tests and build passed.
- [x] Fixed missing stock buy orders with dedicated AI liquidity pairs and AI-only market counterparties; changed initial/reset cash to $200,000 and orders to random 10–1,000 shares while preserving 0.5% quote spacing. Reset all 100 AI accounts, verified every listed stock has buy orders after repeated successful ticks, 11 rule tests and build passed.
- [x] Restored AI liquidity with three immediately populated buy/sell price levels and two market-buying liquidity providers per stock; preserved existing 0.5% quote steps. Signed-in UI shows three buy and three sell ladders, all eight stocks executed trades in the last ten minutes, nine rule tests and build passed.
- [x] AI now uses bounded participation in market buys, two liquidity providers per stock, and smaller lots only when cash/holdings are below 50; all eight listed stocks traded, news-positive stock retained sells and traded 100 shares in the final tick, eight rule tests and build passed.

- [x] Add lower traded-share volume histogram and true 10-day daily-close moving average; three calculation tests and build passed.
- [x] Verified the volume chart and 10-candle moving average through the signed-in chart UI, including hide/show controls; fewer than ten visible candles intentionally shows no moving-average value.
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
- [x] Phase 4 features: Pro (₩3,000 / 30 days: 5% daily dividend, x2/x3 leverage) and Pro+ (₩15,000 / 30 days: 10% dividend, x5/x10, inverse, liquidation); existing PayApp integration retained. Live activation remains separate above.

- [x] AI 되돌림 기준을 한 봉이 아닌 여러 봉(최근 24시간 시간봉 종가 중앙값)으로
- [x] 악재 뉴스가 5일간 매번 -5%씩 누적되던 DWIMS 2-5 연속 하락 수정
- [x] 종목정보 아래 최근 8분기 회사 재산 선그래프, 관리자 공지 시 세계 뉴스 자동 발행 (관리자 화면 실사용 확인은 미완료)
