#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p ../out
swiftc apple/LoomIslandItem.swift apple-tests/NavigationChecks.swift -o ../out/apple-navigation-checks
../out/apple-navigation-checks
for sdk in iphoneos iphonesimulator; do
    target=arm64-apple-ios17.4
    if [ "$sdk" = iphonesimulator ]; then target="$target-simulator"; fi
    xcrun --sdk "$sdk" swiftc -typecheck -swift-version 5 -strict-concurrency=complete \
        -sdk "$(xcrun --sdk "$sdk" --show-sdk-path)" -target "$target" apple/*.swift
done
