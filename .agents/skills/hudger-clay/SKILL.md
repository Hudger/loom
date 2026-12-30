---
name: hudger-clay
description: Creates and finishes Hudger claymorphic icons, transparent PNG artwork and animated GIFs from a description, existing PNG or workshop recipe. Use for the clay collection or a new illustrated state. Skip line-icon selection, dashboard chart styling, photo retouching and non-Hudger image requests.
---

# Hudger Clay

Prefer an existing pair from `hudger/assets/clay` for a common object. Use `hudger.clay(.Plant, "Potted plant")`, `hudger.clay_player(.Truck, "Crew truck")` or the copy patterns in [the Blood examples](../../../showroom/illustrations.blood). Keep dense row actions and navigation in Kineticons. Use one expressive clay object for a state or feature, not a decorative object on every surface.

1. **Pick the right path.** For a supplied PNG, run the local `finish.py` command in [the Clay guide](../../../clay/README.md); skip generation. For a request for a recipe alone, prepare and return the JSON without using quota. For new art, use the active OpenCode `generate_image` integration. OpenCode handles subscription auth. Don't read, copy or ask for a token, or substitute another billing path.
2. **Prepare at the kit root.** Use workshop JSON or write a recipe under `out/`. `{"subjects":["A short violet hose coiled around a cream reel"],"motion":"sway","background":"transparent"}` makes one icon. Use four or nine subjects in reading order for a sheet, or one with `"kind":"art"` for a miniature scene. Use original or authorized subjects and no customer details. Reserve hot pink for the matte; the shared builder supplies lighting, palette, scale and reference.
3. **Run the handoff.** Follow the exact Code Mode example in [Make a new one](../../../clay/README.md#make-a-new-one). Replace the sample slug consistently with a fresh lowercase run name. Call the discovered image tool once with the prepared request. Verify its actual path and dimensions. Finish locally, checking exit status. If interrupted after the source was saved, resume at `bun run clay finish NAME`. Do not regenerate on failure without a decision.
4. **Inspect the result.** Look at each PNG on white and near-black. Check thin openings, no pink fringe or clipped parts, consistent apparent scale, and transparent corners. For GIFs, compare resting and mid-motion frames and inspect the loop for trails. GIF has one-bit alpha; deliver the full-alpha still too. Keep stills for reduced motion and give loops a stop control.
5. **Return files.** Link the finished `out/clay/NAME/assets/` pairs and report any rejected cells. Promote reviewed art to the reusable set only when requested. Run `bun run test:clay` after changing the finisher and `bun run verify` after kit integration.
