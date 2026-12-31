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
  `segmented` emits the selected index. `picker` takes distinct stable IDs,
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
  date picker and bindings. On macOS, `sh native/check-apple.sh` type-checks
  the bindings against both device and simulator SDKs.
- **Android arm64, API 28+**: add `native/android` to the Gradle Java source
  set. Construct `com.hudger.loom.Loom(activity, profileJsonObject)` per
  activity. Pass configuration changes to `configure` and `systemBars`.
  `screen` owns the insets, scroll area and adaptive destinations. Use `button`,
  `formDialog`, `field`, `date`, `search`, `selector`, `choice`, `selection`, `counter`,
  `segments`, `record`, `progress`, `empty`, `notice` and `badge`. Update
  controlled values from the model. Run `sh native/check-android.sh` with a
  JDK and `ANDROID_SDK_ROOT` pointing at SDK 36.

See the [app hosts](https://github.com/Hudger/hudger-app/tree/feat/hudger-workspace/mobile)
for ABI calls, builds and account flows. The headless suite renders Blood
controls under six profiles, not six OS runtimes. SDK compilation, linking,
launch, signing and accessibility testing on devices are separate checks.
HTML templates, DOM enhancements and browser exports stay in their web packages;
these native controls don't interpret arbitrary HTML or run browser scripts.
