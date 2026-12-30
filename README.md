# Hudger UI Kit

A UI library for landscape and field service software. **Blood 0.0.26** is the language and toolchain. **Blood Web v4** is the default framework for new interactive screens. The core package also works on its own, with no framework dependency. No React or application server required for the showroom.

[Try both renderers](http://localhost:4418/#integrations) · [Blood Web integration guide](BLOOD-WEB.md) · [Upgrade with Anomaly](runtime/README.md)

The showroom pairs 53 interactive examples with Blood snippets. The **Code** button above a template opens its actual `.blood` source. Press `⌘ K` / `Ctrl K` to find a component, CRM template or full-page [Studio site](http://localhost:4418/#studio). See [DESIGN.md](DESIGN.md) for the visual language.

Follow the device theme on first visit, then keep your explicit choice. Use
`?theme=dark` or `?theme=light` to share a specific look without overwriting the
recipient's preference. Black uses a true #000 canvas and its own night artwork.

## Run

Use [Blood v0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang 16+, `wasm-ld`, Bash, Bun and Caddy. Blood is pre-alpha; the compiler and the official `html` dependency are pinned together.

```sh
bun install --frozen-lockfile
blood pkg fetch
bun run verify
bun run preview
```

Open [localhost:4418](http://localhost:4418/). The preview binds to `0.0.0.0:4418` and serves only `dist/`. For a local-only server, use `caddy file-server --listen 127.0.0.1:4418 --root dist` instead. Rebuild and refresh after edits. Serve `.wasm` as `application/wasm`, not via `file://`.

### Try these routes

- [Dispatch](http://localhost:4418/#dispatch): select a job to edit crew, time or duration. Drag a tag on desktop or edit it using the same form on mobile. The board rejects overlapping visits and offers undo. Times are half-hour slots from 8 AM to 6 PM.
- [Landing page](http://localhost:4418/#landing): request a site visit and follow the receipt to Dispatch. The template reserves the earliest open hour on the sample board across seven days, starting with the sample morning.
- [Customers](http://localhost:4418/#customers): filter, sort, select or add a contact, then open an estimate for them.
- [Estimates](http://localhost:4418/#estimates): edit lines, discount and tax. Discount rounds first to the nearest cent (half up), then tax on the net amount rounds the same way. Save a local draft, copy a summary or print.
- [Icons](http://localhost:4418/#icons): 45 picks for landscaping and the full searchable Kineticons library. Try `mower`, `irrigation` or `mulch`. Select an icon to copy a Blood call. [Motion](http://localhost:4418/#motion) has replayable CSS examples.

### Studio sites

| Site | What to try | Reusable parts |
| --- | --- | --- |
| [Fairway](http://localhost:4418/fairway.html) | Choose a mowing frequency and extras, then review and edit the plan. Compare with the [plain renderer](http://localhost:4418/fairway-plain.html). | [Shared option tiles, count display, four-week quote](http://localhost:4418/#integrations) |
| [Afterlight](http://localhost:4418/afterlight.html) | Dim a courtyard at dusk, choose a lighting layout, change quantities and download the plan. | [Photo comparison, dimmer, stepper, searchable photo library](http://localhost:4418/#media) |
| [Understory](http://localhost:4418/understory.html) | Pick a bloom month, inspect a plate and save a plant to the priced market list. | [Bloom calendar, plant cards, profile viewer, planting list](http://localhost:4418/#garden) |
| [Drystack](http://localhost:4418/drystack.html) | Change a wall preset or switch material to update the elevation and cut sheet. | [Dimensions, material selector, takeoff](http://localhost:4418/#masonry). Blood computes prices both natively and in Wasm. |
| [Frontline](http://localhost:4418/frontline.html) | Play a morning snow shift, select a plow and acknowledge a disruption. | [Route map, playback, crew roster, incidents, priority sites](http://localhost:4418/#snow) |

The Studio footer links to each page's Blood composition. Stylesheets live in `showroom/studio/`. Interactive Blood Web sites also link to the island's source in `apps/`. Each site is a working document, not a screenshot.

Use one controller per composition. Pass the container to `initMasonry(root, wasm)` (a length and a height, stone, faces, cap, waste, figure and takeoff) or `initBloom(root)` (calendar, plates and list). For a map-free dispatch list, call `initStorm(root)` on a `data-fl` container with route buttons and panels. A timeline can take a fourth argument for a unique ID prefix. Give each independent radio group its own form and each field its own ID.

**These are templates, not a CRM backend.** Use fictional data. The sample schedule and directory reset on refresh. Theme, planting list and an explicitly saved estimate live in this browser only. No booking, review, message, payment, price or tax rate is real. The wall estimate is not an engineering specification. A production integration must supply its own persistence, authorization, validation and customer communications.

## Reuse the library

- `hudger/`: the pure Blood component package, CSS, bundled browser behaviors, logo art and asset adapter. No host grants in `hudger/package.blood`.
- `hudger_web/`: optional Blood Web controls with typed messages and the same CSS and data contracts.
- `apps/` and `browser/`: server-rendered interactive parts and a single freestanding Wasm entry. The version-matched Anomaly browser loader, optional chunks and MIT license are in `runtime/`.
- `bridge/`: WebAssembly for the CRM templates and live [contrast checker](http://localhost:4418/#colors), which uses Blood's official `color` package.
- `showroom/`: page compositions, examples, fixtures, photographs, navigation, lazy icon browser and workflow controllers.

For a sibling app in this workspace, add the app folder to `workspace.blood` and put `Dep { name: "hudger" }` in its `package.blood` dependencies. For a separate workspace, copy the `hudger/` folder into its members, pin the same compiler, install the Bun dependencies in this repo's `package.json` and run `blood pkg lock`. The Blood functions return HTML strings:

```blood
namespace example

pub fn card() -> str {
    let state = hudger.badge("Scheduled", .Green)
    let logo = hudger.icon("tractor", 24, "duotone")
    let edit = hudger.button("Move visit", "move", hudger.Button { glyph: "calendar-clock" })
    "<section class='h-panel h-row'>$logo$state$edit</section>"
}
```

Write the full document to a file with a link to `assets/kit.css`, then run `bun hudger/assets.mjs path/to/document.html public` from the workspace root. It writes `public/index.html`, inlines only the requested Kineticons and their motion, and copies the stylesheet, fonts, notices, `gallery.js` and `ui.js`. For a custom build pipeline use `inlineIcons(html)` from that module. Don't omit this pass: `hudger.icon` deliberately emits a marker, not a link to a remote sprite.

Register `initGallery()` from `assets/gallery.js` after the DOM is ready for segmented controls, tabs, drawers, progress and other interactive patterns. Use `toast(message, optionalUndo)` and `copy(text)` from `assets/ui.js`. Buttons emit `data-action`; attach your handlers to your own container. For workflow-specific controllers and the Wasm loader, see `showroom/site.js`. Set `data-theme="dark"` on the HTML root for dark mode. Include the sample art from `showroom/assets/` only if you reference it.

**Composition boundary:** functions escape text and quoted attributes with Blood's `html` package. Slots (`body`, `inner`, `proof`, etc.) are markup for composing trusted components, not untrusted input. Escape free text with `hudger.text`, use trusted local asset names and validate link targets separately. Keep IDs unique. Never insert arbitrary strings into a script or CSS context.

## Assets and checks

- [Kineticons](https://github.com/fabwaseem/kineticons) `@kineticons/core` 0.4.1: 2,850 drawings including 767 brand marks. The full browser loads only on the Icons page. Three rendering styles where supported, hover/focus motion and reduced-motion CSS. MIT and upstream notices are copied to `dist/assets/`. Brand marks remain their owners' trademarks.
- Fontsource Latin variable fonts: Gabarito, Manrope and JetBrains Mono. Studio also uses Literata, Archivo and Schibsted Grotesk. The build copies their licenses next to the WOFF2 files.
- The Hudger Loop SVGs, custom foothills illustration and sample imagery are project assets.
- `bun run check` runs Blood check, lint, tests and the Bun asset tests. Blood lint reports advisory `swappable_str_params` notes on positional text arguments. `bun run build` compiles the native and Wasm targets and fails for unknown icon names or variants.
- `bun run verify` includes both steps, checks assets, IDs, the pinned runtime, the interactive ABI and Studio source downloads, exercises the pricing Wasm exports, and compiles the visible component snippets in a fresh workspace without Blood Web.
