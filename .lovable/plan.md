# Address only the eight selected security findings

- Preserve shared market treemaps for all signed-in players, including administrator-only naming and editing.
- Restrict direct treemap records to their creator. Provide a signed-in, read-only listing exposing only map identifiers, names and selected stocks, not creator identities.
- Limit company-photo downloads to the uploader or photos actually attached to a listed stock. Keep unpublished and abandoned uploads private.
- Restrict stock-owner net worth in stock details to that owner; other players retain stock prices, chart data and owner nicknames. Keep the intentionally shared nickname wealth leaderboard unchanged.
- Keep stocks, news and composite indices visible to all players as required by this game. The four warnings about their shared reads describe intended functionality; request your approval to dismiss these rather than break shared market access.
- Enable leaked-password protection only if the other current hosted authentication settings can be verified and preserved. Otherwise, provide the exact setting for you to switch on without changing registration or login behavior.
- Verify the changed access rules and focused tests, then mark only fully resolved selected findings fixed. Leave every unselected finding unchanged.

## Technical details
- Apply the policy and authenticated read-only RPC changes through a database migration.
- Update the treemap reader to use the safe listing RPC and record the access boundaries in the architecture rules.
- Render stock-owner wealth only when the stock-information response authorizes it.
- Preserve upload/delete rules, trading behavior, AI behavior and existing page appearance.