---
name: hudger-clay
description: Creates and finishes Hudger claymorphic icons, transparent PNG artwork and animated GIFs from a description, existing PNG or workshop recipe. Use for the clay collection or a new illustrated state. Skip line-icon selection, dashboard chart styling, photo retouching and non-Hudger image requests.
---

# Hudger Clay

Prefer an existing pair from `hudger/assets/clay` for a common object. Use `hudger.clay(.Plant, "Potted plant")`, `hudger.clay_player(.Truck, "Crew truck")` or the copy patterns in [the Blood examples](../../../showroom/illustrations.blood). Keep dense row actions and navigation in Kineticons. Use one expressive clay object for a state or feature, not a decorative object on every surface.

1. **Choose the path.** Use `out/hudger-clay cut SOURCE.png NEW_DIR [RECIPE.json]` for an existing PNG. For recipe-only requests, return validated JSON without spending quota. For new art, use the kit’s `hudger_clay` tool from the trusted kit root. OpenCode handles the active ChatGPT sign-in. Never collect a token or substitute API billing.
2. **Prepare.** Build with `bun run build:clay` after checkout or code changes. Use workshop JSON or write a recipe under `out/`. `{"subjects":["A short violet hose coiled around a cream reel"],"motion":"sway","background":"transparent"}` makes one icon. Use four or nine subjects in reading order for a sheet, or one with `"kind":"art"` for a miniature scene. Describe one connected silhouette per cell without text or numbers. Reserve hot pink for the matte. Use original or authorized subjects, never private customer details. `out/hudger-clay preview out/recipe.json` validates and shows the exact prompt offline.
3. **Generate only when requested.** Follow [Make a new one](../../../clay/README.md#make-a-new-one). Discover `hudger_clay` with Code Mode search. Supply a fresh lowercase run name and inline recipe once. Inspect the returned paths, dimensions and assets. On interruption check `out/clay/NAME/` first. If the source was saved but assets are missing, run `out/hudger-clay finish NAME` locally. Never automatically retry a provider request.
4. **Inspect the result.** Look at each PNG on white and near-black. Check thin openings, no pink fringe or clipped parts, consistent apparent scale, and transparent corners. For GIFs, compare resting and mid-motion frames and inspect the loop for trails. GIF has one-bit alpha; deliver the full-alpha still too. Keep stills for reduced motion and give loops a stop control.
5. **Return files.** Link the finished `out/clay/NAME/assets/` pairs and report any rejected cells. Promote reviewed art to the reusable set only when requested. Run `bun run test:clay` after changing the finisher and `bun run verify` after kit integration.
