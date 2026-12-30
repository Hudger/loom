# Hudger Clay

[Choose a ready-made image or write a recipe](http://localhost:4418/#clay) · [Blood examples](http://localhost:4418/#illustrations) · [Sample icon sheet](examples/field.json) · [Sample illustration](examples/garden.json)

Nine original pieces ship in [the kit](../hudger/assets/clay), each with a transparent PNG and a looping GIF. Use a single clay object to explain a quiet screen, a confirmation, or a service. Keep 16–24 px controls, technical symbols and dense lists in Kineticons.

```blood
hudger.clay(.Plant, "New planting", size: 112)
hudger.clay_player(.Truck, "Crew on the way", 128)
hudger.clay_empty(hudger.ClayCopy { art: .Calendar, title: "No visits today", message: "Choose another day to see planned work." })
```

The still is the default. `clay_player` includes a native play/stop control. For a custom control, render `hudger.clay(.Truck, "Crew on the way", size: 128, animated: playing)` and toggle the caller's `playing` flag on user request. Reduced motion selects the still. Pass `""` for a decorative image; keep important text in HTML. The core asset pass copies both formats. `Clay` is a fixed set of local assets. For a new permanent asset, review the pair and add it to the enum, `clay_name`, media folder and checks together.

## Make a new one

The website prepares recipes and previews existing assets. It doesn't hold credentials, run a public inference endpoint or spend quota. In the kit workspace, ask an OpenCode agent with `hudger-clay` to generate from your recipe. The agent uses the installed `generate_image` tool, not an OpenAI API key. OpenCode owns your active ChatGPT subscription, access token and refresh. Generation counts toward subscription limits. **Only the prompt and the supplied style sheet leave the workspace.** Never put private customer details in a subject.

Local preparation needs Bun. For finishing use Linux with Python 3.11+ and `python3 -m pip install -r clay/requirements.txt` in a virtual environment. Generating needs an active OpenCode session with the image plugin. The following is the complete handoff, not a shell command that logs into a provider.

1. Write a recipe or use one of the examples. Supply 1, 4 or 9 single-line `subjects` (360 characters each). Use `kind: "icon"` or `"art"` (one illustration). Optional `size` is the PNG canvas in pixels, 64–2048 (512 by default). `motion` is `float` (default), `pop`, `sway` or `none`. `background` is `transparent` or `#RRGGBB`. Grid order is left to right, top to bottom.
2. Have the agent call `search('generate_image')` in Code Mode. Check the tool is available, the subject has been approved and `out/clay/field-demo` is fresh. The example below makes **one** subscription request. Use a new lowercase slug for a different run.

```js
const prep = await tools.shell({ command: 'bun --silent run clay prepare field-demo clay/examples/field.json' })
if (prep.exitCode !== 0) throw Error(prep.output)
const request = JSON.parse(prep.output)
if (request.referenceImages.join() !== 'clay/style.webp' || request.outputPath !== 'out/clay/field-demo/source.png') throw Error('Unexpected paths')
const receipt = await tools.generate_image(request)
if (!receipt.path.endsWith('/' + request.outputPath) && receipt.path !== request.outputPath) throw Error('Check the saved source path before finishing')
return { receipt, finish: await tools.shell({ command: 'bun --silent run clay finish field-demo' }) }
```

3. Check the local command's exit code and JSON summary, not just the generator receipt. Inspect every cutout over white and near-black and check GIFs in motion. Results are in `out/clay/field-demo/assets/01.png`, `01.gif`, etc. `motion: "none"` skips GIFs. Each run saves its normalized recipe and original PNG, outside version control. No overwrite, automatic retry or silent billing fallback.

If a tool is unavailable, stop at the recipe. If the image already exists, continue with `bun run clay finish field-demo` instead of generating again. The provider may return a smaller image than requested. Resizing normalizes scale; it cannot add detail. For important illustrations generate singly.

## How it works

The [shared recipe](recipe.js) fixes the material, angle, upper-left light, color family and padding. The style reference is a reduced copy of the original four-icon seed sheet. The second sheet and house were generated from the example recipes using that reference. The plugin returns opaque RGB images. Saturated pink is reserved for the matte, **not** for the subject. The local finisher measures the border, estimates the soft edge, removes spill and centers the cutout at about 82% occupancy. It also accepts native RGBA input, preserving its alpha instead of chroma-keying it.

For an owned, existing image, run the local step alone:

```sh
python3 -B clay/finish.py INPUT.png NEW_DIR --grid 1 --size 512 --motion sway --background transparent
```

Use RGB on flat `#FF0088` or true RGBA, one complete object per square, clean edges with room to move. A busy background, incorrect grid or a clipped silhouette requires a better source, not a looser selection. The tool rejects many of these cases but does not recognize subjects. A solid background is composited *after* extraction. Only PNG has full alpha. GIF uses binary transparency and indexed color, 24 frames at 80 ms, up to 320 px. Motion transforms the still locally, not generated video.

Run `bun test ./clay/recipe.test.mjs` and `bun run test:clay` offline. Tests use synthetic images; they never spend provider quota.
