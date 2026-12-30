---
name: hudger-generative-ui
description: Authors, validates and integrates Hudger Canvas v1 agent JSON scenes in Blood, including forms, charts, reports, native HTML, Wasm and host intents. Use when a model produces a UI document or a Canvas host changes. Skip normal static component design, image generation, and unrelated JSON or JsonUI plugin work.
---

# Hudger Canvas for agents

Canvas accepts a data tree, **not generated code**. The user or host supplies the allowed facts and action names. A field value, button or model response does not authorize a change to a customer record.

1. Read [the contract](../../../canvas/README.md) and start with the closest [scene](../../../canvas/examples/). Use a build from the current revision (`bun run build` at the kit root) and read `dist/assets/canvas-catalog.json` and the relevant definitions in `dist/assets/canvas.schema.json`. If builds are unavailable, read the [Blood registry](../../../hudger_ui/catalog.blood). Do not invent component names or properties.
2. Choose one goal. Prefer a short `Report` for analysis or a `Card` for a task. Add a `Grid` of two `Metric` leaves only when the numbers warrant comparison. Use a `Gauge` for actual versus target, `AreaChart` for equal time intervals and `Table` for exact prices. Keep source, units, totals, date range and uncertainty visible. If the data is missing, use `Empty` or a clear question. Never turn a missing value into zero.
3. Return `{"version":1,"root":"main","elements":{"main":{"type":"Text","props":{"text":"No visits scheduled."}}}}` in shape, changing the contents to the job. Use short lowercase IDs, one parent per child and no unused nodes. Limits: 24,576 UTF-8 bytes, 80 nodes, 12 tree levels, 24 children per container. Use only catalog fields. No script, HTML slots, CSS, URLs or arbitrary icon paths.
4. Give each `Field`, `Select` or `Check` a clear label and distinct ID. Every `Button` requires a host-approved `action` symbol. If none was supplied, omit the **entire button** or ask which actions are allowed. For a host, scope the mount and dispose it; ignore stale model completions. Validate and authorize intent and values independently. Confirm consequential changes in trusted UI.
5. Validate the **original JSON text**, not a parsed and reserialized substitute. From the kit root: `bun --silent run canvas < out/scene.json > out/scene.html`. Nonzero exit means no usable output. Fix the named component or tree error and retry. Check values against the source. For layout or host work exercise [the editor](http://localhost:4418/#generative) at phone width, including the event payload and invalid-edit recovery. Run `bun run verify` for code changes.
6. For a machine consumer, return only the requested document with no surrounding prose or Markdown fence. For a human, include the validated JSON and requested preview. Streaming hosts should apply only complete validated snapshots, not partial HTML.
