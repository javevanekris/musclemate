#!/usr/bin/env bash
# Zet een bestand in de release van deze commit (tag build-<korte commit>). De iOS- en de Android-build draaien
# tegelijk: wie als eerste klaar is maakt de release, de ander voegt zijn bestand toe.
# Gebruik: release-upload.sh <bestand>. Vraagt GH_TOKEN, GITHUB_SHA en GITHUB_REPOSITORY.
set -euo pipefail

FILE="$1"
TAG="build-${GITHUB_SHA::7}"
NOTES="iPhone: installeer MuscleMate.ipa met iTunes en Impactor. Android: open MuscleMate.apk op je telefoon. Zie README.md."

upload() {
  gh release upload "$TAG" "$FILE" --clobber --repo "$GITHUB_REPOSITORY"
}

if gh release view "$TAG" --repo "$GITHUB_REPOSITORY" > /dev/null 2>&1; then
  upload
elif ! gh release create "$TAG" "$FILE" \
  --repo "$GITHUB_REPOSITORY" \
  --target "$GITHUB_SHA" \
  --title "MuscleMate $TAG" \
  --notes "$NOTES" \
  --latest; then
  # De andere build maakte de release net tegelijk aan.
  sleep 5
  upload
fi
echo "$(basename "$FILE") staat in release $TAG."
