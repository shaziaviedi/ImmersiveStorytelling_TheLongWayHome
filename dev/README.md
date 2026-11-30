# Development checks

Run commands from the repository root. `tools/test.mjs` is the stable browser test entry point: it builds, serves an isolated site, runs selected suites, and closes the server. Screenshots go to the system temporary directory's `tlwh-tests/` folder.

- `tests/assets/`: imported environments, materials, source alignment and asset-driven interactions.
- `tests/characters/`: rigged character integration and rendered source previews.
- `tests/gameplay/`: scene selection, story continuity, routes, collision, crowd movement and interaction logic. Some suites run the same scenario in desktop and XR modes.
- `tests/presentation/`: typography, atmosphere, UI and ending timeline logic.
- `tests/xr/`: dedicated emulated headset and controller scenarios, plus tracking calibration logic.
- `helpers/`: shared browser setup, emulated controller operations and XR runtime loading.
- `fixtures/`: source model/layout baselines used to verify imports and compression.
- `previews/`: manual visual experiments and their browser entry modules. These are not production entry points or automatically executed tests.

Useful commands:

- `npm run test:logic`: no browser or server; sewing/begging, tracked placement/height, collision/capture, navigation/crowd and ending timing.
- `npm run test:models`: all runtime GLBs, textures, topology and transforms.
- `npm run test:spawn:ending`: new-game/direct-menu XR spawn and Home meal-to-ending sequences in XR emulation and desktop, including stalled desktop opacity.
- `npm run test:characters`: rig, texture, foot grounding and narrative callbacks.
- `npm run test:market:crowd`: repeated walking circuits and market fixture checks.
- `npm test`: logic, models, and the established browser regression suites.

Existing npm commands and named `tools/test.mjs` suites remain the preferred interface. Individual scripts need `TLWH_TEST_URL` pointing to a running build. Emulation does not verify physical Meta Quest comfort, tracking or GPU performance.
