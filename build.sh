#!/usr/bin/env bash
set -euo pipefail

mkdir -p out dist/assets
blood build showroom.main -o out/showroom
out/showroom
blood build bridge.total --target wasm32-unknown --emit cdylib -o dist/assets/hudger.wasm
bun hudger/assets.mjs out/showroom.html dist out/sites.txt
cat showroom/*.css > dist/assets/site.css
cp showroom/assets/*.webp showroom/*.js dist/assets/
cp showroom/studio/*.{css,js} dist/assets/
while IFS= read -r name; do
  cp "showroom/$name.blood" "dist/assets/$name.blood"
done < out/sites.txt
for name in dispatch customers estimates landing; do
  cp "showroom/$name.blood" "dist/assets/$name.blood"
done
bun build showroom/picker.js --target browser --minify --outfile dist/assets/picker.js
