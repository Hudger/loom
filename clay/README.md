# Hudger Clay

[Generate artwork or browse the library](http://localhost:4418/#clay) · [Blood examples](http://localhost:4418/#illustrations) · [Sample icon sheet](examples/field.json) · [Sample illustration](examples/garden.json)

Ten original pieces ship in [the kit](../hudger/assets/clay), each with a transparent PNG and a looping GIF. Use a single clay object to explain a quiet screen, a confirmation, or a service. Keep 16–24 px controls, technical symbols and dense lists in Kineticons.

```blood
hudger.clay(.Plant, "New planting", size: 112)
hudger.clay_player(.Truck, "Crew on the way", 128)
hudger.clay_empty(hudger.ClayCopy { art: .Calendar, title: "No visits today", message: "Choose another day to see planned work." })
```

The still is the default. `clay_player` includes a native play/stop control. For a custom control, render `hudger.clay(.Truck, "Crew on the way", size: 128, animated: playing)` and toggle the caller's `playing` flag on user request. Reduced motion selects the still. Pass `""` for a decorative image; keep important text in HTML. The core asset pass copies both formats. `Clay` is a fixed set of local assets. For a new permanent asset, review the pair and add it to the enum, `clay_name`, media folder and checks together.

## Make a new one

Open the [workshop](http://localhost:4418/#clay), choose a preset or describe an object, then select **Generate art**. One submission requests a single image, even for a sheet. Download individual PNGs, optional GIFs, or the original PNG. The browser can refresh and check the last job in the same tab without sending the prompt again. Closing the tab does not cancel generation.

The website and CLI share **Blood 0.0.26** recipes, prompts, reference processing, cutouts, GIF rendering and exclusive file publication. A Wasm build validates the draft locally. The Blood worker calls OpenAI's pinned Codex client over stdio for the image tool and the host's ChatGPT sign-in. No OpenCode, copied credentials, API key, or Python needed. The official client handles renewal and network requests. Only generate on a trusted single-user host. The prompt and style reference go to OpenAI. Keep personal and customer details out of recipes.

For the native utility use Linux with glibc (`renameat2` for exclusive publication). Build at the kit root:

```sh
bun install --frozen-lockfile
bun run build:clay
out/hudger-clay preview clay/examples/field.json
```

`preview` prints a validated recipe and its exact prompt. It does not reserve a run or use quota. For your own JSON, choose:

- `subjects`: one, four or nine descriptions in reading order. One connected object per cell. Each description must be 1–360 characters on a single line. Keep pink out of the subjects. No private customer information.
- `kind`: `icon` (default), or `art` for one miniature scene.
- `size`: still canvas, 64–2048 px per side, default 512.
- `motion`: `float` (default), `sway`, `pop` or `none` (PNG only).
- `background`: `transparent` (default) or `#RRGGBB`.

Use the existing ChatGPT login in the OpenAI client (`node_modules/.bin/codex login status`). If it isn't connected yet, use `node_modules/.bin/codex login` and choose ChatGPT, not an API key. For a standalone generation, choose a fresh lowercase name and run this **once**:

```sh
out/hudger-clay make spring-garden clay/examples/garden.json
```

Open `out/clay/spring-garden/assets/01.png` and `01.gif`. The receipt distinguishes requested model, quality and size from the actual source dimensions; unlike the optional plugin, the client does not force those image tool parameters. Blood controls the final PNG size. No automatic resubmission on failure. Review [recovery](#local-finishing-and-recovery) before trying again.

### Private workshop

Run `bun run build` and `bun run preview` at the kit root. Web generation needs Linux, Node, Caddy and `systemd-run --user` under the same user as the ChatGPT login. The [Blood server](../clay_server/) listens on `127.0.0.1:4421` behind Caddy. One temporary user service per API port supervises the active job with a 700-second limit. A second submission while busy cannot start another worker. Static deployment still supports browsing, drafting and downloading recipes.

The API trusts this single-user machine. Keep the API port on loopback. For a private Tailnet preview, set `HUDGER_CLAY_HOST` to this machine's Tailnet IPv4 address and `HUDGER_CLAY_PEERS` to a space-separated list of **your own trusted Tailnet IPv4 addresses** before starting the preview. Those devices can spend subscription quota. Use the matching `http://HOST:4418/#clay` URL. Do not use behind a relay that masks the device's IP. Do not expose generation as a public or multi-user service.

The browser sends a random run ID and recipe to `/api/clay/start`, then checks `/api/clay/status`. Each run stays tied to the originating IP. A duplicate ID returns its existing status. Recipes and ownership records remain in `out/clay-jobs/ID/`, artwork in `out/clay/web-ID/`, outside `dist/`. Only the source and numbered PNG/GIF files are downloadable. To recover a saved source on the host, use `out/hudger-clay finish web-ID`, then recheck the run. Keep these private files until you decide to remove them.

### Optional editor integration

In **OpenCode V2**, open this trusted checkout at its root. The [project plugin](../.opencode/plugins/hudger-clay/server.js) registers two tools under the existing `generate_image` permission. You don't need another image plugin, a separate sign-in, an API key, Python or an external image processor. The [server adapter](opencode.js) uses OpenCode's active OpenAI OAuth connection for one fixed-destination request. The access token never goes into the Blood worker, the recipe, the browser or the generated files. OpenCode owns refresh. Only the prepared prompt and explicitly selected references are sent as user content.

Ask for `hudger-clay` or discover `hudger_clay` in Code Mode. After confirming the subject and a fresh lowercase run name, this example spends subscription quota **once**:

```js
return await tools.hudger_clay({
  name: 'first-watering',
  recipe: { subjects: ['A violet watering can with a curved handle and yellow spout'], motion: 'sway' },
})
```

`out/clay/first-watering/` contains the normalized `recipe.json`, original `source.png` and the `assets/01.png`, `01.gif` pair. Additional cells are `02` through `09`. The receipt reports **source** dimensions, source transparency and actual output paths. The model may return a different size than requested. No automatic retry, fallback billing, publishing or promotion to the kit.

For a plain image or edit without a Clay recipe, discover `hudger_image`. Pass a `prompt`, optional new `outputPath` ending in `.png` (otherwise a unique name under `out/generated-images/`), up to five `referenceImages` and `action` (`generate`, `auto`, or `edit` with references). `size` defaults to `1024x1024`; use `auto` or multiples of 16 with 655,360–8,294,400 pixels, at most 3840 px per edge and 3:1 aspect ratio. Both tools accept optional `model` (`gpt-image-2.5-sunburst` or `gpt-image-2.5-flare`) and `quality` (`auto`, `low`, `medium`, `high`, `xhigh`, `max`). The default is Sunburst, high for Clay and auto for plain images. References must be single PNG, JPEG or WebP images, at most 16 megapixels, 20 MiB each and 40 MiB combined before and after metadata-free re-encoding. Use upright images.

## Local finishing and recovery

Already have a PNG? Use only the local step. Paths must be relative to the project, without links, hidden segments or traversal. Use a fresh destination.

```sh
out/hudger-clay cut my-image.png out/my-pair
out/hudger-clay cut my-sheet.png out/my-sheet clay/examples/field.json
```

Without a recipe, `cut` makes a 512 px still and a float loop for a single object. With a recipe, `subjects` determines the grid, not the image content. For the initial asset set, regenerate only in a new folder and review the result before replacing any artwork.

On cancellation, denial, timeout or error, inspect the run first. **Never blindly resubmit.** If `source.png` exists and `assets` doesn't, `out/hudger-clay finish first-watering` recovers the local step without another provider call. If a sheet failed, look at the reported cells; don’t cut off a clipped handle or silently substitute different content. `prepare NAME RECIPE.json` is the offline interchange command for an externally supplied source: it reserves the run and prints request data, but never contacts a provider. Put the PNG at the printed path and run `finish NAME`.

The generator uses [one material and prompt](../clay_recipe/recipe.blood) with the original [seed reference](style.webp), reserves flat `#FF0088` for the backdrop and removes it locally. Real transparency bypasses chroma keying. The [raster package](../clay_raster/) cleans edge spill, centers the silhouette around 82% occupancy and optionally composites a solid color. GIFs are transformed stills, 24 frames × 80 ms, up to 320 px, indexed color with one-bit transparency. Retain the full-alpha still and honor reduced motion. Inspect both formats on white and black, especially holes and thin edges. Busy, clipped or wrongly divided sheets require a better source.

`bun run test:clay` exercises the native packages, actual worker pipes and Wasm preview offline. `bun run verify` also builds and verifies the showroom. None of the automated tests consume subscription quota.
