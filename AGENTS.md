<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

## Architecture rules

- Economic market uses URL state and read-only aggregate RPCs. Treemap base rows are creator-scoped; authenticated shared_market_treemaps exposes only id/name/stock_ids, and only admin-validated RPCs save names/constituents. Never expose raw trades or modify AI.
- Load AdSense once after hydration so automatic ad DOM insertion cannot invalidate server-rendered React markup.
- Chart indicators use existing candle read RPCs with nine preceding candles to warm up the exact ten-candle SMA from the visible range's start, including composite indices; traded quantities drive volume and no orders or prices are mutated.
- World news is analyzed once server-side after administrator validation, then published atomically with per-stock sentiment and publication prices; bot_tick uses the newest unexpired signal, cancelling opposite reservations through existing order RPCs without writing prices.
- News visibility and AI signals expire after five days; authenticated managed cleanup removes expired rows hourly, so no account data or cleanup privileges are exposed to callers.
- Sitemap paths derive from route staticData; list only the public entry page so discovery cannot expose accounts.
- Composite indices live separately from tradable stocks, with authenticated shared reads and admin-validated creation; their displayed value sums current component prices and they never enter order or AI paths.
- Fully filled order rows are deleted in one batch per placement after their trades are recorded; retain open and partially filled reservations, cancelled orders, and the independent trades history so charts and balances remain intact.
- Player wealth rankings are read through an authenticated PostgreSQL RPC exposing nicknames, server-detected country and calculated wealth only; count both buy cash and sell share reservations at last prices (including delisted holdings), excluding bots, so orders do not hide wealth or disclose account identities. Preserve the legacy RPC for deployed clients.
- All trading/money mutations run in security-definer Postgres functions (place_order, cancel_order, bot_tick); tables are read-only to clients so balances can't be forged.
- AI traders run inside the throttled `bot_tick` RPC, nudged by connected clients every 5s, since workers are stateless.
- AI population changes preserve inactive accounts and their holdings; bulk reservation cleanup uses set-based SQL to avoid timeouts, cash resets cancel only buy reservations, and disabling returns both cash and shares. Administrator RPCs serialize with bot_tick through the sim_meta row lock.
- AI wealth includes available cash, reserved buy cash, and all shares including sell reservations; per-AI administration is authorized in PostgreSQL RPCs to prevent forged balances.
- AI quotes use a shared PostgreSQL price-scaled step and fixed lot rule, bounded open orders and expiry; numeric arithmetic avoids swallowed quoting errors.
- AI uses cached completed-six-minute-candle bias without direction locks. Freeze per-stock quote bases within each tick; liquidity sides sample inventory-weighted 25–75% buy probability, not fixed roles. Sell ladders ignore acquisition cost; explicit 1.5% snapshot-relative AI sweep caps are enforced in matching to prevent price chasing and extreme fills. Preserve news, manual controls, conservation and player-only execution; mirror rules in focused tests.
- Per-stock chart AI controls persist through an admin-validated RPC serialized with bot_tick; manual intent overrides automatic signals until stopped, reference-band boundary intent overrides manual intent, and matching rejects out-of-band fills involving either AI party while leaving player-only fills unrestricted. Never write prices directly.
- Company economic actions are atomic authenticated PostgreSQL RPCs, with owner row locks and inventory conservation, so clients cannot forge production, sale outcomes or share issuance.
- Authorization uses protected public.user_roles; signup metadata and client account flags never grant roles. Administrator UI uses authenticated server role checks bound to the session user, and panel data is independently reauthorized on the server before delivery; database mutation checks remain mandatory because browser markup can always be edited locally.
- Account management rechecks the session user's administrator role before privileged listing or password resets, excludes bots, and uses the player login password encoding without returning credentials, so local UI changes cannot expose or alter accounts.
- Technical user controls require the protected technical role, a live console token, and the separate technical password again for every mutation or impersonation. Cash, holdings, timed bans, and impersonations are server-side only and append an audit record; never return login passwords.
- Recent access tracking is an authenticated self-only, write-throttled RPC; technical administrators may read the timestamp only through the protected server-side account listing.
- Company logo storage reads are owner-scoped; authenticated server signing checks a caller-visible stock reference before privileged signing of another owner's photo, preserving shared logos without exposing unpublished uploads.
- stock_info requires authentication and returns owner wealth only to that owner; shared nickname wealth rankings remain separate by design.
- Country is persisted from the server-observed cf-ipcountry header only; unknown locations fall back to the global market rather than guessing from language.
- Buyer commissions reserve with limit principal and refund on cancellation; settlement and per-stock assignment use protected RPCs, never browser balances. Donations use idempotent request IDs and participant-only history to prevent duplicate transfers and disclosure.
- AI ticks try a shared trading lock instead of queuing; liquidity pairs always run and remaining participants rotate in bounded batches so player orders are not trapped behind whole-population work. Client ticks never overlap; logo reads are cached per session.
- Account reads are user-keyed with bounded retry and logout recovery, so a missing account never loads forever.
- Company-asset quarters append only via an admin-validated RPC that publishes its world news in the same transaction, so graph and announcement never diverge; players only read.
- Admin RPC deletes a company and atomically delists its stock.
- Signed-out spectators read one bounded anon RPC via SSR; accounts, AI ticks and mutations stay authenticated.
