<!-- readme:header:start -->
[![Loom: Build field service software in Blood.](docs/readme/loom-light.webp)](docs/readme/loom-light.webp#gh-light-mode-only)
[![Loom: Build field service software in Blood.](docs/readme/loom-dark.webp)](docs/readme/loom-dark.webp#gh-dark-mode-only)
<!-- readme:header:end -->

# Loom

Hudger’s Blood component library for landscape and field service software. Build a static page with **Loom**, add interactive screens with **Blood Web**, or render agent-generated interfaces with **Canvas**.

[Design guide](DESIGN.md) · [Components](loom/README.md) · [Blood Web](loom_web/README.md) · [Canvas](canvas/README.md) · [Clay](clay/README.md)

## Run the showroom

Use Linux with glibc, [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang 16+, `wasm-ld`, Bash, Bun, Node.js and Caddy. From the repository root:

```sh
bun install --frozen-lockfile
blood pkg fetch
bun run verify
bun run preview
```

Open [the component library](http://localhost:4418/#components). Press `/` to filter or `⌘ K` / `Ctrl K` to jump to a workflow. Save examples, arrange them in [Saved components](http://localhost:4418/#components/saved), then copy the Blood calls or download a module.

The preview listens on `0.0.0.0:4418`. Use `HUDGER_BIND=127.0.0.1 bun run preview` for local-only access. The [private Clay workshop](clay/README.md#private-workshop) accepts generation requests from this machine by default. Use `bun run preview:static` to serve the built site without the generation API.

## Where to start

| Goal | Start here |
| --- | --- |
| Render HTML without a framework | [Core components and asset setup](loom/README.md) |
| Add state, forms and typed messages | [Blood Web integration](loom_web/README.md) and [working screens](apps/) |
| Build native apps for iOS, iPadOS, Android, macOS, Windows or Linux | [Native kit and build guide](native/guide.md) and [Fairway gallery](native/gallery/main.blood) |
| Browse the CRM workflows and landing pages | [Showroom guide](showroom/README.md) |
| Render a validated JSON scene | [Canvas](canvas/README.md), [renderer](loom_canvas/) and [examples](canvas/examples/) |
| Use existing artwork or generate a PNG and GIF | [Hudger Clay](clay/README.md) |
| Work with an agent | [Loom](https://github.com/Hudger/workspace/blob/main/skills/loom/SKILL.md), [generative UI](https://github.com/Hudger/workspace/blob/main/skills/hudger-generative-ui/SKILL.md) or [Clay](https://github.com/Hudger/workspace/blob/main/skills/hudger-clay/SKILL.md) |

The showroom uses sample data. It does not book jobs, process payments or send customer messages. See the [CRM landing page](http://localhost:4418/flex.html) for a working example.

## Development

| Command | What it does |
| --- | --- |
| `bun run check` | Check and lint Blood, then run native and browser-module unit tests. |
| `bun run build` | Build the showroom in `dist/` and native tools in `out/`. |
| `bun run build:native` | Build the interactive Blood UI gallery in `out/`. See the [host requirements](native/guide.md). |
| `bun run verify` | Run checks and builds, test Clay offline, validate assets and render the component examples and Canvas scenes. |
| `bun run test:clay` | Build and test only Clay, without contacting OpenAI. |

Rebuild and reload after edits. Restart the preview if you change the workshop server. Keep `out/` private: it contains local jobs, original artwork and any licensed fonts. Read the [asset and font notes](loom/README.md#assets-and-licenses) before publishing a build.

The [workspace](workspace.blood) pins Blood. [Wasm entry points](wasm/) connect the browser to the kit, Blood Web and Canvas. Keep the [browser runtime](runtime/README.md) and framework revision in sync when upgrading.
