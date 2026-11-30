# Market sign, moving pedestrians and police visuals

The existing uncommitted vendor/family scaling and chase-corner fixes were used as the baseline and preserved. This revision changes moving-character visuals, their asset preparation and the roti sign strands. Navigation, pursuit, capture, scene layouts, player/XR positioning and stationary seller models are unchanged.

## Roti sign

The earlier readability repair fitted the board to its texture aspect ratio, leaving the two strand bottoms at the old width. The authored upper ends also needed to reach the actual awning surface. `market-sign.js` now fits only those two strands between the current board corners and ray-tested canopy attachment points. Small overlaps remove visible gaps; strand normals/bounds are refreshed. The board position, orientation, dimensions, texture and existing text repair remain intact. Four rendered views cover front, left, right and the normal approach. Pedestrians are hidden only in these fixture screenshots so they cannot obscure the sign; gameplay still shows the crowd.

## Selected assets

- Elder: `indian_old_man_walking.glb`, 84 joints, native `Scene` walk of 4.333 seconds.
- Male: the previously supplied kurta character. No separate non-police male upload accompanied this request. Only its new moving derivative is reduced/retargeted; the stationary vendors' `kurta.glb` is unchanged.
- Woman: the second skin in `south_indian_women.glb`, with the blue blouse and patterned sari/skirt. Its 79-joint rig and associated meshes were selected through the `Blouse` material. The first skin, whose `Kurta` texture is green, is excluded. The runtime woman contains one skin and no green `Kurta` material.
- Police: `indian_police_officer.glb` contains six static mesh chunks, with no skeleton or animation. A fitted 74-joint humanoid rig and smooth anatomical weights were created in a derived file. Original uniform meshes, UVs and materials are retained, with mesh reduction for headset budgets.

The three Downloads files remain unchanged; SHA-256 comparisons with the ignored source copies pass. Original sources are in `_raw_assets/characters/source/`; derived pre-compression models, walk clips and preparation reports are in `_raw_assets/characters/derived/`.

## Walking and runtime behavior

The elder's walking rotations remain native. For the other models, named anatomical chains transfer body/limb swing in world space, preserving each target's bone translations and proportions. Target neck/head rest orientations are retained because their different local axes caused twisting in the first preview. Incompatible foreign rotation tracks are not applied directly.

Horizontal root travel is removed, including the elder's animated ancestor. Ground compensation is baked from actual skinned vertices at 30 samples/second. A neutral standing pose is derived from the same cycle for stops. Gait time advances with actual anchor displacement and the recorded distance per source cycle, rather than moving the character through animation. Each actor has an independent skeleton/mixer and starting phase. Skin palettes are shared across compatible primitives within an actor; cached geometry/textures are shared across instances.

Only the 15 moving marketplace agents are replaced: five elders, five kurta men and five sari women. The two stationary bystanders remain, preserving the total population of 17. The existing `MarketCrowd` routes, speeds, pauses, separation and seller reservations are unchanged. The visual adapter never writes the agent's position or yaw. Existing begging-related head-look fields still affect the imported heads.

The same two shared pursuing officer anchors receive the new police visual. Their height uses the original police stature and base scale, independent of an active transformation. Existing `setMonster` growth, darkness, horns, eyes, cap state and procedural monster movement remain. The uploaded human officer blends into the existing monster representation on the same anchor; it does not create another pursuer. Reset restores the human model. The Extra edition's separate full-monster walker is unchanged. No dedicated running clip was supplied; walking cadence follows actual pursuit displacement without changing pursuit speed, and the original monster motion is retained.

The elder's static bind preview has misleading dimensions/orientation. Only these new moving assets opt into evaluating animation before fitting their size. Existing vendor and family sizing keeps its previous behavior.

## Runtime budgets

Four new Draco GLBs total approximately 7.12 MiB:

- `elder.glb`: 10,617 triangles, 0.36 MiB.
- `crowd-man.glb`: 32,499 triangles, 1.54 MiB.
- `woman.glb`: 32,053 triangles, 1.21 MiB.
- `police.glb`: 75,885 triangles, 4.01 MiB, reduced from the static upload's 583,757 triangles.

Embedded textures are budgeted to at most 1024 pixels using the existing optimizer. Only new moving derivatives are reduced. Source uploads and existing scene/vendor/family GLBs are unchanged. All 13 runtime GLBs pass the established transform/topology verification against their prepared, pre-compression baselines. The asset audit reports zero unused model/texture files and no missing external texture dependencies.

## Verification

- `node tools/test.mjs moving-preview`: actual renders of four rigs across eight walking poses, grounded bounds and proportions, plus police transformation stages 0, 0.35 and 1. The first preview exposed head twisting; the corrected mapping was rendered and inspected again.
- `node tools/test.mjs market-police-assets`: both board/canopy attachments, four sign views, exact moving types/counts, excluded green dress, preserved sellers and story callbacks, grounded models, navigation-body alignment, police rig and monster/reset visibility.
- `node tools/test.mjs market-crowd`: ten/fifteen-minute routing simulations and 600 seconds of integrated animated crowd movement. All 15 walkers completed multiple circuits, with no invalid positions and minimum body separation above 0.58 units. Integrated CPU simulation took about 2.4 seconds on the desktop test host; this is not headset frame-rate evidence.
- `node tools/test.mjs chase-collision chase-collision-vr home-entry-vr`: desktop/emulated XR capture and all checkpoint resets, wall sweeps, physical sliding, stick collision, snap turns, successful escape, pursuit clearing at Home and standing food placement in both editions.
- `node tools/test.mjs characters market-fixes`: existing vendor/family rigs, textures, interactions, Home meal handoff and both editions' market fixtures/routes.
- `npm run test:logic`, `npm run test:models`, production build and diff whitespace checks.

Physical Meta Quest testing remains necessary for frame rate/VRAM, close-range uniform and skirt deformation, perceived proportions and cadence, and readability of the suspended sign. Browser XR emulation is not physical hardware validation. The new police skinning is derived from a static upload; it is not a supplied production rig. The elder's white clothing is an intentional source material, not a missing texture.

## Files changed for this request

Runtime:

- `src/world/market-sign.js`: strand attachment geometry.
- `src/characters/moving-character.js`: visual-only, distance-paced adapter and monster representation blend.
- `src/characters/imported-character.js`: opt-in animated sizing for the new assets.
- `src/characters/people.js`: original police height metadata and animation/monster visual hooks.
- `src/scenes/street.js`: moving-only replacements and adapter updates.
- `src/scenes/nightmare.js`: attach the two officer visuals during asset readiness.
- `src/config/scene-assets.mjs`: new moving-character paths.
- `src/config/optimized-assets.js`: generated content versions for the new files.

Preparation and validation:

- `tools/prepare-crowd.py`: selection, new-asset mesh budgets and fitted police skinning.
- `tools/prepare-walking-clips.mjs`: native/retargeted in-place walks and grounded standing clips.
- `tools/model-assets.mjs`: register the four new backups and outputs.
- `tools/optimize-models.mjs`: allow partial optimization reports while newly registered assets are prepared individually.
- `tools/test.mjs`: register the two focused suites.
- `dev/previews/moving-character-entry.mjs`: controlled render stage.
- `dev/tests/characters/moving-preview-test.mjs`: pose/grounding/transformation rendering checks.
- `dev/tests/characters/market-police-assets-test.mjs`: sign/crowd/officer integration checks.
- `dev/fixtures/models/elder.glb.json`, `crowd-man.glb.json`, `woman.glb.json`, `police.glb.json`: prepared model baselines.

Generated assets and reports:

- `public/models/characters/elder.glb`, `crowd-man.glb`, `woman.glb`, `police.glb`.
- `docs/model-optimization.json`, `docs/model-assets-audit.json`, and this report.
- `public/app.js` and its version reference in `public/index.html`.

No commit was created. Previously uncommitted Home, vendor scaling and chase-corner files remain available for review alongside this work.
