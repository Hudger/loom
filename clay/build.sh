#!/usr/bin/env bash
set -euo pipefail

mkdir -p out dist/assets
blood build clay.main -o out/hudger-clay
blood build clay.workshop.main -o out/hudger-clay-server
blood build clay.preview --target wasm32-unknown-unknown --emit cdylib --opt z --lto full -o dist/assets/recipe.wasm
cp clay/recipe.js dist/assets/
