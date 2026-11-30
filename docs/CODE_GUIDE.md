# Working on the game

Start with `README.md` for running the game. This guide explains where changes belong and the
contracts that connect the scenes, desktop UI, and VR presentation.

## Active source and generated output

`src/main.js` is the application entry point. It creates the shared Three.js world, builds scenes,
transitions between them, and runs the frame loop.

- `src/scenes/` contains the factory, market, chase, home, and Extra-edition void. `lanes.js` supplies
  the Normal edition's scripted chase encounters.
- `src/systems/` handles player movement, interactions, pursuit, audio, and the WebXR rig.
- `src/rendering/` owns lighting, atmosphere, the procedural sky, and desktop post-processing.
- `src/characters/` builds people and controls the first-person hands and bag.
- `src/world/` provides shared geometry builders, textures, and city construction helpers.
- `src/ui/interface.js` owns DOM captions, progress, fades, and menu visibility. Scenes use this
  interface instead of manipulating the caption layout themselves.
- `src/ui/presentation.mjs` measures rich text for XR cards and defines intro timing.
  `src/ui/ending.mjs` owns the shared ending cue list, durations and opacity curve;
  XR ending visibility is independent of desktop CSS transition updates.
- `src/config/settings.js` loads and saves browser preferences, with defaults when storage is blocked.
- `src/config/scene-assets.mjs` defines the runtime paths for `public/models/scene1/`
  through `scene4/`. The scene adapters and `tools/model-assets.mjs` share this registry.
  `src/config/optimized-assets.js` is the generated content-version map; the common
  `src/world/gltf-assets.js` loader applies versions and Draco decoding.

`public/index.html` is the current page. `public/app.js` is generated from `src/main.js`; edit the sources
and rebuild instead of editing that bundle. Both `npm run dev` and `npm run build` use
`tools/build-options.mjs`, so their bundles use the same configuration. `build.sh` remains a wrapper
for older launch instructions.

The old `public/js/`, `public/css/`, and `public/play.html` files are retained reference sources, not the
entry point for the current build. `site-public/` is an older exported build. The former `site/` paths
also appear in the historical authorship records. Use `public/` and `src/` for current development.

## Where to edit styles

`public/style.css` imports the focused stylesheets in order. That order preserves the existing cascade.

- `public/styles/base.css`: fonts, theme colors, shared typography, canvas, and full-screen overlays.
- `public/styles/panels.css`: dialogs, settings controls, and scene selection.
- `public/styles/menu.css`: the title, shared edge margins, edition picker, loading screen, and title thread.
- `public/styles/hud.css`: captions, hints, interaction feedback, and thread-shaped progress indicators.
- `public/styles/ending.css`: statistics, credits, and ending text wrapping.

On the title screen, `--menu-inset` keeps the menu options, edition picker, and title aligned. The
loading and menu SVGs share their curve with the VR progress renderer. The `--progress` custom
property is a fraction from zero to one; the SVG's normalized path length turns it into a stroke
reveal. Keep the curve definitions in `public/index.html` in sync when changing its shape.

## Scene lifecycle and state

Each scene builder receives the shared `ctx` object and returns a scene object. Its root stays in the
world; `start`, `stop`, and `reset` manage story state, audio, and interactions rather than rebuilding
geometry. `update(dt, elapsed, active)` animates the world and advances the story only when active.
Inactive neighboring scenes may remain visible during a transition.

`S` is a scene's local story state. `setPhase` changes the current beat and resets its local timer;
`reset` restores the flags and objects needed for replay. `onEnd` requests the next scene through
`main.js`. The `atmosphere` result describes target lighting and fog, which the main loop blends
rather than applying abruptly. Colliders are refreshed each movement frame from the active scene only. The chase also includes the Home boundary at its destination. Visible neighboring environments do not contribute unrelated collision boxes.

The scene picker awaits `startJourney(selected)` and loads an explicit menu-number mapping:
1 workshop, 2 street, 3 nightmare, 4 Home. The internal void index is not a menu scene number.
It clears prior scene state, pending door timers and input, then seeds the bag, coins and stolen
food appropriate to the selected scene. Normal story progression uses `goTo` and retains inventory.
Asynchronous transition versions prevent cancelled loads from restarting after a return to title.

## Desktop and headset presentation

Desktop renders through the post-processing pipeline. VR renders the scene directly for each eye.
Atmosphere needed in the headset therefore belongs in world materials, lights, or geometry rather
than only a screen-space pass. The shared light pool limits the number of actual point lights and
fades assignments as the player moves, avoiding shader recompilation at each lamp.

The UI exposes progress and stamina as state. The WebXR rig mirrors those values and the visible DOM
captions onto a canvas texture. Thought text remains unboxed; spoken lines retain their speaker.
When changing caption semantics, update both `src/ui/interface.js` and `src/systems/xr.js`.

## Formatting and checks

Automated scenarios are grouped under `dev/tests/assets/`, `characters/`, `gameplay/`,
`presentation/`, and `xr/`. Browser/tracking helpers stay in `dev/helpers/`, source baselines
in `dev/fixtures/`, and manual previews in `dev/previews/`. See [test commands](../dev/README.md).
The stable asset command entry points remain in `tools/`; their reusable geometry verification,
texture budgeting and transform-preservation helpers live in `tools/lib/models/`.
Runtime model paths remain centralized in `src/config/scene-assets.mjs`, including shared characters.

Format source files with the Prettier extension in VS Code using **Format Document**.
Formatting is managed by the editor; the project has no Prettier dependency, configuration files,
or npm formatting scripts. Keep generated bundles, vendor code, and historical exports untouched
when formatting source files.

Install the test browser once with `npx playwright install chromium`, then run:

- `npm test`: caption layout, progress, imported Home/market/chase bounds and route clearance, chase lights, and both-edition scene rendering.
- `npm run test:factory`: source furniture/contact, full pick/sew/fold cycle, bag/wages/exit and routes.
- `npm run test:models`: Draco decode, embedded texture limits, and source hierarchy/transform/topology comparisons for all runtime GLBs.
- `npm run optimize:models`: regenerate compact runtime GLBs from ignored original backups; see [asset workflow](MODEL_ASSETS.md).
- `npm run audit:models`: scan code references and report runtime files, oversized assets and unused candidates.
- `npm run test:home`: imported Home alignment, door state, navigation clearance and story interactions.
- `npm run test:street`: supplied market models/materials, five interaction callbacks, theft/reset and route clearance.
- `npm run test:chase`: imported chase architecture, routes, source textures, knock/collapse/reset and audio.
- `npm run test:ui`: only the UI and targeted scene checks.
- `npm run test:atmosphere`: only scene rendering and font checks.
- `npm run test:vr`: both editions in an emulated Quest, followed by entering and leaving VR.

The runner builds and serves an isolated local copy, supplies its URL to the tests, and stops the
server afterward. Screenshots go to the system temporary directory under `tlwh-tests/`.
`TLWH_CHROMIUM_PATH` can select an existing test browser; `TLWH_TEST_URL` lets an individual script
use an already running server. Otherwise individual scripts default to `http://localhost:8765`.

Emulation checks story flow and rendering faults. A physical headset is still required to evaluate
comfort, text readability, and frame rate on the target device.
