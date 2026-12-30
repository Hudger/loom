# Building Hudger screens in Blood

**Choose Blood Web for an interactive application.** Plain Blood remains a first-class option for server-rendered components, documents and other browser stacks. The [same quote](http://localhost:4418/#integrations) runs both ways.

| Layer | Responsibility | Browser costs |
| --- | --- | --- |
| `hudger` | Escaped HTML, options, tokens, CSS and pricing rules. Only needs the official `html` dependency. | No framework. For an interactive template, load only the behaviors you use. |
| `hudger_web` | Typed `web.View` controls. Takes the same `hudger.PlanOption` and `hudger.CountDisplay` as the core functions. | Included in a Blood Web application's Wasm. |
| `apps` | Concrete interactive screens, state, messages and server-rendered fragments. | `apps.wasm` + Blood Web's loader. |
| `browser` | The single `bw_call` ABI entry and registry. | No host imports in the compiled module. |
| `showroom` | Static page generation and local examples. | No application server required for these demos. |

## Try both implementations

```sh
bun install --frozen-lockfile
blood pkg fetch
bun run verify
bun run preview
```

[Blood Web Fairway](http://localhost:4418/fairway.html) and [plain Fairway](http://localhost:4418/fairway-plain.html) present the same service plan. The page shell and `hudger.care_total` are shared. The screen starts at $224. Raise the lawn to 6,000 sq ft, pick every other week and enable bed weeding. Both should reach $152 for two visits. Review, edit and reset. No data leaves your browser.

- [Core](hudger/care.blood): `CarePlan` represents the business inputs. `care_total` works in native Blood, in a browser Wasm export and inside an interactive Blood Web app. Prices use integer cents.
- [Core markup](hudger/plan.blood): `hudger.care_quote()` emits ordinary HTML. An optional [ES module](hudger/care.js) wires the controls to [a narrow Wasm export](bridge/care.blood). This path never loads Blood Web.
- [Blood Web](apps/fairway.blood): the same `draw` function produces the initial HTML and the live browser view. A typed message changes state. There is no Fairway-specific JavaScript on this page. `web` ships a JavaScript runtime; the application itself is in Blood.
- [Web controls](hudger_web/controls.blood): use these inside `web.View` rather than injecting interactive markup with `Html.trusted`. A button that only has a string `data-action` is not a typed event handler.
- [Tests](apps/fairway_tests.blood): test messages, review transitions and initial markup without opening a browser. Use the live comparison to test event wiring.

## Add a screen

1. Put pricing, permissions-independent business rules and unit tests in `hudger/`. Add any reusable CSS next to the Blood functions. For a normal consumer, `hudger` alone is sufficient. The verification command renders the catalog snippets in a separate workspace with only that package.
2. In `apps/`, define a `web.Wire` state type and message enum. Keep the handler and drawing function free of host access. Register the resulting `web.Part` in `browser/entry.blood`. Names must be unique within the `apps` namespace.
3. Give the part an initial render via `web.render_html` and `v.island`. Serve the Wasm from the same URL you pass as `src`. Include `runtime/blood-boot.min.js` as a module. The framework attaches events to the rendered elements. Keep the supplied CSS and script URLs local.
4. Add a Studio composition under `showroom/` and a matching entry in `showroom/studio.blood`. Use `framework: true` for the default Blood Web controller. Keep app-specific styling in `showroom/studio/`.
5. Build and verify. Check keyboard operation, narrow screens, text overflow, reduced motion, stale data, independent instances and reload behavior.

## Upgrades and production

The pinned framework is [Anomaly's experimental Blood Web v4](https://github.com/anomalyco/blood-web/tree/84b98590412bd3a321cf437b4eb7f6838eec04ff). Review the [upgrade checklist](runtime/README.md) when updating the toolchain. Upgrade the compiler, the Git dependency and the framework's matching JavaScript runtime deliberately. A compatible new compiler alone is not evidence of browser compatibility.

These are UI examples. A real CRM must authorize and validate changes server-side, own durable records, protect private data and resolve concurrent edits. Never grant access based on a hidden button or trust a client-supplied total.