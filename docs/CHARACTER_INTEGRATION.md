# Imported story characters

Scene 2's food and fabric sellers now use `public/models/characters/kurta.glb`. Each retains its original interaction anchor, orientation and dialogue callbacks. Independent skeleton clones play the supplied 2.54-second `mixamo.com` standing idle with different phases and playback rates. Horizontal hip travel is locked; foot grounding follows the animated rig. Vendor stature is measured from each original seller anchor before replacement (approximately 2.33 world units), retaining the market's established adult proportions rather than the former 1.68–1.72-unit import targets. Existing pointing/refusal actions are adapted to the supplied arm bones. The original clothing textures are retained without invented colour variants.

Scene 4's mother uses `mother.glb`, converted from `woman sitting.fbx`. The source contains a 79-joint rig and embedded textures, but no animation takes and a standing rest pose. The existing seated narrative role is adapted with the humanoid rig, uniformly sized to a 1.68 m standing equivalent and grounded at the existing location. No idle clip was supplied.

The brother uses `brother.glb`, converted from `manlayingdown.fbx`. Its 74-joint rig retains the authored curled, reclining pose on the existing bedding, uniformly fitted to the original child stature of 1.317 world units, using the matching upright kurta rig as its source-unit reference. Its authored reclining pose spans approximately 1.161 world units; its collider follows that footprint. **The supplied model has adult facial features and clothing. Scaling preserves that appearance; a genuine young-child source is still needed for believable age.** There are no animation takes, so the existing narrative proceeds without an invented sit-up animation.

Both Home characters replace the old visible geometry. The food table and shared meal remain separate and unobstructed. Original narrative anchors and interaction targets remain in place.

## Sources and preparation

The three supplied Downloads files remain unchanged; copied originals in gitignored `_raw_assets/characters/source/` were verified by SHA-256. FBX-derived GLBs are backed up in `_raw_assets/characters/converted/`. `tools/prepare-characters.py` imports with Blender, omits source lights/cameras, and preserves meshes, skinning and packed textures. The converter works around Blender 5's legacy FBX light-import incompatibility locally without changing Blender or the original files.

`npm run optimize:characters` reads those backups, preserves topology, joints and authored transforms, deduplicates, embeds textures at up to 1024 pixels, and applies Draco compression. Runtime downloads total approximately 5.5 MiB. `docs/character-assets.json` records counts and sizes. `tools/lib/models/preserve-node-transforms.mjs` preserves tiny authored joint transforms that the glTF writer otherwise omits. No texture dependencies are missing from the runtime GLBs.

## Validation

- `npm run test:characters`: actual browser rendering, decoded textures, skin attributes, independent skeletons, animated bones, grounded vendor idle cycles, unchanged seller anchors, seated/reclining bounds, placeholder removal, and selling/purchasing/meal-placement callbacks.
- `node tools/test.mjs home market-fixes`: both editions' environment, floor/navigation, material and interaction checks.
- `node tools/test.mjs home-entry-vr continuity-vr story`: emulated XR hand attachment and grip-release placement, chase-to-Home arrival, single shared meal, and accelerated desktop story completion in both editions.
- `npm run test:models`: all nine runtime GLBs preserve source hierarchy, transforms and topology, decode Draco, and embed their textures.

Rendered screenshots were inspected for material appearance, pose and ground contact. Emulated XR is not physical headset validation. Actual Meta Quest testing remains necessary for perceived character proportions, rig deformation at close range, comfort, controller reach and GPU performance. The mother is approximately 128k triangles and each male asset 65k; compression reduces downloads, not draw cost.
