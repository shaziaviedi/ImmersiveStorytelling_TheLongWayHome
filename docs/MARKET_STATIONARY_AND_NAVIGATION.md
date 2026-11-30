# Scene 2 stationary characters and navigation corrections

## Scope

Replace the remaining stationary adult placeholders and correct market NPC obstacle handling. Market geometry, story triggers, player movement, Home assets, pedestrian count, and Scene 3 chase behavior are preserved. No original model files were edited.

## Character audit

- Chai vendor: existing kurta character, matched to the previous vendor's measured height. Position and customer-facing orientation retained.
- Seated produce/fruit seller: independent skeleton/model instance of `mother.glb`, using the same existing seated pose adapter as Home. Standing-equivalent height is 1.68 m; the seated mesh is grounded. This source has no seated animation clip, so its established seated pose is retained rather than inventing an animation.
- Stationary stall-side woman: selected non-green-dress `woman.glb`, standing clip, facing into the plaza instead of the shop wall.
- Stationary stall-side man: existing `crowd-man.glb`, standing clip, facing into the plaza.
- Fabric and food sellers: existing realistic models and interactions retained.
- Moving pedestrians: unchanged population of 15, five of each existing character type. Two stationary adults remain stationary. The two narrative child beggars remain unchanged; they are not stall keepers.

The replacement helpers remove or hide the old adult visuals. Imported materials, skeletons and existing animation adapters are reused. Vendor bodies and stationary bystanders are included in police clearance checks.

## Navigation causes and fixes

Market police previously inherited a collider switch enabled only in Scene 3. In the market they therefore followed player breadcrumbs through stalls with no solid boundaries. Scene 2 now explicitly supplies its obstacle map and body radius to the existing pursuit motor. It uses the existing market routing grid around structures and sweeps movement against pedestrians and other officers. Routes target the current player rather than stale intermediate breadcrumbs; this prevents officers blocking each other while attempting to revisit an obsolete point. Scene 3 still uses the original default pursuit behavior, speed and capture logic.

Pedestrians could count sideways shuffling as progress and keep walking while blocked. The existing crowd motor now measures actual progress, recovers stale or repeatedly blocked routes, turns before translating around sharp corners, and blends to standing when stationary. Police bodies participate in crowd spacing. Clearance is 0.42 m from structures and minimum pedestrian center spacing is 0.72 m. Projection and route recovery retain a visible connection from the actual NPC position so an inside corner cannot be skipped.

Police starting positions are projected to the closest free point near their existing anchors, avoiding initial overlap with structures or people. No market structures, vendor anchors or player routes were moved.

## Verification

Run `node tools/test.mjs market-stationary` for targeted recovery tests and a 600-second browser simulation, stationary model checks, market police routing and rendered screenshots. Other relevant suites: `market-police-assets`, `market-fixes`, `chase-collision`, `chase-collision-vr`, `home-entry-vr`.

Verified in this revision:

- `npm run build` and `npm run test:logic`: pass.
- New recovery unit tests and 600-second actual-market browser simulation: pass. All 15 movers completed 8 to 17 circuits, with zero solid-footprint violations, minimum pedestrian center spacing of 0.720 m, and no walking flag on blocked stationary bodies.
- Both market police reached all four test destinations around stalls, with zero solid-footprint violations.
- Rendered screenshots inspected for chai, produce and stall-side replacements. Textured models appear, the fruit seller is seated by the mat, and the standing woman faces the plaza. Chai/produce grounding and independent Home/fruit-seller skeletons also pass automated checks.
- Existing market character, sign and interaction callback checks: pass. Both market editions pass fixture/scrap pickup checks and 240-second NPC simulations.
- Desktop chase: capture and all five checkpoint resets, wall sweeps, route escape and Home entry pass.
- Emulated WebXR chase: capture/reset, large tracking-origin offsets, headset/body alignment, wall sliding, controller locomotion, snap turning and paused/blurred collision constraints pass.
- Emulated WebXR Home: arrival at three positions/heights, pursuit shutdown, retained food, and standing grip-release placement in both editions pass.
- The complete targeted command `node tools/test.mjs market-stationary market-police-assets market-fixes chase-collision chase-collision-vr home-entry-vr` exits successfully. `git diff --check` passes. These are scoped regression checks, not a claim that the entire `npm test` suite or physical headset testing was run.

Physical Meta Quest validation remains required for perceived spacing, animation appearance, player approach comfort and crowd performance on the device. Browser WebXR emulation is not a physical headset test.

## Files

- `src/scenes/street.js`: stationary model instances/orientation, body footprints and Scene 2 navigation wiring.
- `src/systems/market-crowd.mjs`: existing motor's clearance, turning and stuck recovery.
- `src/world/market-navigation.mjs`: safe projection and corner connection.
- `src/systems/pursuit.js`: optional market obstacle routing and dynamic body sweeps; default chase behavior preserved.
- `dev/tests/gameplay/market-recovery-test.mjs`: focused recovery and detour tests.
- `dev/tests/gameplay/market-stationary-test.mjs`: character/population/placement checks, long crowd simulation and actual market police movement.
- `dev/tests/characters/market-police-assets-test.mjs`: stationary character assertion updated for the requested replacements.
- `tools/test.mjs`: targeted suite registration.
- `public/app.js`, `public/index.html`: regenerated browser build and cache fingerprint.
- This report: scope, causes and verification record.
