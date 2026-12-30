# Hudger UI Kit

A UI library for landscape and field service software. **Blood 0.0.26** is the language and toolchain. **Blood Web v4** is the default framework for new interactive screens. The core package also works on its own, with no framework dependency. No React or application server required for the showroom.

[Try both renderers](http://localhost:4418/#integrations) · [Blood Web integration guide](BLOOD-WEB.md) · [Upgrade with Anomaly](runtime/README.md)

[**Try the Hudger CRM landing page**](http://localhost:4418/flex.html). Call a sample landscaper as Maya, change her quote, print it, and schedule the work. The [page](showroom/flex.blood) combines a [Blood Web island](apps/flex.blood) with the kit’s photo comparison and FAQ controls. The script can be read aloud when the browser has a local English voice. There’s no microphone, call service or CRM write. Sample data resets on reload. Link directly to [the estimate](http://localhost:4418/flex.html#estimate) or [the work order](http://localhost:4418/flex.html#crew) to skip the call.

Start in the [component library](http://localhost:4418/#components). Browse 159 examples in a grid or list. Press `/` to filter by name or Blood function. Use `⌘ K` / `Ctrl K` to jump to workflows, revisit recent examples, open saved components or switch themes. Recent routes stay in this tab's session. Each example has a preview, copyable Blood and a shareable address such as [Job fields / Service address](http://localhost:4418/#fields/service-address). The [template preview](http://localhost:4418/#overview) and [Studio](http://localhost:4418/#studio) remain separate references. See [DESIGN.md](DESIGN.md) for the visual language.

### Collapsible navigation

Use **Collapse sidebar** at the bottom left to get a 64px rail. The first three icons are direct links. Select a group for its pages, or use the arrow keys and Escape. The desktop choice survives reloads without changing the phone drawer.

For another app, see [the showroom shell](showroom/main.blood). Place `hudger.sidebar_navigation(id, label, primary, groups)` inside a sized `aside.h-sidebar`. Use `hudger.sidebar_link(href, label, glyph)` for the primary links and each `hudger.SidebarGroup`'s `links`; supply application-owned destinations, not arbitrary markup or elements with IDs. The kit asset pass includes the CSS and controller. This is separate from `hudger.sidebar`, the static two-column layout helper.

```js
import { initSidebar } from './assets/sidebar.js'
const sidebar = initSidebar(document.querySelector('.h-sidebar'), { storageKey: 'myapp.sidebar' })
sidebar.select('#jobs') // call on each route with the matching href
// sidebar.destroy() when unmounting
```

The controller sets `data-sidebar-compact` on the document root (or a supplied `scope`). Read the same key before first paint as in [theme.js](showroom/theme.js). Keep the rail in the layout or match the fixed rail's width and breakpoint on the content as in [site.css](showroom/site.css).

### Work with an agent

OpenCode discovers three project skills in [`.agents/skills`](.agents/skills/) when you open this repository. No global install is needed. Start at the kit root so the examples, generator and verification commands resolve. If your app lives in a different checkout, keep the kit available alongside it and point the agent to these guides in the kit.

| Skill | Example request |
| --- | --- |
| [`hudger-ui`](.agents/skills/hudger-ui/SKILL.md) | Build a crew availability filter in Blood Web. Include an empty state and a keyboard-accessible reset. |
| [`hudger-generative-ui`](.agents/skills/hudger-generative-ui/SKILL.md) | Return a validated Canvas scene: six of eight visits booked for tomorrow. Only allow `review_route`. |
| [`hudger-clay`](.agents/skills/hudger-clay/SKILL.md) | Prepare a recipe for a lilac measuring tape with a transparent sway loop. Do not generate yet. |

Use the first for application code, the second for runtime documents and the third for art. The [quick start](http://localhost:4418/#start) includes prompts you can copy. Make new artwork in the [Clay workshop](http://localhost:4418/#clay) or [from the command line](clay/README.md#make-a-new-one). Only generation uses your ChatGPT subscription.

### Generate UI from structured data

[Hudger Canvas](http://localhost:4418/#generative) turns versioned agent JSON into real components using the same Blood renderer natively and in WebAssembly. Edit eight working scenes, try a form, inspect host events, and download the schema or a static snapshot. [Integration guide](canvas/README.md) · [example documents](canvas/examples/).

### Assemble components quickly

1. Open [Saved components](http://localhost:4418/#components/saved). Choose **Service page** or **New job form** for plain Blood, **Crew dispatch** or **Office desk** for Blood Web. A starter set adds only missing examples. You can also bookmark individual examples from the catalog.
2. In **Order & code**, use the arrows to rearrange calls. A spacing choice wraps them in `hudger.stack`; **No wrapper** returns their combined markup. Search within Saved to work with a subset. Moving one match past another leaves hidden bookmarks in place. Only the ordered routes are saved on this device.
3. **Copy Blood** copies the visible calls as one `components()` function. **Download .blood** adds a `namespace starter` header; change it to your package namespace. Include a `hudger` dependency and, for calls to `apps.`, the [Blood Web setup](BLOOD-WEB.md#reuse-a-component). Give fields unique IDs and swap in your own images, text and destinations. Finish with the [asset pass](#reuse-the-library).

Plain snippets don't register event handlers or include the surrounding demonstration. For connected examples like the plant catalog, use the whole collection to see how the pieces affect one another.

Open the [operations dashboard](http://localhost:4418/#reports/operations-dashboard) to trace a revenue total to the visits that earned it. Select a figure, choose a service, then use the chart or the day buttons to open the matching work. The [dashboard collection](http://localhost:4418/#reports) also has a plain Blood comparison plot and four smaller Blood Web examples.

Try the [visit planner](http://localhost:4418/#scheduling/visit-planner). Select Friday to see a full day, accept the suggested Saturday opening, add it to the sample schedule and undo the change. The [scheduling collection](http://localhost:4418/#scheduling) breaks that flow into a request queue, week picker, crew rows, start times and a plain Blood shift strip.

In the [invoice worklist](http://localhost:4418/#billing/invoice-worklist), open a customer, check payments and select overdue invoices. Review each reminder before saving sample drafts. Sorting preserves the selection; searching or changing the filter clears it. Nothing is delivered or persisted. [Billing](http://localhost:4418/#billing) also includes the smaller views and a static amount breakdown.

For interactive Blood Web examples, browse [16 controls](http://localhost:4418/#web-controls), including [stage totals](http://localhost:4418/#web-controls/stage-money-line) and [handoffs](http://localhost:4418/#web-controls/stage-handoff), or try a [sales pipeline, dispatch inbox and crew day sheet](http://localhost:4418/#crm). The Blood tab includes the view function and a link to its full module. The examples use fictional records and independent, in-memory state. Changes last until reload.

### Data and input components

[Chart studio](http://localhost:4418/#ink) is a Blood Web editor for plain Blood charts. Edit five daily readings, compare columns, area and steps, and try six print patterns in four colors. **Copy Blood** exports the same values as a standalone `hudger.bar_chart` or `hudger.area_chart` call. Invalid or missing readings disable the export rather than substituting zeros.

- [Charts](http://localhost:4418/#charts): use `ChartStyle` to select `.Dither`, `.Stripe`, `.Hatch`, `.Gradient`, `.Dots` or `.Lines`, a series `color`, a signed `delta` and a `note`. `.Solid` remains available for an untextured series. `area_chart` takes `.Linear` or `.Step`. `chart_periods` accepts trusted panels, and shows all periods when JavaScript is unavailable.
- [Business charts](http://localhost:4418/#insights): revenue vs. forecast, conversion funnel, contribution, targets, capacity, ranked bars, retention, margin, workload and receivables. Money inputs are cents; a negative actual in `ForecastPoint` denotes missing data, not zero.
- [Job fields](http://localhost:4418/#fields): prices, units, phone extensions, dates, addresses, budget cards, weekdays, service chips and photo capture. `FieldHelp` carries validation messages. The browser submits native input values; always validate on the server too.
- [Searchable dropdown](http://localhost:4418/#forms/searchable-dropdown): single-select menus with 10 or more options open with a search field. Smaller menus, multi-selects and visible list boxes keep native behavior. The asset build loads the enhancement on documents with a select. For custom pages or dynamically inserted fields, `initFields(document)` also enables it. The original select still owns its value, validation and form events.
- [Date & time](http://localhost:4418/#pickers): `date_input` and `time_input` are native controls. Use `date_picker` and `time_picker` for popovers, `calendar` and `time_slots` for inline selection, `date_range_picker` for an inclusive interval, or `date_time_picker` to combine a day with available starts.
- [Clay workshop](http://localhost:4418/#clay): ten transparent PNG/GIF pairs, downloadable recipes, and [illustrated components](http://localhost:4418/#illustrations). [Generate more](clay/README.md) with the Blood worker and the host's ChatGPT sign-in through OpenAI's Codex client. No OpenCode or image plugin needed. Use clay sparingly for art or an expressive icon, and Kineticons for tiny controls.

Optional progressive enhancements, after loading `kit.css`:

```js
import { initFields } from './assets/fields.js'
import { initPickers } from './assets/pickers.js'
import { initPlots } from './assets/plot.js'
initFields(document) // sync paired date/time limits and color readout
const stopPickers = initPickers(document) // call stopPickers() before unmounting
initPlots(document) // period selection, linked donut legend and number motion
```

```blood
hudger.date_time_picker(
    hudger.DateField { id: "visit", value: "2027-01-08", marked: ["2027-01-11"] },
    hudger.TimeField { id: "start", min: "08:00", max: "16:30", step: 30,
        blocked: ["12:00", "2027-01-08T10:00"] },
)
```

Each `id` also names its native form value. Use distinct IDs. Ranges submit `id-from` and `id-to`. Dates are `YYYY-MM-DD`, times are local `HH:MM` and `step` is in minutes. These are civil values, not UTC instants. Display format never changes the submitted value. `Today` uses the device date. Arrow keys move focus, Page Up/Down changes months (Shift for years), Enter selects and Escape dismisses a popover. Without `initPickers` the native fields remain available. Validate intervals, time zones and availability on the server before booking.

For a coordinated light/dark change, import `themeSwitcher` from `./assets/palette.js` and bind its return value to the theme button once. The callback receives the applied mode for your button state and optional storage. Set the initial `data-theme` on `<html>` before paint. The kit and Flex use the same transition, but Flex never writes the kit's preference.

```js
import { themeSwitcher } from './assets/palette.js'
const button = document.querySelector('[data-toggle-theme]')
const reflect = mode => button.setAttribute('aria-pressed', String(mode === 'dark'))
reflect(document.documentElement.dataset.theme)
button.addEventListener('click', themeSwitcher(reflect))
```

Use the [command menu](http://localhost:4418/#overlays/command-menu) for grouped actions. Render the `hudger.command_menu` example, add a trigger and an output, then bind it once. Typed commands pass data to the host; they never run code. Arrow keys move the active option, Enter selects it and Escape cancels.

```html
<button type="button" aria-haspopup="dialog" aria-controls="job-actions">Job actions</button>
<output id="choice"></output>
<script type="module">
  import { initCommands } from './assets/command.js'
  const trigger = document.querySelector('[aria-controls="job-actions"]')
  const menu = initCommands(document.getElementById('job-actions'), {
    select({ key }) { document.getElementById('choice').value = key },
  })
  trigger.onclick = () => menu.open()
  // Before unmounting: trigger.onclick = null; menu.destroy()
</script>
```

The chart direction draws on [Dither UI’s print screens](https://dither-ui.com/docs/print-screens/) and [dashboard](https://dither-ui.com/docs/dashboard/). Hudger uses original Blood, CSS and SVG implementations. The asset build generates the same square-cell screens for the kit and offline Canvas exports. Charts need no client-side drawing library or remote service.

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

Open [localhost:4418](http://localhost:4418/). Caddy serves `dist/` on `0.0.0.0:4418`. Only local browsers can use the [Clay API](clay/README.md#private-workshop) by default. Set `HUDGER_BIND=127.0.0.1` to keep the whole preview local. For the static showroom without generation, run `bun run preview:static`. Rebuild and refresh after edits; restart the preview after changing the server. Serve `.wasm` as `application/wasm`, not via `file://`.

Showroom pages use content hashes in asset URLs and an import map for nested modules. Keep query strings in cache keys. After a rebuild, reload the document rather than just changing the `#` route. When hosting elsewhere, serve HTML with `Cache-Control: no-cache` so browsers revalidate it.

### Try these routes

- [Dispatch](http://localhost:4418/#dispatch): select a job to edit crew, time or duration. Drag a tag on desktop or edit it using the same form on mobile. The board rejects overlapping visits and offers undo. Times are half-hour slots from 8 AM to 6 PM.
- [Landing page](http://localhost:4418/#landing): request a site visit and follow the receipt to Dispatch. The template reserves the earliest open hour on the sample board across seven days, starting with the sample morning.
- [Customers](http://localhost:4418/#customers): filter, sort, select or add a contact, then open an estimate for them.
- [Estimates](http://localhost:4418/#estimates): edit lines, discount and tax. Discount rounds first to the nearest cent (half up), then tax on the net amount rounds the same way. Save a local draft, copy a summary or print.
- [Icons](http://localhost:4418/#icons): 45 picks for landscaping and the full searchable Kineticons library. Try `mower`, `irrigation` or `mulch`. Select an icon to copy a Blood call.
- [Motion](http://localhost:4418/#motion): replay six real interface states at normal or quarter speed, or view the static result. The device's reduced-motion setting always wins. Copy a scene's CSS for its keyframes, durations and standalone fallbacks.
- [Type & spacing](http://localhost:4418/#typography): copy a role such as `font: var(--type-label)` or `padding: var(--space-4)`. Check the current [theme colors and contrast](http://localhost:4418/#colors) before pairing text and backgrounds.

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
- Hudger headings and the wordmark use [Recoleta](https://www.latinotype.com/typefaces/recoleta). The outlined logo SVGs need no installed fonts. The commercial font files are not in Git. For a licensed showroom, place `Recoleta-Regular.woff2` and `Recoleta-Medium.woff2` in ignored `out/brand/` before building. Only the showroom asset pass copies these to `dist/assets/`. Without them, headings fall back to Georgia or the system serif. For a separate product supply your own licensed `@font-face` rules or override `--display`. Only host the files on licensed sites; do not redistribute `dist/` as a kit.
- Fontsource Latin variable fonts: Manrope and JetBrains Mono. Studio also uses Literata, Archivo and Schibsted Grotesk. The build copies their licenses next to the WOFF2 files.
- The Hudger Loop SVGs, custom foothills illustration and sample imagery are project assets.
- `bun run check` runs Blood check, lint, tests and the Bun asset tests. Blood lint reports advisory `swappable_str_params` notes on positional text arguments. `bun run build` compiles the native and Wasm targets and fails for unknown icon names or variants.
- `bun run verify` includes both steps, checks assets, IDs, the pinned runtime, the interactive ABI and source downloads, exercises the pricing Wasm exports, and renders the plain snippets in a fresh workspace without Blood Web. It then checks the interactive snippets and a mixed selection with the framework installed.
