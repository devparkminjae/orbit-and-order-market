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
- All trading/money mutations run in security-definer Postgres functions (place_order, cancel_order, bot_tick); tables are read-only to clients so balances can't be forged.
- Player login maps the name to a synthetic hex email and pads the password (src/lib/money.ts) because auth requires email + 6-char passwords.
- AI traders run inside the throttled `bot_tick` RPC, nudged by connected clients every 5s, since workers are stateless.
- UI strings live in src/lib/i18n.tsx as per-language rows aligned to one key list.
