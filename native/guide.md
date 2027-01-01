# Native Loom

Use Blood 0.0.26. The native views don't embed HTML. The desktop gallery uses
the same `loom.CarePlan`, `PlanOption`, `CountDisplay` and integer price
calculation as the plain HTML and Blood Web versions of Fairway.

| Layer | Use it for |
| --- | --- |
| [loom_native](core/) | No FFI or web dependencies. Both palettes, control metrics, navigation breakpoints, the 4×4 print plate and exact progress readings. |
| [loom_ui](ui/) | Typed `ui.View<M>` controls for Blood UI. Uses `loom` models and the platform's own Blood window, text, input and accessibility backend. |
| [Apple](apple/) | SwiftUI controls for iPhone and iPad, including compact tabs and a three-column navigation split. |
| [Android](android/com/hudger/loom/Loom.java) | Android Views, including in-place resizing between bottom navigation and a rail. |
| [Gallery](gallery/main.blood) | A working native plan editor, review, reset and theme switch. No accounts or network. |

## Build a desktop window

Run the following from the repo root, not from `native/`. Use the matching
[Blood UI toolchain](https://github.com/anomalyco/blood/blob/v0.0.26/pkg/ui/README.md).
A headless Linux build can run tests but cannot show a window without wgpu.

```sh
blood pkg fetch
blood check loom_native loom_ui gallery
blood lint loom_native loom_ui gallery
blood test loom_native loom_ui --engine native
blood run gallery.main
```

For a binary, create `out/` and run the command for the current host:

| Host | Requirements | Command |
| --- | --- | --- |
| Linux x64 | Clang 19+, wgpu-native 29, Vulkan, XCB/Wayland, xkbcommon, FreeType, Fontconfig, HarfBuzz | `blood build gallery.main --target linux-x64 -o out/loom-native` |
| macOS 15+, Apple silicon | Xcode 16.3+ and Command Line Tools | `blood build gallery.main --target macos-arm64 -o out/loom-native` |
| Windows x64 (experimental upstream) | Developer PowerShell, VS C++ tools, Windows SDK, Clang and lld-link | `blood build gallery.main --target windows-x64 -o out/loom-native.exe` |

Compare the gallery with Fairway in the [web showroom](../loom_web/README.md).
Choose 6,000 sq ft, every other week, and Weed beds. With Edge paths still
selected, Review should show two visits at $76, or $152. Switch themes, shrink
the window and edit again. Reset returns to $224.

## Use Blood UI

Include `loom`, `native/core` and `native/ui` in your workspace or pin the
packages from this repository at the same Git revision. Declare the packages
you use directly, plus `ui` with `source: .Blood`, `allow_ffi: true` and
`allow_callbacks: ["blood_ui_live_relayout_cb"]`. The host in the
[gallery manifest](gallery/package.blood) adds `ui.app`. Don't give the
pure package window or network access.

```blood
let t = loom_ui.desktop(s.dark)
loom_ui.counter(mut v, t, loom.care_counter(s.plan.area), .Less, .More)
loom_ui.button(mut v, t, "review", "Review plan", loom_ui.Button { width: .Fill }, .Review)
```

- **Actions and forms:** `button` uses `loom.Variant`; a disabled button has no action.
  `field` is controlled; `text_input` adds a visible label and `loom.FieldHelp`.
  Keep values and validation in your reducer. Use `field_style` to integrate a
  host-managed editor, not a plain field for passwords.
- **Selection:** `choice` and `counter` use the same inputs as `loom_web`.
  `segmented` emits the selected index. For a narrow page switcher use
  `adaptive_segments(mut v, t, key, width, labels, selected, send)` with
  the column width **after** padding. Options keep their `option-N` keys
  and keyboard focus even when the row count changes.
  For a compact section bar such as Work, use
  `section_links(mut v, t, "work", .Track, width, ["Requests", "Jobs", "Schedule", "Invoices"], index, send)`.
  Use `.Rule` one level down for the active section's pages. Both take
  the full column width after host padding. Short labels give space to long
  ones before a row wraps. Controls keep their `items.option-N` keys on
  resize. Supply the selected index from the current page, or an index
  outside the list for no selection. The label stays still while the mark
  moves. See [the keyboard and motion examples](ui/section_tests.blood).
  `picker` takes distinct stable IDs,
  searches labels and details from ten eligible options, and emits the ID even
  after filtering. Supply an explicit clear row where appropriate.
  `start_times` uses `loom.Shift` including travel. A choice is not a reservation.
- **Layout and feedback:** `adaptive_row` stacks without changing child keys.
  `panel_style`, `divider`, `record`, `empty_state`, `badge` and `notice` use
  semantic colors. Supply a dismiss message to make a notice dismissible.
  `progress_bar` takes `loom_native.progress(done, total, "visits")`;
  `bar_chart` uses `loom.Bar` with exact readings and a shared scale.
- A touch `Theme` needs the explicit `.Android`, `.Ios` or `.Ipados` platform.
  Desktop detection cannot identify an iPad window. `navigation` takes the
  available width after safe areas. Keep one stable key per sibling and never
  retain a frame's `ui.StyleId`.

## Navigation

Use stable destination keys. The app owns routes, selected item, disclosure
state and any draft guards. A fold or a change in window width must not
change the active page. For mobile, pass the navigation metrics in the same
Blood profile as the palette. Use short labels and three to five destinations.

- **Blood UI:** put `loom_ui.sidebar_nav` inside the scroll area of a
  `loom_ui.sidebar_panel`. Pass `SidebarPrimary` to `sidebar_primary` for
  direct links. Pass `SidebarGroup`, a slice of `SidebarItem`, the folded
  flag, a toggle message and a key-to-message function to `sidebar_group`.
  Set `selected` on the route, supply glyphs from your icon font, and open
  the active group on a route change. Use `sidebar_fold_toggle` for the
  64-point rail. For a header button pass a panel-open or panel-close
  glyph and a final `.Header` argument. In folded mode, handle a group toggle
  by unfolding and opening that group.
  For short desktop windows, `SidebarGroup { dense: true, ... }` uses
  36-point rows in the expanded sidebar. The folded rail keeps its
  40-point targets. To keep Account and Sign out visible below the scroll
  area, call `sidebar_footer(mut v, t, "foot", account, email, signout,
  openMsg, signOutMsg)` directly inside the panel. Pass a `SidebarPrimary`
  with the panel's `folded` value and a `SidebarAction` with a glyph.
  The footer trims only the displayed email, not its accessible value.
  Without a glyph the action gets its own labeled row. See
  [the render tests](ui/sidebar_tests.blood).
- **Narrow Blood UI windows:** replace the sidebar with
  `loom_ui.island_navigation(mut v, t, "island", items, |key| route(key))`.
  Pass a slice of `loom_ui.IslandItem { key, label, glyph, selected }` and
  return the host's navigation message for that key. Place the island **after**
  the fill-height scroll view in a full-window, unpadded column. It measures
  against the window width and supplies its own gutters and bottom offset.
  Put content padding inside the scroll view instead. Use a `SidebarGlyph`
  with the text and face from the host's font. The island supplies the 20 pt
  size. The ink follows selection, or snaps when motion is reduced.
  [Examples with three and five items](ui/island_tests.blood).
- **Android:** include `native/android` in your Java source set and
  `native/android-res` in your resources. This ships the generated
  Kineticons vectors and their license. Use
  `ui.islandScreen(page, labels, icons, selected, onSelect)` in place of
  `ui.screen`; `icons` is an `int[]` of drawable IDs in label order, such
  as `R.drawable.loom_nav_calendar`. Commit a selection only when allowed
  by the app. Keep `screen` for existing text-only callers.
  To replace More with direct links at `splitWidth`, supply
  `ui.islandScreen(page, compact, wide)`. Each argument after the page is
  a `new Loom.IslandRoutes(labels, icons, selected, onSelect)`. Let Blood
  supply both sets for the same page. Each has its own indices, so More can
  be active on the island while Account is active in the scrollable rail.
  Resizing alone does not send a selection. If the page includes a
  switcher for links that also appear in the rail, pass that existing view
  as the fourth argument. The wide layout hides it to avoid duplicate links.
  An empty wide route set keeps the compact controls visible at any width.
  Keep the compact list to three to five short names. The island measures
  the labels at the system text size. If a single row would clip a name,
  the island grows upward in balanced rows, preserving order and touch targets.
  The plate slides within a row and snaps between rows to avoid crossing text.
  For secondary pages use `ui.adaptiveSegments(labels, selected, onSelect)`.
  For a row of related buttons, add them to `ui.actionGrid()` in reading
  order. Both use the actual button widths to wrap onto additional rows
  when text grows or space runs out. This leaves the controls and focus
  order intact. Use a match-parent width and a wrap-content height.
- **Apple:** keep the `TabView` and its individual stacks. Apply
  `.loomHidesTabBar(theme.profile.island != nil)` on the pages and pushed
  destinations, then `.loomIsland(selection: $tab, items: items, metrics:
  theme.profile.island)` on the container. Build `items` with
  `LoomIslandItem(key, title: title, symbol: symbol)` using SF Symbols.
  Badge counts and accessibility identifiers are optional. If a selected
  More tab should reopen its chooser, pass `allowsReselection: true` on
  that item. Handle reassignment in the selection binding's setter, not
  `onChange`, which ignores an unchanged value. Older profiles
  keep the system tab bar. For the split-view sidebar, declare one
  `@Namespace private var plate` on the list owner and use
  `LoomSidebarRow(title: title, symbol: symbol, selected: selected, plate:
  plate, action: select)` in its sections.

## Bind system controls

The mobile host links only `loom_native` into its existing Blood library. Pass
`std.json.encode(loom_native.profile(platform))` to the binding **once**, not
once per widget. This is a local value, not a server-supplied theme. Keep both
palettes and resolve the mode on the device. Profiles use unsigned RGB numbers,
logical units, and a 16-element Bayer rank array. `progress` returns a value,
total, bounded fraction and plain-text label. Never send credentials to the kit.

- **iOS / iPadOS 17.4+**: include `native/apple` in the SwiftUI target. Decode
  with `LoomProfile.decode`, create `LoomTheme(profile)` and inject it with
  `.environmentObject` above the navigation and sheets. Use `LoomNavigation`,
  `LoomButtonStyle`, `fieldBox`, `ChoiceField`, `LoomSegments`, `LoomCounter`,
  `LoomToggle`, `LoomMetric`, `LoomTaskRow`, `LoomRecordRow`, `LoomCompletion`
  and the ledger, badge, empty and notice views. Keep the native secure input,
  date picker and bindings. On macOS, `sh native/check-apple.sh` runs the
  selection test and type-checks the bindings against both device and
  simulator SDKs. The pure selection test needs only Swift, not SwiftUI.
- **Android arm64, API 28+**: add `native/android` to the Gradle Java source
  set. Construct `com.hudger.loom.Loom(activity, profileJsonObject)` per
  activity. Pass configuration changes to `configure` and `systemBars`.
  `screen` owns the insets, scroll area and adaptive destinations. Use `button`,
  `formDialog`, `field`, `date`, `search`, `selector`, `choice`, `selection`, `counter`,
  `segments`, `record`, `progress`, `empty`, `notice` and `badge`. Update
  controlled values from the model. Run `sh native/check-android.sh` with a
  JDK and `ANDROID_SDK_ROOT` pointing at SDK 36. This compiles the Views
  and [resize checks](android-tests/NavigationChecks.java). To run the checks,
  add `native/android-tests` to a **test-only** host source set and call
  `NavigationChecks.verify(activity, profileJsonObject)` on the UI thread.

Your app supplies the host, account flows and platform builds. The headless suite renders Blood
controls under six profiles, not six OS runtimes. SDK compilation, linking,
launch, signing and accessibility testing on devices are separate checks.
HTML templates, DOM enhancements and browser exports stay in their web packages;
these native controls don't interpret arbitrary HTML or run browser scripts.
