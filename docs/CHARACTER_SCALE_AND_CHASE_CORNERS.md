# Character scale and chase corner corrections

The working Git state was clean before this revision. Changes are limited to the requested three characters, three chase corner faces, their tests, and this documentation. No asset binaries, player rig, environment scale, scene route or source animation clips are changed.

## Scale diagnosis

The kurta source has a 3.410-unit upright bound. Its skin, 74-joint skeleton and animation are intact. Vendor initialization explicitly fitted it to 1.72 and 1.68 world units, whereas the original seller anchors measure approximately 2.328 and 2.333 units. The error was a mismatch with the market's established adult proportions, rather than a broken animation rig. Each vendor now derives its stature from its own original anchor before replacement. Idle phases/rates, materials, grounding, positions and interaction distances remain unchanged. Their 2D colliders now match the imported footprints.

The brother was fitted to a fixed 1.04-unit horizontal bound while curled. He now derives his 1.317-unit stature from the original child anchor. The matching upright male source supplies the scale reference, avoiding treating a reclining pose's vertical extent as height. His unchanged curled pose spans approximately 1.161 units, is supported by the same bedding surface, and has a corresponding collider. Mother's scale/pose/location and the food table are unchanged. The supplied brother still has adult facial features; no remodelling is included in this revision.

## Corner diagnosis

Single-frontage building rows did not close the perpendicular solid faces on recovered blocks 1, 4 and 5. Baseline ray coverage missed visible walls at 132 of 216 samples, tested at heights 1.05, 1.52 and 2.4 along those returns. These are solid lot faces, not intended turn openings.

Three 12 cm-thick returns reuse the existing concrete material, texture tiling and district heights. They sit entirely inside those existing collision footprints, meeting their boundary planes. They leave all five corridor rectangles and their openings unchanged. Closing the false openings provides architectural turn guidance without new UI, lighting or chase logic.

The repair filter uses the authoritative corridor rectangles, excluding an extra edge created where a lot is cut away around Home. Final coverage finds zero gaps across the same 216 samples, and exactly three return meshes. Their footprints and player collision approach were checked against the original solid regions.

## Changed files

- `src/characters/imported-character.js`: optional upright source reference for reclining stature.
- `src/scenes/street.js`: original seller stature measurements and imported body footprints.
- `src/scenes/home.js`: original child stature, upright unit reference and brother footprint.
- `src/world/chase-boundaries.js`: the three inside-corner concrete returns.
- `dev/tests/characters/character-integration-test.mjs`: stature, animation, footprint, material and interaction checks.
- `dev/tests/gameplay/chase-corner-walls-test.mjs`: visible wall sampling, plot/collision alignment and corner renders.
- `dev/tests/gameplay/chase-collision-test.mjs`: convert requested world-space test movements into calibrated tracking units. The old helper omitted rig scale, moving only 0.894 units when a one-unit slide was requested; this blocked the existing XR assertion. Only the test conversion changed, not production locomotion.
- `tools/test.mjs`: register the focused `chase-corners` suite.
- `docs/CHARACTER_INTEGRATION.md` and this document: corrected measurements, cause and verification notes.
- `public/app.js` and `public/index.html`: generated build and cache version.

## Verification

`npm run test:characters` checks grounded vendor idle cycles, independent skeletons, decoded textures, unchanged story anchors, seller callbacks, the brother's mat/table clearance, collider footprints and one shared meal placement. `node tools/test.mjs chase-corners chase-route chase-collision chase-collision-vr home market-fixes home-entry-vr` covers corner surfaces, recovered route navigation, capture/reset, emulated tracked-body collision, Home interactions and standing grip-release food placement. `npm run test:logic` and `npm run test:models` cover core mechanics and unchanged model binaries.

Completed results: production build and diff whitespace checks pass; all nine model validations pass; core logic, character integration/animation/ray targeting, exactly three corner returns with 216/216 covered samples, full desktop chase route/escape, desktop capture/checkpoint resets, emulated XR wall sliding/stick/snap-turn/capture, both-edition Home and market checks, and both-edition emulated XR arrival/standing meal placement pass. The failed intermediate checks led only to the corridor-face filter correction and test-coordinate conversion described above; final targeted runs exit successfully.

Rendered desktop views were inspected. Physical Meta Quest testing is still required for perceived proportions and comfort, turn readability under headset contrast, room-scale collision, vendor aiming/reach and final performance. Browser XR emulation is not hardware verification.

The pre-existing Node `MODULE_TYPELESS_PACKAGE_JSON` warning appeared during logic tests. It is non-blocking; package/module configuration is unchanged because it is outside this revision.
