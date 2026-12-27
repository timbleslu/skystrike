#!/bin/sh
# Package only assets used by the browser. Blender source exports stay in the repository.
# For a local iOS wrapper: npm install --no-save @capacitor/cli@8 @capacitor/core@8 @capacitor/ios@8, initialize
# Capacitor with the web directory www, then npx cap add ios.
set -e
cd "$(dirname "$0")/.."
rm -rf www
mkdir -p www/assets
cp index.html www/
cp -r css www/
cp -R js vendor www/
rm www/js/types.d.ts www/vendor/*.d.ts   # for the type checker only
cp -R assets/audio assets/music assets/jets assets/maps assets/tex assets/CREDITS.md www/assets/
mkdir -p www/assets/fx www/assets/models/veg www/assets/models/town
cp assets/fx/*_?x?.webp www/assets/fx/
cp assets/models/veg/*.webp www/assets/models/veg/
cp -R assets/models/units assets/models/rocks assets/models/ordnance.glb www/assets/models/
for name in temperate tropical alpine desert arctic; do
  cp "assets/models/town/$name.glb" www/assets/models/town/
done
for name in conifer_a conifer_b broadleaf_a broadleaf_b palm_a shrub_desert_a; do
  cp "assets/models/veg/$name.glb" www/assets/models/veg/
done
node scripts/check-www.mjs
echo "www/ ready"
