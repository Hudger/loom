<!-- readme:header:start -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://github.com/Hudger/loom/raw/HEAD/docs/readme/loom-web-dark.webp">
  <img src="https://github.com/Hudger/loom/raw/HEAD/docs/readme/loom-web-light.webp" alt="Blood Web: Typed screens for Blood Web applications." width="1280">
</picture>
<!-- readme:header:end -->

# Building Hudger screens in Blood

**Choose Blood Web for an interactive application.** Plain Blood remains a first-class option for server-rendered components, documents and other browser stacks. The [same quote](http://localhost:4418/#integrations) runs both ways.

| Layer | Responsibility | Browser costs |
| --- | --- | --- |
| `loom` | Escaped HTML, options, tokens, CSS and pricing rules. Only needs the official `html` dependency. | No framework. For an interactive template, load only the behaviors you use. |
| `loom_web` | Typed `web.View` controls. Takes the same `loom.PlanOption` and `loom.CountDisplay` as the core functions. | Included in a Blood Web application's Wasm. |
| `apps` | Concrete interactive screens, state, messages and server-rendered fragments. | `apps.wasm` + Blood Web's loader. |
| `wasm/browser` | The single `bw_call` ABI entry and registry. | No host imports in the compiled module. |
| `showroom` | Static page generation and local examples. | No application server required for these demos. |

## Try both implementations

From the [workspace root](../README.md):

```sh
bun install --frozen-lockfile
blood pkg fetch
bun run verify
bun run preview
```

[Blood Web Fairway](http://localhost:4418/fairway.html) and [plain Fairway](http://localhost:4418/fairway-plain.html) present the same service plan. The page shell and `loom.care_total` are shared. The screen starts at $224. Raise the lawn to 6,000 sq ft, pick every other week and enable bed weeding. Both should reach $152 for two visits. Review, edit and reset. No data leaves your browser.

- [Core](../loom/care.blood): `CarePlan` represents the business inputs. `care_total` works in native Blood, in a browser Wasm export and inside an interactive Blood Web app. Prices use integer cents.
- [Core markup](../loom/plan.blood): `loom.care_quote()` emits ordinary HTML. An optional [ES module](../loom/care.js) wires the controls to [a narrow Wasm export](../wasm/bridge/care.blood). This path never loads Blood Web.
- [Blood Web](../apps/fairway.blood): the same `draw` function produces the initial HTML and the live browser view. A typed message changes state. There is no Fairway-specific JavaScript on this page. `web` ships a JavaScript runtime; the application itself is in Blood.
- [Web controls](../loom_web/controls.blood): use these inside `web.View` rather than injecting interactive markup with `Html.trusted`. A button that only has a string `data-action` is not a typed event handler.
- [Tests](../apps/fairway_tests.blood): test messages, review transitions and initial markup without opening a browser. Use the live comparison to test event wiring.

## Reuse a component

Open [Crew counter](http://localhost:4418/#web-controls/crew-counter) and choose **Blood**. `apps.piece(.Counter)` embeds a complete, independently hydrated demo. To use just the control, take the `loom_web.counter` call from [the view](../apps/pieces.blood) and pass your own count, limits and messages. For a larger example, [the pipeline](../apps/pipeline.blood) uses [a separate opportunity model](../apps/sales.blood). The full module downloads include the views and state, not a standalone workspace.

For the demos, use this workspace with `Dep { name: "apps" }` in your page package. In another workspace include `loom`, `loom_web`, `apps`, `wasm/browser` and the matching `runtime/` assets. Use the same `web` pin in packages that call it directly. Follow `build.sh` for the browser target, asset pass and photo files. `loom_web/icons.txt` lists the icons used by the interactive views, including ones that first appear after a click. Update that list when adding new glyphs. A plain consumer does not need any of these Web dependencies.

## Connect a chart to a list

Use [the report example](../apps/reports.blood) when a selected date should drive more than a tooltip. Its model stores a window, metric, service, day and expanded visit. The plot and ledger use the same completed visits. The comparison is the preceding window of equal length, with each date paired by position. The service list always shows the full window so a filter can be changed or cleared.

For static output, pass `loom.Trend` to [loom.comparison_chart](../loom/report.blood). It includes a table of exact values. For a controlled chart, pass that trend and a zero-based selected index to [loom_web.daily_trace](../loom_web/report.blood). The view emits an index. Update state and restore focus to `trace/point-N` as in `report_event`. Scope the IDs under a keyed parent when composing several charts. Keep the date buttons available on touch screens. Amounts here are whole dollars, not invoice cents.

## Fit a visit into a shift

The [visit planner](../apps/planner.blood) has three sample requests and a week of existing work. Start with `loom.Shift { busy: loom.slot_mask(0, 4), work: 3, travel: 1 }`. Bit zero starts at 8 AM and bit 19 ends at 6 PM. This crew is busy until 10 AM. A 90-minute visit followed by a 30-minute drive requires **four consecutive free half hours**. `loom.shift_starts` returns only those start offsets. `loom.shift_strip` renders the same shift with a text equivalent, without the Web runtime.

Use [the controlled picker views](../loom_web/planner.blood) inside your own part. The example keeps a single selection, derives availability from the base schedule plus accepted visits, and checks the exact proposal and revision again on submit. An alternative opening changes only the preview. Saving replaces the submit button with a receipt and Undo. In production, authorize the change and recheck the slot atomically against the server's calendar before confirming a booking.

## Review a batch before acting

The [invoice worklist](../apps/billing.blood) keeps selected invoice IDs separate from the order of rows. Search and age filters drop the old selection. Sorts preserve it. The header checkbox reports a mixed state when only some eligible rows are selected. An invoice due today is not overdue. Saving a local reminder draft neither pays an invoice nor sends email.

Reuse [selection_mark and selection_bar](../loom_web/billing.blood) for other bulk operations. Use integer cents for [amount_breakdown](../loom/billing.blood); it distinguishes credit from a balance due. Freeze the proposed recipients during review and recheck the exact IDs and revision on submit. A production service must check current balances, permissions and contact preferences again on the server.

## Add a component

1. Put pricing, permissions-independent business rules and unit tests in `loom/`. Add any reusable CSS next to the Blood functions. For a normal consumer, `loom` alone is sufficient. The verification command renders the catalog snippets in a separate workspace with only that package.
2. In `apps/`, define a `web.Wire` state type and message enum. Keep the handler and drawing function free of host access. Register the resulting `web.Part` in `wasm/browser/entry.blood`. Names must be unique within the `apps` namespace.
3. Give the part an initial render via `web.render_html` and `v.island`. Serve the Wasm from the same URL you pass as `src`. Include `runtime/blood-boot.min.js` as a module. The framework attaches events to the rendered elements. Keep the supplied CSS and script URLs local.
4. Add a `spec` to the appropriate group, following [the component examples](../showroom/crm.blood). Pass the name of the real top-level view function and its Blood module so [the source pass](../showroom/web-sources.mjs) can include them. The showroom loads the framework on the first visit to a section with an island.
5. Build and verify. Check keyboard operation, narrow screens, text overflow, reduced motion, stale data, independent instances and reload behavior.

## Upgrades and production

The pinned framework is [Anomaly's experimental Blood Web v4](https://github.com/anomalyco/blood-web/tree/84b98590412bd3a321cf437b4eb7f6838eec04ff). Review the [upgrade checklist](../runtime/README.md) when updating the toolchain. Upgrade the compiler, the Git dependency and the framework's matching JavaScript runtime deliberately. A compatible new compiler alone is not evidence of browser compatibility.

These are UI examples. A real CRM must authorize and validate changes server-side, own durable records, protect private data and resolve concurrent edits. Never grant access based on a hidden button or trust a client-supplied total.
