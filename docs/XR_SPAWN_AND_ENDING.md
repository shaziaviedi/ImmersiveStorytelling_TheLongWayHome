# Workstation spawn and ending visibility

The factory's previous VR spawn was left of the needle, beside the front corner of the workstation and between its fabric stool and table. It is now aligned with the needle at x = -6.64, z = 1.91, facing the machine. The native bench's front edge is z = 1.59: the spawn leaves the 0.26 m player radius plus 6 cm clearance. The pile and the initial feed position remain within approximately 0.7 m horizontal reach. The workstation, fabric and factory scale are unchanged.

`Player.place` places the tracked headset, accounting for the live local head position, yaw and calibrated tracking scale. It now also clears stale XR movement and pending placement. The existing deferred first-pose placement remains intact. The floor stays at zero and the calibrated standing eye height stays 1.52 m.

The ending canvas previously copied `getComputedStyle(...).opacity` from desktop CSS transitions. If those transitions remain at zero on an immersive session's 2D surface, every ending glyph is drawn transparent even though the sequence timers continue. The XR ending now uses `src/ui/ending.mjs` and the same monotonic start time, cue spacing, fade durations and CSS ease curve as desktop. Desktop retains its CSS fades. Copy, audio, sequence length, camera-relative presentation plane and trigger-to-leave behavior remain unchanged.

The text board remains centered at camera-local [0, 0, -1.9], above the black veil's render order, without depth testing or writing. The complete block is measured before drawing so fades do not shift its layout.

## Validation status

Production placement math passed checks with large physical room offsets, arbitrary yaw, repeated spawns and a deferred first tracked pose. The tests also verify floor alignment, child eye height, collision-body/head alignment and stale input clearing. Pure ending timing checks pass for both cue lists, fade endpoints, CSS ease, holds and replay isolation.

`npm run test:spawn:ending` adds actual browser checks of new-game/direct-menu spawning and the Home sequence after food placement. The XR case deliberately holds desktop text opacity at zero and checks the canvas has visible text, the board receives rendering callbacks, camera centering, bounds and normal exit. This new browser suite has **not yet run**: automatic approval review could not complete its launch because of a usage limit. The device-specific reason for stalled or invisible text is therefore not confirmed on physical Quest hardware. Actual rendering after these fixes and physical Quest comfort/reach/performance remain outstanding; unit checks alone do not establish visual success.
