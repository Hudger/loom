#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p out/android
javac --release 17 -Xlint:all,-deprecation,-serial -Werror \
    -classpath "${ANDROID_SDK_ROOT:?Set ANDROID_SDK_ROOT}/platforms/android-36/android.jar" \
    -d out/android native/android/com/hudger/loom/Loom.java native/android-tests/NavigationChecks.java
