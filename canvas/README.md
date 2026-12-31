<!-- readme:header:start -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://github.com/Hudger/loom/raw/HEAD/docs/readme/loom-canvas-dark.webp">
  <img src="https://github.com/Hudger/loom/raw/HEAD/docs/readme/loom-canvas-light.webp" alt="Canvas: Agent-proposed UI, rendered as validated data." width="1280">
</picture>
<!-- readme:header:end -->

# Hudger Canvas

[Open the editor](http://localhost:4418/#generative) · [Example documents](examples/) · [Component catalog](http://localhost:4418/assets/canvas-catalog.json) · [JSON Schema](http://localhost:4418/assets/canvas.schema.json)

Canvas is a small generative UI protocol and renderer written in Blood. An agent proposes **data**, not markup. The host chooses the model, owns the data, validates the resulting document and decides which intents, if any, it will honor. There is no server, generation API, analytics, payment or automatic form submission in the renderer. The showroom is a local editor, not an LLM.

## Run locally

From the workspace root, after installing the pinned toolchain and dependencies in [README](../README.md):

```sh
bun run build
out/canvas < canvas/examples/week.json > out/week-fragment.html
# Or compile and run directly:
bun --silent run canvas < canvas/examples/visit.json > out/visit-fragment.html
bun canvas/verify.mjs
```

The CLI accepts JSON on standard input and writes an escaped HTML fragment on success. Failure means nonzero status with a diagnostic on stderr and **no** HTML. Include `assets/loom.css` and then `assets/canvas.css` in the host page, relative to an asset directory created by `build.sh`. Native rendering works without Blood Web, a browser or a model. For a standalone snapshot, use the editor's HTML button. It embeds local styles, the scene's still art and the initial values in a script-free file, not subsequent field edits.

For the example below declare both direct dependencies: `deps: [Dep { name: "loom_canvas" }, Dep { name: "loom" }]`. The second provides `loom.text` for escaping the error. Neither library needs host capabilities. The CLI only needs standard input and output.

```blood
namespace example

pub fn panel(source: str) -> str {
    let result = loom_canvas.render(source)
    if !result.error.is_empty() { return "<p>${loom.text(result.error)}</p>" }
    result.html
}
```

`render_bytes` also accepts UTF-8 bytes. `loom_canvas.catalog()` returns JSON with exact component names, allowed properties, value formats, required flags and whether the component takes children. The build generates the JSON Schema from this registry. The renderer is authoritative for byte limits, lexical integer rules, duplicate keys, tree connectivity and cross-field constraints the schema cannot express.

## Generate a scene

Give the agent the catalog or schema, the facts it may use, and a short list of permitted action names. Ask for exactly one JSON object, without a fence. For example:

```json
{
  "version": 1,
  "root": "summary",
  "elements": {
    "summary": {"type": "Card", "props": {"title": "Friday route"}, "children": ["slots", "review"]},
    "slots": {"type": "Gauge", "props": {"label": "Visits booked", "value": 8, "target": 10}},
    "review": {"type": "Button", "props": {"label": "Review route", "action": "review_route"}}
  }
}
```

- A single tree, at most 80 elements and 12 levels including the root. Use every element exactly once. IDs and action symbols match `[a-z][a-z0-9_-]{0,39}`. Children are ordered IDs, not nested objects. Containers need 1–24 children. Leaves take no children. Missing `props` and `children` default to `{}` and `[]`.
- At most 24,576 UTF-8 bytes, 16 levels of JSON nesting and 262,144 output bytes. Keep raw JSON until Blood validates it: `JSON.parse` would discard duplicate keys. Use plain nonnegative integers, not decimal or exponent notation. Don't send markup, links, styles, paths or executable callbacks.
- Tables have up to six headers and 24 rows of matching width. Chart data is ordered `{label, value}` pairs. Only chart actuals go into numeric fields; use `unit` for a suffix and `Metric.value` for formatted text. Select choices must be distinct and contain any specified default. Include units, a date range and a source when reporting figures. Verify totals against the host; the validator cannot tell whether the facts are true.

Try `visit.json` for forms, `week.json` for dithered charts or `dispatch.json` for a timeline and clay notice. All eight documents contain fictional data. No generated copy should be treated as user authorization.

## Browser host

`assets/canvas.js` loads a local import-free Wasm build of the same Blood functions. The wrapper renders an isolated subtree. Keep it outside forms and outside the DOM managed by a Blood Web island. A Blood Web app can supply data and handle actions through a host boundary, without routing generated strings into framework code.

Use the **built** `dist/assets/` directory. Like other showroom modules, the editor imports siblings there: `build.sh` copies `canvas.js` and `standalone.js` from `loom_canvas/` beside `canvas_lab.js` from `showroom/`. The source directories are not web roots.

```js
import { loadCanvas } from './assets/canvas.js'
const engine = await loadCanvas()
const host = document.querySelector('#reply')
const view = engine.mount(host, event => {
  if (event.type === 'action' && event.action === 'review_route') {
    // Open a trusted review UI. Don't execute a string supplied by the model.
    openRouteReview()
  }
})
const result = view.update(rawJson)
status.textContent = result.error
// When this view is no longer needed:
view.dispose()
```

- `.render(rawJson)` returns `{html,error}` without mounting. `.update(rawJson)` replaces the current scene only after complete validation; failed edits keep the previous scene visible but inert. Recover by sending the next complete document. Use one mount per dedicated root. Replacing or disposing it releases its event listeners.
- A change emits `{type:"change",id,value}` and a button emits `{type:"action",id,action,values}`. Values are scoped to this scene and keyed by element ID. Checkboxes produce booleans; other controls produce strings. A new valid document starts with its own declared values. Persist edits in your host if you need them across revisions.
- For streaming, buffer a complete document before applying it. Cancel obsolete requests, and check the current request ID before publishing. The editor keeps a separate in-memory draft per example. No incremental patch dialect is assumed.
- These are **untrusted intents**. Offer only relevant capabilities, validate the action, resource, field values and current user's permissions on the server, and require confirmation for consequential changes. Do not render prompts for passwords or private information. Keep generated output visibly distinct from trusted host UI. This is a presentation library, not an authorization system or a sandbox for arbitrary HTML.

## Extend

Add a shape to [the registry](../loom_canvas/catalog.blood), validate new formats in [validate.blood](../loom_canvas/validate.blood) and [schema.mjs](schema.mjs), and map only checked data to a trusted Blood component in [draw.blood](../loom_canvas/draw.blood). Reuse the shared tone and chart ink rather than accepting arbitrary CSS. Add a representative JSON document and a rejected case. Run `bun run verify`; it compares native and Wasm output, checks invalid cases and ensures every registered type occurs in the example corpus. The separate [Wasm entry](../wasm/scenewasm/entry.blood) returns a one-byte success tag followed by the UTF-8 HTML or error. An insufficient destination returns zero without a partial result.
