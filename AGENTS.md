# Loom

In a Hudger workspace, also follow the parent `AGENTS.md`. Standalone builds
must work from this checkout and its lockfiles without sibling repositories.

## Build and verify

- Use the pinned Blood compiler in `workspace.blood`. From this root, run
  `bun install --frozen-lockfile` and `blood pkg fetch`. See the
  [showroom prerequisites](README.md#run-the-showroom) and the separate
  [desktop requirements](native/guide.md#build-a-desktop-window).
- Run `bun run verify` before shipping. It compiles the catalog examples
  as a consumer and compares native and Wasm Canvas output. For copy or UI
  changes, also check the affected route in the rebuilt static preview.
- Regenerate `native/android-res` with `bun native/navigation-icons.mjs`
  after changing the navigation icon list or Kineticons pin. `bun run check`
  verifies the vectors and license. Run the relevant
  [platform checks](native/guide.md#bind-system-controls) for host changes.

## Ownership

- Read [DESIGN.md](DESIGN.md) before UI changes. Keep shared models and
  HTML in `loom/`, interactive controls in `loom_web/` and demo data in
  `apps/` or `showroom/`. Don't edit generated output in `dist/`.
- Update the [runtime bundles, notices and checksums](runtime/README.md)
  with their Blood Web pin. Never mix runtime and framework revisions.
- Keep `out/` private. Do not commit commercial font binaries or local Clay
  jobs. Use the static preview unless you need the private workshop.
