## src/lib rules
- Player login maps the name to a synthetic hex email and pads the password (src/lib/money.ts) because auth requires email + 6-char passwords.
- UI strings live in src/lib/i18n.tsx as per-language rows aligned to one key list.
