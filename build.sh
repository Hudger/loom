#!/usr/bin/env bash
set -euo pipefail

mkdir -p out dist/assets
bun run build:clay
blood build showroom.main -o out/showroom
out/showroom
blood build canvas.main -o out/canvas
blood build scenewasm.render_scene --target wasm32-unknown-unknown --emit cdylib --opt z --lto full -o dist/assets/canvas.wasm
bun canvas/schema.mjs
bun canvas/print.mjs
cp hudger_ui/canvas.{css,js} hudger_ui/standalone.js dist/assets/
mkdir -p dist/assets/scenes
cp canvas/examples/*.json dist/assets/scenes/
bun showroom/web-sources.mjs
blood build bridge.total --target wasm32-unknown --emit cdylib -o dist/assets/hudger.wasm
blood build browser.bw_call --target wasm32-unknown-unknown --emit cdylib --opt z --lto full -o dist/assets/apps.wasm
bun hudger/assets.mjs out/showroom.html dist out/sites.txt
cat showroom/*.css > dist/assets/site.css
cp showroom/assets/*.webp showroom/*.js dist/assets/
cp clay/recipe.js dist/assets/
cp showroom/studio/*.{css,js} dist/assets/
cp runtime/*.min.js runtime/blood-web-LICENSE.txt dist/assets/
while IFS= read -r name; do
  if [[ "$name" == fairway-plain ]]; then continue; fi
  cp "showroom/$name.blood" "dist/assets/$name.blood"
  if [[ -f "apps/$name.blood" ]]; then
    cp "apps/$name.blood" "dist/assets/$name-app.blood"
  fi
done < out/sites.txt
for name in dispatch customers estimates landing; do
  cp "showroom/$name.blood" "dist/assets/$name.blood"
done
bun build showroom/picker.js --target browser --minify --outfile dist/assets/picker.js
bun showroom/revisions.mjs
