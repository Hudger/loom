<!-- readme:header:start -->
[![Loom: Build field service software in Blood.](docs/readme/loom.webp)](docs/readme/loom.webp)
<!-- readme:header:end -->

# Loom

Build a quote, a crew schedule or a dispatch board in [Blood](https://github.com/anomalyco/blood). Loom gives you HTML components, interactive Blood Web views and native controls that can share the same calculations.

[Run the showroom](#run-the-showroom) · [Component guide](loom/README.md) · [Blood Web](loom_web/README.md) · [Native](native/guide.md) · [Design guide](DESIGN.md) · [MIT license](LICENSE)

[![Fairway lawn care quote with a mower in a garden, lawn size controls, visit schedule, extras and a four-week total of $224.](showroom/assets/preview-fairway.webp)](apps/fairway.blood)

**Fairway** is one quote built two ways. Compare the [plain HTML version](loom/plan.blood) with the [Blood Web app](apps/fairway.blood). Both use the same [pricing function](loom/care.blood), down to the cent.

## Run the showroom

Use Linux with glibc, [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang 16+, `wasm-ld`, Bash, Bun, Node.js and Caddy. The static preview runs locally without an account or a generation service.

```sh
git clone https://github.com/Hudger/loom.git
cd loom
bun install --frozen-lockfile
blood pkg fetch
bun run build
caddy file-server --listen 127.0.0.1:4418 --root dist
```

1. **Change a quote.** In [Fairway](http://127.0.0.1:4418/fairway.html), increase the lawn to 6,000 sq ft, choose **Every other week** and add **Weed beds**. You'll see two visits at $76 each. Reset to $224 or try the [plain version](http://127.0.0.1:4418/fairway-plain.html).
2. **Find a component.** Open the [catalog](http://127.0.0.1:4418/#components) and press `/` to filter by name or Blood function. Open an example and choose **Blood** to see the call.
3. **Assemble a screen.** In [Saved components](http://127.0.0.1:4418/#components/saved), start with **New job form**. Rearrange the fields in **Order & code**, then copy the function or download a `.blood` module.

The [showroom](showroom/README.md) uses fictional records. You can [move a visit](http://127.0.0.1:4418/#scheduling/visit-planner) or [review overdue invoices](http://127.0.0.1:4418/#billing/invoice-worklist) without booking work, charging a card or sending a message.

## Choose a starting point

| If you're building… | Start with… |
| --- | --- |
| A static page, form or report | [Core components](loom/README.md) and the [asset pass](loom/README.md#reuse-the-library) for CSS, fonts and inline icons |
| A screen with typed events and state | [Blood Web](loom_web/README.md), the [visit planner](apps/planner.blood) or the [operations dashboard](apps/reports.blood) |
| A desktop or mobile app | [Native kit](native/guide.md) and the [Fairway desktop gallery](native/gallery/main.blood) |
| A view proposed by an agent | [Canvas](canvas/README.md), which validates [JSON scenes](canvas/examples/) before rendering them in Blood or WebAssembly |
| An illustrated empty state or confirmation | [Clay](clay/README.md), with ten [stills and optional loops](loom/assets/clay/) |

## More from the studio

| [Afterlight](showroom/afterlight.blood) | [Understory](showroom/understory.blood) |
| --- | --- |
| [![A courtyard at dusk with illuminated trees and a garden path.](showroom/assets/preview-afterlight.webp)](showroom/afterlight.blood) | [![A nursery catalog with an illustrated orange butterfly weed and monthly bloom calendar.](showroom/assets/preview-understory.webp)](showroom/understory.blood) |
| [Dim the lights](http://127.0.0.1:4418/afterlight.html) and adjust the installation plan. | [Pick a bloom month](http://127.0.0.1:4418/understory.html) and save a plant to your list. |

## Development

| Command | What it checks or builds |
| --- | --- |
| `bun run check` | Blood type checks, lint, unit tests and browser module tests |
| `bun run build` | Showroom in `dist/` and command-line tools in `out/` |
| `bun run build:native` | Desktop gallery in `out/` with the [native host dependencies](native/guide.md#build-a-desktop-window) |
| `bun run test:clay` | Clay CLI and workshop tests, offline |
| `bun run verify` | All of the above, plus the asset graph, component examples and Canvas scenes |

Rebuild and reload after edits. For a new component, include a working example and a copyable Blood call. Keep the [browser runtime](runtime/README.md) and the framework revision pinned together.

To generate artwork, read the [private workshop guide](clay/README.md#private-workshop) and run `HUDGER_BIND=127.0.0.1 bun run preview` instead of the static server. Generation uses your ChatGPT subscription. Keep `out/` private.

## License and assets

Loom is [MIT licensed](LICENSE). The [Blood Web runtime](runtime/blood-web-LICENSE.txt), icons and fonts retain their own notices. Recoleta is a separately licensed commercial font, not included in Git. The showroom uses a system serif when it's absent. Read the [asset and font notes](loom/README.md#assets-and-licenses) before distributing a build.
