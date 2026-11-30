# Scene 2 physical begging correction

## Cause and corrected behavior

The previous posture gate enabled its accessibility branch after holding both triggers for 1.2 seconds. That branch accepted one trigger without a lowered headset. A saved settings checkbox also selected that bypass. Normal posture detection separately accepted extended controllers without any buttons.

The corrected VR gate requires both conditions:

- A headset height decrease relative to the existing calibrated standing reference, sustained for 0.8 seconds. The decrease is proportional to the calibrated physical stature, clamped to 0.22–0.34 m. Controller height does not establish posture.
- Both tracked controllers' existing triggers held above 0.7. One trigger, keyboard E, the desktop setter, debug skipping and old saved accessibility flags cannot bypass the VR gate.

A confirmed lowered posture may be held without buttons, but no begging progress is made. Both buttons activate the existing cupped, forward hand presentation. This explicit Scene 2 gesture is the only VR hand presentation override added; other hand interactions keep their existing controller tracking. The existing 13-second narrative hold is retained. Releasing either button, standing up or losing tracking resets the hold. Missing headset data or calibration fails closed.

The instruction is now: “Sit or kneel down, then hold both controller buttons to extend your hands.” It uses the existing separate hint system at the top of the headset view. The contradictory settings control and translated hint were removed. Guidance clears on phase changes, including completion.

To cancel safely without advancing the story, release both triggers and use the existing left walking stick. This returns to the approach stage, clears progress, restores the bag and locomotion, and removes the posture lock. It does not teleport or change eye height. The existing headset-menu pause remains available and resets an interrupted hold.

After completion, the player can rise at their own pace before resuming the story. No XR rig scale, standing calibration, tracking origin, world scale or camera height was changed. Desktop seated animation and hold-E controls remain available only outside WebXR.

## Scope and changed files in this revision

Existing uncommitted market character/navigation changes were retained as the baseline.

- `src/systems/physical/begging.mjs`: headset confirmation and mandatory two-trigger gate; remove bypass branches.
- `src/scenes/street.js`: reset interrupted holds, revised hints, safe cancellation, upright return and VR skip protection.
- `src/characters/first-person.js`: enable only the existing explicit begging cup gesture in VR.
- `src/ui/interface.js`: correct the begging hint translation.
- `src/config/settings.js`, `src/main.js`, `public/index.html`: remove the obsolete posture-bypass setting/control; the HTML also receives the generated build fingerprint.
- `dev/tests/gameplay/physical-actions-test.mjs`: update posture assertions for the new mandatory gate.
- `dev/tests/xr/physical-vr-test.mjs`: standing, lowered-head, buttons, interruption, completion, gesture and cancellation scenarios, plus rendered screenshots; retain existing sewing checks.
- `dev/tests/xr/height-sewing-vr-test.mjs`: adapt the existing height regression to mandatory physical posture and both triggers.
- `tools/test.mjs`: add a focused `begging` suite using the existing VR test.
- `public/app.js`: rebuilt browser bundle.
- This report: cause, scope and verification.

## Verification

Targeted commands: `npm run build`, `npm run test:logic`, `node tools/test.mjs begging`, and `node tools/test.mjs begging height-sewing story`.

Build, logic and player-text audits pass. The focused emulated WebXR test passes all posture/button gates, the gesture, early-release/standing/tracking-loss resets, story completion, upright return, safe walking-stick cancellation, legacy-setting/keyboard/debug bypass rejection and runtime-error checks. The existing height/sewing regression also passes two cycles through all four scenes, physical crouch/stand, upright return after begging, and subsequent proximity-grip, release/re-grab and movement-only sewing. The floor stays at zero and standing eyes at 1.52 m with the same calibrated scale. Rendered WebXR screenshots were inspected: the exact instruction appears in the existing upper instruction plane without a dialogue box, and the cup gesture displays both palms forward. The sustained 13-second completion check advances the production scene clock with the sampled tracked XR pose because software rendering cannot reliably deliver 13 game seconds within a two-minute wall-clock test timeout. Posture, buttons and interruptions are also exercised through emulated XR frames. This does not change gameplay timing.

The complete `begging height-sewing story` run exits successfully. Accelerated desktop story regressions pass in both normal and extra editions, including desktop begging, sewing, stolen-food continuity and endings. `git diff --check` passes. No physical headset test was performed.

Physical Meta Quest testing is still required for posture tolerances while actually sitting/kneeling, gesture comfort, rendering/readability in the lenses, and real tracking interruptions. Browser WebXR emulation cannot establish those hardware results.
