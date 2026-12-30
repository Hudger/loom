<picture>
  <source media="(prefers-color-scheme: dark)" srcset="hudger/assets/hudger-horizontal-reverse.svg">
  <img src="hudger/assets/hudger-horizontal-primary.svg" width="176" alt="Hudger">
</picture>

# Hudger UI Kit

Blood components for landscape and field service software. Build a static page with **Hudger**, add interactive screens with **Blood Web**, or render agent-generated interfaces with **Canvas**.

[Design guide](DESIGN.md) · [Components](hudger/README.md) · [Blood Web](hudger_web/README.md) · [Canvas](canvas/README.md) · [Clay](clay/README.md)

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
| Render HTML without a framework | [Core components and asset setup](hudger/README.md) |
| Add state, forms and typed messages | [Blood Web integration](hudger_web/README.md) and [working screens](apps/) |
| Browse the CRM workflows and landing pages | [Showroom guide](showroom/README.md) |
| Render a validated JSON scene | [Canvas](canvas/README.md), [renderer](hudger_ui/) and [examples](canvas/examples/) |
| Use existing artwork or generate a PNG and GIF | [Hudger Clay](clay/README.md) |
| Work with an agent | [UI design](.agents/skills/hudger-ui/SKILL.md), [generative UI](.agents/skills/hudger-generative-ui/SKILL.md) or [Clay](.agents/skills/hudger-clay/SKILL.md) |

The showroom uses sample data. It does not book jobs, process payments or send customer messages. See the [CRM landing page](http://localhost:4418/flex.html) for a working example.

## Development

| Command | What it does |
| --- | --- |
| `bun run check` | Check and lint Blood, then run native and browser-module unit tests. |
| `bun run build` | Build the showroom in `dist/` and native tools in `out/`. |
| `bun run verify` | Run checks and builds, test Clay offline, validate assets and render the component examples and Canvas scenes. |
| `bun run test:clay` | Build and test only Clay, without contacting OpenAI. |

Rebuild and reload after edits. Restart the preview if you change the workshop server. Keep `out/` private: it contains local jobs, original artwork and any licensed fonts. Read the [asset and font notes](hudger/README.md#assets-and-licenses) before publishing a build.

The [workspace](workspace.blood) pins Blood. [Wasm entry points](wasm/) connect the browser to the kit, Blood Web and Canvas. Keep the [browser runtime](runtime/README.md) and framework revision in sync when upgrading.
