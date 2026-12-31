<!-- readme:header:start -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://github.com/Hudger/loom/raw/HEAD/docs/readme/loom-runtime-dark.webp">
  <img src="https://github.com/Hudger/loom/raw/HEAD/docs/readme/loom-runtime-light.webp" alt="Runtime: Browser bundles for Blood Web islands." width="1280">
</picture>
<!-- readme:header:end -->

# Blood Web runtime

These three browser bundles and the license are copied unmodified from
[Anomaly's Blood Web](https://github.com/anomalyco/blood-web/tree/84b98590412bd3a321cf437b4eb7f6838eec04ff/js)
at the revision pinned by our `web` dependency. The framework is experimental.
The small boot module discovers server-rendered islands, loads Wasm, and handles
browser events. It only imports the motion and network chunks when requested.

## Updating with Anomaly

1. Review the upstream release and its **current examples**. Match `workspace.blood` to the compiler supported by the new framework. Use `blood rewrite` in preview mode first if a compiler change requires syntax migration.
2. Pin the same complete commit in `apps`, `loom_web` and `wasm/browser`. Copy the matching `blood-boot.min.js`, `blood-motion.min.js`, `blood-net.min.js` and license from that revision. Update the link above and run `(cd runtime && sha256sum blood-* > SHA256SUMS)` from the repo root, then `blood pkg lock`. Don't mix protocol versions.
3. Run `bun run verify`. It builds a standalone plain Blood consumer, verifies the initial HTML, exercises the pricing exports and checks the island ABI and the pinned dependency graph.
4. At `/#integrations`, select a 6,000 sq ft lawn, alternate weeks and both extras on both quotes. Expect $152 for two visits. Review, edit and reset to $224. Check both Fairway links independently and watch for hydration or console errors. Exercise the other Studio apps before landing.

Keep compiler, adapter and runtime updates together. If validation fails, keep the last verified versions. The core `loom` package doesn't import `web`.
