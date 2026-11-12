# Fix the two selected access findings

- Preserve shared market treemaps for all signed-in players, including administrator-only naming and editing.
- Restrict direct treemap records to their creator. Provide a signed-in, read-only listing exposing only map identifiers, names and selected stocks, not creator identities.
- Limit company-photo downloads to the uploader or photos actually attached to a listed stock. Keep unpublished and abandoned uploads private.
- Verify the changed access rules and focused tests, then mark only the two selected findings fixed. Leave every other finding unchanged.

## Technical details
- Apply the policy and authenticated read-only RPC changes through a database migration.
- Update the treemap reader to use the safe listing RPC and record the access boundaries in the architecture rules.
- Preserve upload/delete rules, trading behavior, AI behavior and existing page appearance.