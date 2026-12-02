import { spawn } from 'node:child_process';
import { context } from 'esbuild';
import { buildOptions } from './build-options.mjs';
import { readCompleteFile } from './read-complete-file.mjs';

const suites = {
  'market-idle-details': [['dev/tests/gameplay/market-idle-detail-test.mjs'],['dev/tests/gameplay/market-idle-detail-test.mjs','vr']],
  'home-transition': [['dev/tests/gameplay/scene-audio-test.mjs'],['dev/tests/gameplay/home-transition-test.mjs']],
  'home-transition-vr': [['dev/tests/gameplay/home-transition-test.mjs','vr']],
  'begging-short': [['dev/tests/xr/physical-vr-test.mjs','begging-only','short']],
  begging: [['dev/tests/gameplay/physical-actions-test.mjs'],['dev/tests/xr/physical-vr-test.mjs','begging-only']],
  'market-stationary': [['dev/tests/gameplay/market-recovery-test.mjs'],['dev/tests/gameplay/market-stationary-test.mjs']],
  'market-police-assets': [['dev/tests/characters/market-police-assets-test.mjs']],
  'moving-preview': [['dev/tests/characters/moving-preview-test.mjs']],
  'chase-corners': [['dev/tests/gameplay/chase-corner-walls-test.mjs']],
  'spawn-ending': [['dev/tests/presentation/ending-timing-test.mjs'],['dev/tests/gameplay/spawn-ending-test.mjs','vr'],['dev/tests/gameplay/spawn-ending-test.mjs']],
  characters: [['dev/tests/characters/character-integration-test.mjs']],
  'character-preview': [['dev/tests/characters/character-preview-test.mjs']],
  'market-crowd-vr': [['dev/tests/gameplay/market-crowd-browser-test.mjs','vr']],
  'market-crowd': [['dev/tests/gameplay/market-crowd-test.mjs'],['dev/tests/gameplay/market-crowd-browser-test.mjs']],
  'height-sewing': [['dev/tests/xr/xr-height-test.mjs'],['dev/tests/gameplay/physical-actions-test.mjs'],['dev/tests/xr/height-sewing-vr-test.mjs']],
  'home-entry': [['dev/tests/gameplay/home-entry-test.mjs']],
  'home-entry-vr': [['dev/tests/gameplay/home-entry-test.mjs','vr']],
  'chase-collision': [['dev/tests/gameplay/collision-pursuit-test.mjs'],['dev/tests/gameplay/chase-collision-test.mjs']],
  'chase-collision-vr': [['dev/tests/gameplay/chase-collision-test.mjs','vr']],
  'chase-escape-vr': [['dev/tests/xr/chase-navigation-vr-test.mjs','live']],
  'city-boundaries': [['dev/tests/gameplay/city-boundaries-test.mjs']],
  'market-fixes': [['dev/tests/gameplay/market-navigation-test.mjs'],['dev/tests/gameplay/market-corrections-test.mjs']],
  story: [['dev/tests/gameplay/story-regression-test.mjs']],
  selection: [['dev/tests/gameplay/scene-selection-test.mjs']],
  'chase-navigation-vr': [['dev/tests/xr/chase-navigation-vr-test.mjs']],
  'chase-route': [['dev/tests/gameplay/chase-route-test.mjs']],
  continuity: [['dev/tests/gameplay/continuity-test.mjs']],
  'continuity-vr': [['dev/tests/xr/continuity-vr-test.mjs']],
  presentation: [['dev/tests/presentation/presentation-test.mjs']],
  'presentation-vr': [['dev/tests/xr/presentation-vr-test.mjs']],
  physical: [['dev/tests/gameplay/physical-actions-test.mjs'],['dev/tests/xr/physical-vr-test.mjs']],
  ui: [['dev/tests/presentation/ui-test.mjs']],
  factory: [['dev/tests/assets/factory-assets-test.mjs']],
  home: [['dev/tests/assets/home-assets-test.mjs']],
  street: [['dev/tests/assets/street-assets-test.mjs']],
  chase: [['dev/tests/assets/chase-assets-test.mjs']],
  'home-vr': [['dev/tests/xr/home-vr-test.mjs']],
  atmosphere: [['dev/tests/presentation/atmosphere-test.mjs']],
  'vr-extra': [['dev/tests/xr/vr-test.mjs', 'extra']],
  'vr-quit': [['dev/tests/xr/vr-quit-test.mjs']],
  vr: [['dev/tests/xr/vr-test.mjs', 'normal'], ['dev/tests/xr/vr-test.mjs', 'extra'], ['dev/tests/xr/vr-quit-test.mjs']],
};
const selected = process.argv.slice(2);
if (!selected.length || selected.some((name) => !suites[name])) {
  throw new Error('Choose a test suite: ' + Object.keys(suites).join(', ') + '.');
}

// Tests share a freshly built site on an isolated local port; no manually started server is needed.
const ctx = await context(buildOptions);
try {
  const { port } = await ctx.serve({ servedir: 'public', host: '127.0.0.1', port: 0 });
  const env = { ...process.env, TLWH_TEST_URL: `http://127.0.0.1:${port}` };
  for (const suite of selected) {
    for (const args of suites[suite]) {
      await readCompleteFile(new URL('../'+args[0],import.meta.url));
      const code = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, args, { env, stdio: 'inherit' });
        child.once('error', reject);
        child.once('exit', (code, signal) => resolve(signal ? 1 : code));
      });
      if (code !== 0) {
        process.exitCode = code || 1;
        break;
      }
    }
    if (process.exitCode) break;
  }
} finally {
  await ctx.dispose();
}
