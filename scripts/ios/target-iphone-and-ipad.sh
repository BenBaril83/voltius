#!/usr/bin/env bash
# Build for iPhone and iPad (TARGETED_DEVICE_FAMILY 1,2) in the Xcode project that
# `tauri ios init` generates. The iPad gets the mobile shell's wide layout (navigation
# rail, readable column) instead of running the iPhone app in compatibility mode.
set -euo pipefail
pbxproj=src-tauri/gen/apple/voltius.xcodeproj/project.pbxproj
perl -pi -e 's/TARGETED_DEVICE_FAMILY = "?[0-9,]+"?;/TARGETED_DEVICE_FAMILY = "1,2";/' "$pbxproj"
grep -n "TARGETED_DEVICE_FAMILY" "$pbxproj" || { echo "no TARGETED_DEVICE_FAMILY in $pbxproj" >&2; exit 1; }
if grep "TARGETED_DEVICE_FAMILY = " "$pbxproj" | grep -qv '"1,2";'; then
  echo "TARGETED_DEVICE_FAMILY is not iPhone and iPad everywhere in $pbxproj" >&2
  exit 1
fi
