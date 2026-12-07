## src/lib rules
- Player login maps the name to a synthetic hex email and pads the password (src/lib/money.ts) because auth requires email + 6-char passwords.
- UI strings live in src/lib/i18n.tsx as per-language rows aligned to one key list.
- Paid entitlements come from verified payment windows; synthetic leveraged positions use separate read-only rows and atomic RPCs, never modify stock prices, and liquidate on matching-driven price updates. Daily dividends are idempotent server-scheduled credits so offline players receive them.
