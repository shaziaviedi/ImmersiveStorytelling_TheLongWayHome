# Scene 3 tracked-body collision and capture

The recovered five corridors, building footprints, obstacles, player radius (0.26 m), child eye height and Home entrance are unchanged. Scene 3 now uses a continuous horizontal body sweep against its existing solid footprints, retained market boundaries and Home walls/door. A sweep checks the complete movement segment, slides along contact planes and recovers an existing overlap. It runs even when the character is temporarily unable to walk. The intentional Extra ending collapse keeps its existing scripted movement.

In XR, Three.js refreshes the game camera from the current XR frame before gameplay reads tracking. The last resolved horizontal body position is the authority for room-scale movement, stick movement, chase checkpoints and pursuit. Physical movement is swept from that position; any blocked displacement is compensated by translating the rig horizontally. No tracking-origin distance cutoff is used. Camera height and orientation are retained, and controllers move with their rig. Explicit story teleports reseed the body and invalidate swept capture history. Collision also remains active while the Scene 3 pause/headset menu is displayed.

Pursuers follow the resolved body's breadcrumbs and sweep against structural geometry. The existing rising dream gates retain their original pursuer pass-through behavior so gates closing behind the player cannot permanently trap the chase. Those gates still block the player and prevent a capture through their solid surface. No second navigation system was introduced.

Capture checks the relative player/pursuer movement between samples, with a 0.9 m reach and a clear line between the bodies. This avoids both skipped close passes and catches through walls. Moving pursuit speed is 2.5 m/s before the existing gait variation; player running/jogging remains faster. The existing door-approach slowdown now takes effect before pursuit is stepped.

A capture is accepted once, freezes locomotion, releases interactions and cancels partial door-knock callbacks. The existing fade/sound sequence returns the player to the saved checkpoint. Pursuers are restored eight route metres behind it using the authoritative route prefix, with stamina restored and a short capture grace period. Knocking is enabled again on resume.

## Repeatable checks

- `node tools/test.mjs chase-collision`: thin walls, corner sliding, overlap recovery, pursuit speeds, wall-separated capture, fast crossing, teleport history; browser stationary capture, repeat capture and all five checkpoint resets; large-step desktop wall collision; running/jogging escape with active pursuers, native pull-free clicks and Home knock callbacks.
- `node tools/test.mjs chase-collision-vr`: the same production capture/reset checks with tracked Quest emulation; room-scale sweeps with a tracking origin more than 3 m from the rig, actual stereo camera/body alignment, wall sliding, genuine stick collision, anchored snap turning and retained collision during pause/headset menus.
- `node tools/test.mjs chase-escape-vr`: genuine emulated Quest thumbstick input through all five corridors with pursuit/capture enabled and trigger presses to pull free of the existing hand trap, then three controller-trigger knocks and transition to Home.
- `node tools/test.mjs chase-route chase-navigation-vr physical story`: recovered layout/navigation, four direct XR scene selections, physical interaction regression and Normal/Extra narrative progression. The ordinary navigation/story suites deliberately bypass capture to isolate their own checks.

## Validation results

The build and diff checks passed. Both desktop and IWER Quest tests passed stationary capture, repeated capture at the route checkpoints and clean recovery without duplicate resets. Desktop and emulated Quest escaped through all five corridors with capture enabled, completed the original hand-trap pull-free action and entered Home through its three-knock transition. The live XR rerun completed without runtime errors.

The recovered-layout suite passed for all 13 buildings and 10 foundation plots. Direct XR selection of Scenes 1–4, the physical sewing/begging regressions, and accelerated Normal/Extra story regressions passed. The latter story tests intentionally disable capture; the separate live escape and capture suites verify it with that bypass disabled. The near-wall browser render was inspected, and stereo eye matrices remained outside the wall during blocked physical movement.

## Physical headset validation

Software XR tests are not Meta Quest hardware verification. Test slow leaning/walking into walls, tight corners, snap turns at contact, tracking loss/reacquisition and recentering on an actual headset. Confirm comfort of horizontal rig compensation, capture/fade timing and return to the checkpoint. The software constrains the virtual view/body; it cannot stop physical movement in the user's room. Keep the headset's own physical play-area boundary enabled.
