# Theme adoption

This guide preserves the technical migration checks from the [historical adoption skill](https://github.com/bigler-webapps/webapps/blob/1e3924a72c52048327d51f179812fce63eb634fa/.claude/skills/adopt-theme-baseline/SKILL.md). Current tier selection and evidence rules follow [workspace governance](https://github.com/bigler-webapps/webapps/blob/master/AGENTS.md). Adoption does not itself require a package bump.

## Establish the installed baseline

Inspect the app's installed package version and its exported APIs. The shared source checkout may differ. `createAppTheme` and `assertThemeComplete` are exported from the package's main entry in current UCM. Check the installed version before relying on them. Compare the app's current code, installed baseline and prototype, if any. Re-derive each difference as resolved by adoption, still app-specific, or superseded by a later decision.

## If a version bump is needed

Review the version changes and component defaults, including chart wrappers, because a package bump can change components before the theme changes. Keep the bump separate from the theme swap when applicable so its effects can be attributed. Regenerate the lockfile and verify agreement with the manifest. For example, a newly visible multi-series legend may need `hideLegend` at the call site. The historical two-part split was specified but has not been executed as specified, so its attribution benefit remains unproven.

## Adopt and check

Replace the app's `createTheme` with `createAppTheme`, supplying `palette.primary` and the app's font family. Classify every existing override as redundant (same baseline value), dead (no consumers), app identity or a value that differs from the baseline. Check dead overrides for semantic errors too. List and assess the differing values because removing them silently changes the app. Keep justified identity and reviewed overrides. Remove redundant and dead ones within approved scope.

Make `assertThemeComplete` findings a hard test failure. Exemptions need a stated reason. When verifying a list of migrated elements, assert the count against `.length` on the actual array. Counts copied from a work order can be stale. Check changed defaults and overrides on affected screens beyond the primary screen, such as other tabs using table cells. A missing shared capability belongs in a shared-library change. Prototype completion beyond adoption is separate scope.

Follow current workspace acceptance and visual evidence rules. Where rendered images are required, DOM inspection can diagnose values but does not replace the required visual evidence. Report missing images as unverified.
