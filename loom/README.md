<!-- readme:header:start -->
[![Components: Plain HTML components and shared assets.](../docs/readme/loom-components.webp)](../docs/readme/loom-components.webp)
<!-- readme:header:end -->

# Loom components

Use the core `loom` package for plain HTML. For typed interactive screens, see the [Blood Web guide](../loom_web/README.md). Run commands from the [workspace root](../README.md).

## Reuse the library

For a sibling app in this workspace, add the app folder to `workspace.blood` and put `Dep { name: "loom" }` in its `package.blood` dependencies. For a separate workspace, copy the `loom/` folder into its members, pin the same compiler, install the Bun dependencies in this repo's `package.json` and run `blood pkg lock`. The Blood functions return HTML strings:

```blood
namespace example

pub fn card() -> str {
    let state = loom.badge("Scheduled", .Green)
    let logo = loom.icon("tractor", 24, "duotone")
    let edit = loom.button("Move visit", "move", loom.Button { glyph: "calendar-clock" })
    "<section class='h-panel h-row'>$logo$state$edit</section>"
}
```

Write the full document to a file with a link to `assets/loom.css`, then run `bun loom/assets.mjs path/to/document.html public` from the workspace root. It writes `public/index.html`, inlines only the requested Kineticons and their motion, and copies the stylesheet, fonts, notices, `gallery.js` and `ui.js`. For a custom build pipeline use `inlineIcons(html)` from that module. Don't omit this pass: `loom.icon` deliberately emits a marker, not a link to a remote sprite.

Register `initGallery()` from `assets/gallery.js` after the DOM is ready for segmented controls, tabs, drawers, progress and other interactive patterns. Use `toast(message, optionalUndo)` and `copy(text)` from `assets/ui.js`. Buttons emit `data-action`; attach your handlers to your own container. For workflow-specific controllers and the Wasm loader, see `showroom/site.js`. Set `data-theme="dark"` on the HTML root for dark mode. Include the sample art from `showroom/assets/` only if you reference it.

**Composition boundary:** functions escape text and quoted attributes with Blood's `html` package. Slots (`body`, `inner`, `proof`, etc.) are markup for composing trusted components, not untrusted input. Escape free text with `loom.text`, use trusted local asset names and validate link targets separately. Keep IDs unique. Never insert arbitrary strings into a script or CSS context.

## Data and input components

[Chart studio](http://localhost:4418/#ink) is a Blood Web editor for plain Blood charts. Edit five daily readings, compare columns, area and steps, and try six print patterns in four colors. **Copy Blood** exports the same values as a standalone `loom.bar_chart` or `loom.area_chart` call. Invalid or missing readings disable the export rather than substituting zeros.

- [Charts](http://localhost:4418/#charts): use `ChartStyle` to select `.Dither`, `.Stripe`, `.Hatch`, `.Gradient`, `.Dots` or `.Lines`, a series `color`, a signed `delta` and a `note`. `.Solid` remains available for an untextured series. `area_chart` takes `.Linear` or `.Step`. `chart_periods` accepts trusted panels, and shows all periods when JavaScript is unavailable.
- [Business charts](http://localhost:4418/#insights): revenue vs. forecast, conversion funnel, contribution, targets, capacity, ranked bars, retention, margin, workload and receivables. Money inputs are cents; a negative actual in `ForecastPoint` denotes missing data, not zero.
- [Job fields](http://localhost:4418/#fields): prices, units, phone extensions, dates, addresses, budget cards, weekdays, service chips and photo capture. `FieldHelp` carries validation messages. The browser submits native input values; always validate on the server too.
- [Searchable dropdown](http://localhost:4418/#forms/searchable-dropdown): single-select menus with 10 or more options open with a search field. Smaller menus, multi-selects and visible list boxes keep native behavior. The asset build loads the enhancement on documents with a select. For custom pages or dynamically inserted fields, `initFields(document)` also enables it. The original select still owns its value, validation and form events.
- [Date & time](http://localhost:4418/#pickers): `date_input` and `time_input` are native controls. Use `date_picker` and `time_picker` for popovers, `calendar` and `time_slots` for inline selection, `date_range_picker` for an inclusive interval, or `date_time_picker` to combine a day with available starts.
- [Clay workshop](http://localhost:4418/#clay): ten transparent PNG/GIF pairs, downloadable recipes and [illustrated components](http://localhost:4418/#illustrations). [Generate more](../clay/README.md) with the standalone Blood utility. Use clay for expressive artwork and Kineticons for small controls.

Optional progressive enhancements, after loading `loom.css`:

```js
import { initFields } from './assets/fields.js'
import { initPickers } from './assets/pickers.js'
import { initPlots } from './assets/plot.js'
initFields(document) // sync paired date/time limits and color readout
const stopPickers = initPickers(document) // call stopPickers() before unmounting
initPlots(document) // period selection, linked donut legend and number motion
```

```blood
loom.date_time_picker(
    loom.DateField { id: "visit", value: "2027-01-08", marked: ["2027-01-11"] },
    loom.TimeField { id: "start", min: "08:00", max: "16:30", step: 30,
        blocked: ["12:00", "2027-01-08T10:00"] },
)
```

Each `id` also names its native form value. Use distinct IDs. Ranges submit `id-from` and `id-to`. Dates are `YYYY-MM-DD`, times are local `HH:MM` and `step` is in minutes. These are civil values, not UTC instants. Display format never changes the submitted value. `Today` uses the device date. Arrow keys move focus, Page Up/Down changes months (Shift for years), Enter selects and Escape dismisses a popover. Without `initPickers` the native fields remain available. Validate intervals, time zones and availability on the server before booking.

## Theme and motion

The chart direction draws on [Dither UI’s print screens](https://dither-ui.com/docs/print-screens/) and [dashboard](https://dither-ui.com/docs/dashboard/). Hudger uses original Blood, CSS and SVG implementations. The asset build generates the same square-cell screens for the kit and offline Canvas exports. Charts need no client-side drawing library or remote service.

For a coordinated light/dark change, import `themeSwitcher` from `./assets/palette.js` and bind its return value to the theme button once. The callback receives the applied mode for your button state and optional storage. Set the initial `data-theme` on `<html>` before paint. The kit and Flex use the same transition, but Flex never writes the kit's preference.

```js
import { themeSwitcher } from './assets/palette.js'
const button = document.querySelector('[data-toggle-theme]')
const reflect = mode => button.setAttribute('aria-pressed', String(mode === 'dark'))
reflect(document.documentElement.dataset.theme)
button.addEventListener('click', themeSwitcher(reflect))
```

## Command menu

Use the [command menu](http://localhost:4418/#overlays/command-menu) for grouped actions. Render the `loom.command_menu` example, add a trigger and an output, then bind it once. Typed commands pass data to the host; they never run code. Arrow keys move the active option, Enter selects it and Escape cancels.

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

## Collapsible navigation

Use **Collapse sidebar** beside the wordmark to get a 64px rail. Select a group for its pages, or use the arrow keys and Escape. The desktop choice survives reloads without changing the phone drawer.

For another app, see [the showroom shell](../showroom/main.blood). Place `loom.sidebar_navigation(id, label, primary, groups, brand, close)` inside a sized `aside.h-sidebar`. Use `loom.sidebar_link(href, label, glyph, current)` for the primary links and each `loom.SidebarGroup`'s `links`. Set `current` on the matching route in Blood, including detail pages. Its branch opens even if the group defaults to closed. Use only authorized destinations, not arbitrary markup or elements with IDs. This is separate from `loom.sidebar`, the static two-column layout helper.

For an integrated header, pass `loom.sidebar_brand("/", "Home", "/day.svg", "/night.svg")` with the horizontal Loop assets. `close` is an optional, trusted drawer control. Omit both arguments to keep your own header and a footer toggle. Links, selection and disclosures work without scripts. The optional controller adds hover and selection travel, a compact rail and flyouts.

```js
import { initSidebar } from './assets/sidebar.js'
const sidebar = initSidebar(document.querySelector('.h-sidebar'), { storageKey: 'myapp.sidebar' })
sidebar.select('#jobs') // call on each route with the matching href
// sidebar.destroy() when unmounting
```

The controller sets `data-sidebar-compact` on the document root (or a supplied `scope`). Read the same key before first paint as in [theme.js](../showroom/theme.js). Keep the rail in the layout or match the fixed rail's width and breakpoint on the content as in [site.css](../showroom/site.css). On server-rendered pages, skip `select`: the HTML owns the current link. A separate, short-lived session entry can carry an unfinished animation across a page load. It stores numeric positions, not routes, labels or record IDs.

## Floating phone navigation

Place `island_navigation` last in the scrolling column, outside any clipped panel. Hide the wide sidebar at the same breakpoint where you show the island. Supply three to five short, visible labels. Pass the current section from the server. The links and selection work without JavaScript.

```blood
loom.island_navigation("Main", [
    loom.IslandTab { href: "/", label: "Overview", glyph: "clipboard-list" },
    loom.IslandTab { href: "/jobs", label: "Jobs", glyph: "briefcase-business", current: true },
    loom.IslandTab { href: "/account", label: "Account", glyph: "user-round" },
])
```

For optional motion between server-rendered pages, pass the visible island's `nav` element along with the sidebar. Use the same storage key and destination order on every page.

```js
initSidebar(document.querySelector('.h-sidebar'), {
  storageKey: 'workspace.sidebar',
  island: document.querySelector('.h-island'),
})
```

Only the ink moves, and only when the selected link on the new page matches the tap or key press. The next page reads and clears a session entry with numeric positions and a timestamp. It ignores entries older than 1.5 seconds. With reduced motion, unavailable storage or a move between rows, selection switches in place.

The shelf reserves the capsule's height plus safe-area insets. Larger text can put five destinations in rows of three and two. On touch screens, focusing a text input returns the shelf to normal flow. Test the last row, keyboard and larger text on your narrowest screen. The kit asset pass includes `sidebar.css`, `island.css` and `sidebar.js`. If you assemble your own CSS, include both styles after the base, controls and layout styles. Run the usual Kineticons pass for each glyph, including `chevron-down` and `panel-close` for the sidebar. See [native navigation](../native/guide.md#navigation) for the matching app controls.

### Section links

Use [Section links](http://localhost:4418/#navigation) for destinations within a workspace. Unlike tabs that switch local panels, these are links to other pages. Use the default `.Track` for the current area and `.Rule` for its pages. Supply the authorized routes and set `current` on one link in each row. Omit a row when it would duplicate the sidebar.

```blood
loom.section_links("Schedule", [
    loom.SectionLink { href: "/visits", label: "Visits" },
    loom.SectionLink { href: "/checks", label: "Checklists", current: true },
], .Rule)
```

The kit includes `section.css`. If you bundle individual styles, add it after `base.css`. For optional motion between server-rendered pages, pass `sections: { schedule: document.querySelector('.schedule .h-section-links') }` with `storageKey` to `initSidebar`. Use a stable name per ordered set of links, never a record ID or user value. A missing row may be `null`. The mark uses the same brief numeric handoff as the island. Moving between rows, reduced motion and forced colors all skip the glide. No script is needed to navigate.

## Assets and licenses

- [Kineticons](https://github.com/fabwaseem/kineticons) `@kineticons/core` 0.4.1: 2,850 drawings including 767 brand marks. The full browser loads only on the Icons page. Three rendering styles where supported, hover/focus motion and reduced-motion CSS. MIT and upstream notices are copied to `dist/assets/`. Brand marks remain their owners' trademarks.
- Hudger headings and the wordmark use [Recoleta](https://www.latinotype.com/typefaces/recoleta). The outlined logo SVGs need no installed fonts. The commercial font files are not in Git. For a licensed showroom, place `Recoleta-Regular.woff2` and `Recoleta-Medium.woff2` in ignored `out/brand/` before building. Only the showroom asset pass copies these to `dist/assets/`. Without them, headings fall back to Georgia or the system serif. For a separate product supply your own licensed `@font-face` rules or override `--display`. Only host the files on licensed sites; do not redistribute `dist/` as a kit.
- Fontsource Latin variable fonts: Manrope and JetBrains Mono. Studio also uses Literata, Archivo and Schibsted Grotesk. The build copies their licenses next to the WOFF2 files.
- The Hudger Loop SVGs, custom foothills illustration and sample imagery are project assets.
