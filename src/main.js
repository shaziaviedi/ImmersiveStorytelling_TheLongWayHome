// Composes the shared world, scene lifecycle, input systems, and render loop.
// Build the factory first; later scenes warm up while the title and opening story are visible.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { settings, saveSettings } from './config/settings.js';
import { createUI } from './ui/interface.js';

import { AudioEngine } from './systems/audio.js';
import { Interactor } from './systems/interaction.js';
import { Player } from './systems/player.js';
import { Pursuit } from './systems/pursuit.js';
import { XRRig } from './systems/xr.js';

import { makeAtmosphere } from './rendering/atmosphere.js';
import { LightPool } from './rendering/lights.js';
import { makePost } from './rendering/post-processing.js';
import { makeSky } from './rendering/sky.js';

import { CarriedFood } from './systems/carried-food.js';
import { buildMarketContinuity } from './world/market-continuity.js';
import { blendChaseEntry } from './rendering/chase-entry.mjs';
import { fabricLibrary } from './world/fabric-library.js';
import { Hands, BagCtl } from './characters/first-person.js';
import { makePolice, makePerson, poseSit, poseStand, animateWalk } from './characters/people.js';
import { Thread } from './world/builders.js';
import { bagCloth } from './world/textures.js';

import { buildSweatshop } from './scenes/sweatshop.js';
import { buildStreet } from './scenes/street.js';
import { buildNightmare } from './scenes/nightmare.js';
import { buildHome } from './scenes/home.js';
import { buildVoid } from './scenes/void.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const DT_MAX = DEBUG && params.get('dtmax') ? +params.get('dtmax') : 0.05; // Cap physics steps; debug overrides let software-rendered tests advance story time.

// ---------- settings (remembered per browser) ----------
let quality = settings.quality === 'auto' ? 'medium' : settings.quality;
if (params.get('q')) quality = params.get('q');

// ---------- UI ----------
const ui = createUI(settings, () => player.xr);
addEventListener('error', (e) => ui.error('Error: ' + e.message));
addEventListener(
  'unhandledrejection',
  (e) => DEBUG && ui.error('Error: ' + ((e.reason && e.reason.message) || e.reason)),
);

// ---------- renderer ----------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true; // the same page runs in a VR headset
const pixelRatio = () =>
  Math.min(devicePixelRatio, quality === 'high' ? 1.5 : quality === 'medium' ? 1.0 : 0.8);
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight, false);

const scene = new THREE.Scene();
const atmosphere = makeAtmosphere();
scene.background = new THREE.Color(0x0b0907);
scene.fog = new THREE.FogExp2(0x16100b, 0.036);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.1;

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 90);
const titleCam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 90);
const listener = new THREE.AudioListener();
camera.add(listener);
listener.setMasterVolume(settings.volume);
const audio = new AudioEngine(listener);
audio.stopAll =
  audio.stopAll ||
  ((list) =>
    (list || []).forEach((a) => {
      try {
        if (a && a.isPlaying) a.stop();
        if (a && a.parent) a.parent.remove(a);
      } catch (e) {
        /* ignore */
      }
    }));
const player = new Player({ camera, scene, canvas, audio, settings });
const interactor = new Interactor(camera, canvas);
interactor.onUse = () => {
  ui.clearGuidance();
  $('#fhint').classList.add('gone');
  ui.pulse();
  if (audio.ready) audio.oneShot('tap', { volume: 0.35, rate: 0.95 + Math.random() * 0.1 });
}; // every use answers: a ripple and a soft tap
const thread = new Thread(scene);
const hands = new Hands(scene, camera, { skin: 0x7a4c30 });
// ---------- your body's shadow ----------
// You never see your own body (only the floating hands), but your shadow on the ground is a whole child:
// an invisible full body (no colour, no depth) that only casts a shadow. It walks when you walk, sits
// when you sit, and drops out when you lie down. The hands cast no shadow of their own (no doubles).
const shadowBody = makePerson({
  child: true,
  outfit: 'shirt',
  top: 0x7a6a50,
  bottom: 0x3a3a40,
  skin: 0x7a4c30,
  seed: 3,
  scale: 1.3,
});
{
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  shadowBody.traverse((o) => {
    if (o.isMesh) {
      o.material = ghost;
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
  });
  shadowBody.visible = false;
  scene.add(shadowBody);
}
let bodyStride = 0,
  bodySit = false;
function updateShadowBody(dt, show) {
  player.headWorld(head);
  shadowBody.visible = show && (player.xr?head.y>.3:player.eye>.55);
  if (!shadowBody.visible) return;
  const p = player.dolly.position;
  player.headWorld(head); // in a headset you walk around inside your play space: the body follows your head
  shadowBody.position.set(player.xr ? head.x : p.x, player.xr?0:p.y, player.xr ? head.z : p.z);
  shadowBody.rotation.y = player.yaw + Math.PI; // the body faces where you face (not where you look up or down)
  const sit = player.xr?head.y<1.3:player.eye<1.42;
  if (sit) {
    // seated: the head stays where your eyes are, the hips just behind it at seat height
    if (!bodySit) {
      bodySit = true;
    }
    poseSit(shadowBody, Math.max(0.12, player.eye - 0.8));
    shadowBody.position.x += Math.sin(player.yaw) * 0.12;
    shadowBody.position.z += Math.cos(player.yaw) * 0.12;
  } else {
    if (bodySit) {
      bodySit = false;
      poseStand(shadowBody);
    }
    if (player.moving) bodyStride += dt * (player.running ? 11 : 7.5);
    animateWalk(shadowBody, bodyStride, player.moving ? 1 : 0);
  }
}
const lights = new LightPool(scene, 6);

// ---------- shared outdoor light: sun (shadows follow you), sky fill, sky dome ----------
const sun = new THREE.DirectionalLight(0xffc896, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 2;
scene.add(sun, sun.target);
const SUN_OFF = new THREE.Vector3(14, 20, -6); // elevated sun visible above the market rooftops
const hemi = new THREE.HemisphereLight(0xc8a882, 0x3a2a1e, 0.85);
scene.add(hemi);
const sky = makeSky(scene, SUN_OFF);

// the police (they follow you from the market into the nightmare)
const police = [makePolice(0), makePolice(1)];
police.forEach((p) => {
  p.visible = false;
  scene.add(p);
});
const pursuit = new Pursuit(player, police);

let post = null,
  bagCtl = null,
  xrRig = null;
const ctx = {
  scene,
  audio,
  interactor,
  player,
  ui,
  thread,
  hands,
  lights,
  police,
  pursuit,
  camera,
  post: { dream: 0, glow: 0 },
  edition: 'normal',
}; // 'normal' | 'extra'
const ORDER = ['sweatshop', 'street', 'nightmare', 'void', 'home']; // the void (the light) is only visited in the Extra edition
const spaces = []; // filled as they are built
let cur = 0,
  built = 0,
  allBuilt = null;
ctx.refreshColliders = () => {
  const active=spaces[cur];
  player.setCollisionMode(active?.name==='nightmare'&&active.phase!=='collapse');
  player.colliders=active?active.getColliders():[];
  if(active?.name==='nightmare'&&spaces[4])player.colliders=[...player.colliders,...spaces[4].getColliders()];
};

// ---------- build: the factory now, everything else in the background ----------
async function build() {
  const bar = $('#load-bar'),
    msg = $('#load-msg');
  let tPrev = performance.now();
  const step = async (k, text) => {
    if (DEBUG) {
      const n = performance.now();
      console.log('[load]', text, Math.round(n - tPrev) + 'ms');
      tPrev = n;
    }
    bar.style.setProperty('--progress', k);
    msg.textContent = text;
    await new Promise((r) => setTimeout(r, 30));
  };
  await step(0.1, 'Weaving cloth…');
  bagCtl = new BagCtl(camera, bagCloth(), hands);
  ctx.bagCtl = bagCtl;
  ctx.foodItem = new CarriedFood(ctx);bagCtl.foodItem=ctx.foodItem;
  await ctx.foodItem.ready;
  bagCtl.bag.userData.food.clear();
  const fabrics=await fabricLibrary();
  bagCtl.bag.userData.scraps.clear();
  for(let i=0;i<3;i++){const piece=fabrics.piece({width:.09,height:.012,depth:.07,variant:i+1});piece.position.set((i-1)*.035,.12+i*.012,0);bagCtl.bag.userData.scraps.add(piece);}
  await step(0.3, 'Building the workshop…');
  spaces[0] = buildSweatshop(ctx);
  built = 1;
  if (spaces[0].ready) {
    await step(0.55, 'Preparing the workshop…');
    await spaces[0].ready;
  }
  atmosphere.install(scene);
  ctx.refreshColliders();
  xrRig = new XRRig({ renderer, camera, player, interactor, hands, bagCtl, ui });
  XRRig.supported().then((ok) => {
    const b = $('#vr-btn');
    if (b) b.hidden = !ok;
  });
  await step(0.75, 'Lighting…');
  post = makePost(renderer, scene, camera, quality);
  ctx.post = new Proxy(
    {},
    {
      set(_, k, v) {
        post[k] = v;
        return true;
      },
      get(_, k) {
        return post[k];
      },
    },
  );
  applyQuality();
  onResize();
  updateVisibility(true);
  post.setCamera(titleCam);
  spaces[0].cine(titleCam, 0);
  renderer.compile(scene, titleCam);
  // Canvas text in VR must use the same loaded typefaces as the DOM.
  await Promise.all(
    ['400 40px "Gowun Batang"', '400 72px "Spectral"'].map((font) =>
      document.fonts.load(font).catch(() => []),
    ),
  );
  await step(1, 'Ready');
  setTimeout(() => {
    ui.show('loading', false);
    ui.show('title', true);
    setMode('title');
  }, 400);
  allBuilt = buildRest();
}
const idle = (ms = 60) => new Promise((r) => setTimeout(r, ms));
async function buildRest() {
  await idle(900);
  const builders = [buildStreet, buildNightmare, buildVoid, buildHome];
  for (let i = 0; i < builders.length; i++) {
    const sp = builders[i](ctx);
    spaces[i + 1] = sp;
    built = i + 2;
    // Spaces that async-load GLBs (e.g. home) expose `.ready` — wait so assets are in place
    // before the title finishes and the player can jump to that space.
    if (sp.ready) {
      try {
        await sp.ready;
      } catch (e) {
        console.warn('[load] space assets failed', sp.name || i, e);
      }
    }
    if(sp.name==='nightmare')sp.referenceData.continuity=buildMarketContinuity(sp.root,spaces[1]);
    atmosphere.install(sp.root);
    sp.root.visible = false;
    sp.onEnd((next) => {if(sp===spaces[cur])onSpaceEnd(next);});
    if (sp.setQuality) sp.setQuality(quality);
    ctx.refreshColliders();
    await idle(120);
  }
  // compile every space's shaders now (hidden behind whatever is on screen), so walking into a
  // new space never stalls while the GPU compiles
  const vis = spaces.map((s) => s.root.visible);
  spaces.forEach((s) => {
    s.root.visible = true;
  });
  police.forEach((p) => {
    p.visible = true;
  });
  try {
    await renderer.compileAsync(scene, camera);
  } catch (e) {
    renderer.compile(scene, camera);
  }
  spaces.forEach((s, i) => {
    s.root.visible = vis[i];
  });
  updateVisibility(mode === 'title' || mode === 'loading' || mode === 'intro');
  if (DEBUG) console.log('[load] all spaces built');
}

function onSpaceEnd(next) {
  if (next === 'finale') return finale();
  goTo(next);
}
let transitionVersion=0;
async function goTo(name) {
  const version=++transitionVersion;
  ui.clearGuidance();
  const i = ORDER.indexOf(name);
  if(i<0)throw Error(`Unknown scene: ${name}`);
  if (!spaces[i]) {
    await allBuilt;
  }
  if (spaces[i].ready) await spaces[i].ready;
  if(version!==transitionVersion)return false;
  interactor.release();
  // stop what is behind you; the street keeps the factory and the nightmare keeps the street for one
  // more space (their sounds fade out behind you). The light and the home leave everything behind.
  const keepPrev = name === 'street' || name === 'nightmare';
  spaces.forEach((sp, j) => {
    if (sp && j !== i && j <= cur && !(keepPrev && j === i - 1)) sp.stop();
  });
  if (i >= 1) player.bounds = null;
  cur = i;
  spaces[i].start();
  ctx.refreshColliders();
  updateVisibility();
  return true;
}
// only the current space and its neighbours are drawn
ctx.hideSpace = (n) => {
  const sp = spaces[ORDER.indexOf(n)];
  if (sp) sp.root.visible = false;
};
function updateVisibility(title = false) {
  document.body.classList.toggle('in-light', !title && ORDER[cur] === 'void');
  const V = ORDER.indexOf('void'),
    H = ORDER.indexOf('home'),
    N = ORDER.indexOf('nightmare');
  spaces.forEach((sp, i) => {
    if (!sp) return;
    let on = title ? i === 0 : Math.abs(i - cur) <= 1;
    if (!title && cur === V) on = i === V; // the light stands alone
    if (!title && i === V && cur !== V) on = false;
    if (!title && cur === N && i === 1) on = false; // A trimmed static market view replaces the intruding full market.
    if (!title && cur === N && i === H) on = true; // the home's glowing door is seen from the last lane
    if (!title && cur === H && i === N) on = true;
    sp.root.visible = on;
  });
  const marketMemory=spaces[N]?.referenceData?.continuity;
  if(marketMemory)marketMemory.group.visible=!title&&cur===N&&!spaces[1]?.root.visible;
  police.forEach((p) => {
    p.visible = !title && (cur === 1 || cur === 2);
  });
}

// ---------- air & light follow whichever space you're in ----------
const fogTarget = new THREE.Color(),
  tmpC = new THREE.Color(),
  headV = new THREE.Vector3();
const activeSpaces = new Set();
function zoneAt(x) {
  for (let i = spaces.length - 1; i >= 0; i--) if (spaces[i] && x >= spaces[i].zone.minX) return i;
  return 0;
}
function updateAtmosphere(dt, title) {
  player.headWorld(headV);
  const zi = title ? 0 : exploring ? zoneAt(headV.x) : cur;
  const marketMemory=spaces[2]?.referenceData?.continuity;
  if(marketMemory&&!exploring)marketMemory.group.visible=!title&&cur===2&&headV.x<54.25&&headV.z>6.3;
  let a = spaces[zi] ? spaces[zi].atmosphere(headV.x) : spaces[0].atmosphere();
  if(zi===2&&spaces[1])a=blendChaseEntry(spaces[1].atmosphere(40.4,1),a,headV.x);
  // slow, eased blending: moving between spaces never snaps suddenly brighter or darker
  const k = Math.min(1, dt * (title ? 2.5 : 0.9));
  atmosphere.update(dt, elapsed, ORDER[zi], a.doorWarmth || 0,a.marketBlend??1);
  fogTarget.copy(a.fog);
  scene.fog.color.lerp(fogTarget, k);
  scene.background.copy(scene.fog.color);
  scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, a.density, k);
  sun.intensity = THREE.MathUtils.lerp(sun.intensity, a.sun || 0, k);
  hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, a.hemi, k);
  hemi.color.lerp(tmpC.copy(a.hemiSky || new THREE.Color(0xc8a882)), k);
  hemi.groundColor.lerp(tmpC.copy(a.hemiGround || new THREE.Color(0x3a2a1e)), k);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(
    renderer.toneMappingExposure,
    a.exposure || 1.0,
    k * 0.7,
  );
  sky.update(dt, elapsed, a, title ? titleCam.position : headV);
  // the outdoor sun follows you; its shadow map is snapped to whole texels so edges don't crawl
  const tx = 30 / sun.shadow.mapSize.x,
    cx = Math.round(headV.x / tx) * tx,
    cz = Math.round(headV.z / tx) * tx;
  sun.target.position.set(cx, 0, cz);
  sun.position.set(cx + SUN_OFF.x, SUN_OFF.y, cz + SUN_OFF.z);
  sun.shadow.autoUpdate = sun.intensity > 0.02;
  // the factory's own sun (through its window) is only on in the factory
  if (spaces[0] && (title || cur === 0) && !exploring) {
    /* the factory sets it */
  } else if (spaces[0]) spaces[0].sun.intensity = 0;
  if (spaces[0]) spaces[0].sun.shadow.autoUpdate = spaces[0].sun.intensity > 0.02;
  // which spaces may use the light pool
  activeSpaces.clear();
  spaces.forEach((s) => {
    if (s && s.root.visible) activeSpaces.add(s.name);
  });
  lights.update(dt, headV, activeSpaces);
}

async function startJourney(selected=pendingScene||1) {
  pendingScene=0;const journeyVersion=++transitionVersion;
  if(selected>1)await allBuilt;
  if(journeyVersion!==transitionVersion)return false;
  spaces.forEach((sp) => {
    if (sp) {
      sp.stop();
      sp.reset();
    }
  });
  bagCtl.resetContents();
  pursuit.stop();
  thread.set(null);
  ui.thought('');
  ui.subtitle('');
  ui.stamina(null);
  player.canRun = true;
  player.speedScale = 1;
  player.jogAllowed = false;
  player.keys={};player.qHeld=false;player.qHeldXR=false;player.xrPostureLock=false;player.bounds=null;player.noclip=false;
  ctx.carryFear=0;ctx.homeDoorAngle=0;ui.clearGuidance();interactor.release();
  cur=0;
  const target=['sweatshop','street','nightmare','home'][selected-1];
  if(!target)throw Error(`Invalid scene selection: ${selected}`);
  if(selected>1){bagCtl.take();bagCtl.takeK=1;bagCtl.setContents({coins:3,scraps:selected>=3,food:selected>=3});}
  if(!await goTo(target))return false;
  if(selected===2)player.place(21.5,3.9,-Math.PI/2,1.52);
  if(selected===3)spaces[2].sceneStart(false);
  ctx.refreshColliders();updateVisibility();return true;

}
function finale() {
  setMode('end');
  interactor.release();
  ui.fade(true);
  setTimeout(() => {
    player.unlock();
    spaces.forEach((sp) => sp && sp.stop());
    ui.thought('');
    ui.subtitle('');
    ui.label('');
    ui.hint('');
    ui.stamina(null);
    const lids = $('#eyelids');
    if (lids) lids.style.setProperty('--lid', '0');
    ui.show('endcard', true);
    ui.finale(true); // both editions: tomorrow at seven, nothing has changed
    setTimeout(() => {
      if (mode === 'end') ui.fade(false);
    }, 1100); // lift the fade once the black end card is fully up
    post.setCamera(titleCam);
    if (xrRig && xrRig.active) xrRig.showEnd(); // VR: the same lines in the dark; the trigger then leaves VR
  }, 2000);
}

function applyQuality() {
  if (!renderer.xr.isPresenting) renderer.setPixelRatio(pixelRatio());
  if (post) {
    post.setQuality(quality);
    onResize();
  }
  spaces.forEach((s) => s && s.setQuality && s.setQuality(quality));
  sun.shadow.mapSize.setScalar(quality === 'high' ? 2048 : quality === 'medium' ? 1536 : 1024);
  if (sun.shadow.map) {
    sun.shadow.map.dispose();
    sun.shadow.map = null;
  }
  document
    .querySelectorAll('[data-q]')
    .forEach((b) => b.classList.toggle('on', b.dataset.q === settings.quality));
}
function onResize() {
  if (renderer.xr.isPresenting) return; // the headset sets its own size; the page is resized again when VR ends
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = titleCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  titleCam.updateProjectionMatrix();
  if (post) {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    post.setSize(s.x, s.y);
  }
}
addEventListener('resize', onResize);

// ---------- flow ----------
let mode = 'loading'; // loading | title | intro | play | paused | end
function setMode(m) {
  mode = m;
  document.body.classList.toggle('playing', m === 'play' || m === 'paused');
}
setMode('loading');

// edition picker: Normal by default; Extra adds content to the last stage
function edOpen(on) {
  const ed = $('#ed');
  if (!ed) return;
  ed.classList.toggle('open', on);
  ed.querySelector('.ed-btn').setAttribute('aria-expanded', on ? 'true' : 'false');
}
function setEdition(v) {
  ctx.edition = v === 'extra' ? 'extra' : 'normal';
  $('#ed-cur').textContent = ctx.edition === 'extra' ? 'Extra' : 'Normal';
  $('#ed').classList.toggle('extra', ctx.edition === 'extra');
  document.querySelectorAll('#ed-list [data-ed]').forEach((b) => {
    b.classList.toggle('on', b.dataset.ed === ctx.edition);
    b.setAttribute('aria-selected', b.dataset.ed === ctx.edition ? 'true' : 'false');
  });
}
{
  const xb = document.querySelector('#ed-list [data-ed="extra"]');
  if (xb) {
    xb.addEventListener('pointerenter', () => $('#ed').classList.add('hot'));
    xb.addEventListener('pointerleave', () => $('#ed').classList.remove('hot'));
  }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-action]');
  if (!a) {
    edOpen(false);
    return;
  }
  const act = a.dataset.action;
  if (act !== 'edition-open' && act !== 'edition') edOpen(false);
  if (act === 'begin') {
    pendingScene = 0;
    begin();
  }
  if (act === 'scenes') ui.show('scenes', true);
  if (act === 'close-scenes') ui.show('scenes', false);
  if (act === 'scene') {
    ui.show('scenes', false);
    pendingScene = +a.dataset.n;
    begin(true);
  }
  if (act === 'vr') enterVR();
  if (act === 'edition-open') edOpen(!$('#ed').classList.contains('open'));
  if (act === 'edition') {
    setEdition(a.dataset.ed);
    edOpen(false);
  }
  if (act === 'settings') ui.show('settings', true);
  if (act === 'close-settings') ui.show('settings', false);
  if (act === 'resume') resume();
  if (act === 'restart') restart();
  if (act === 'quit') quit();
});
document.querySelectorAll('[data-q]').forEach((b) =>
  b.addEventListener('click', () => {
    settings.quality = b.dataset.q;
    quality = b.dataset.q === 'auto' ? 'medium' : b.dataset.q;
    autoChecked = settings.quality !== 'auto';
    saveSettings();
    applyQuality();
  }),
);
$('#sens').value = settings.sensitivity;
$('#sens').addEventListener('input', (e) => {
  settings.sensitivity = +e.target.value;
  saveSettings();
});
$('#vol').value = settings.volume;
$('#vol').addEventListener('input', (e) => {
  settings.volume = +e.target.value;
  listener.setMasterVolume(settings.volume);
  saveSettings();
});
$('#hints').checked = settings.hints;
$('#hints').addEventListener('change', (e) => {
  settings.hints = e.target.checked;
  saveSettings();
});
$('#vr-seated-alternative').checked=settings.vrSeatedAlternative;
$('#vr-seated-alternative').addEventListener('change',e=>{settings.vrSeatedAlternative=e.target.checked;saveSettings();});

async function begin(direct=false) {
  if (mode !== 'title') return;
  if(direct){
    const selected=pendingScene||1,launchId=ui.state.prologueId;pendingScene=0;
    setMode('loading');ui.show('title',false);ui.fade(true);player.lock();
    await audio.init();if(mode!=='loading'||launchId!==ui.state.prologueId)return;
    if(!await startJourney(selected))return;post.setCamera(camera);setMode('play');playTime=0;ui.fade(false);return;
  }
  ui.clearPrologue();
  ui.show('title', false);
  ui.show('intro', true);
  setMode('intro');
  const clickEl = $('#pro-click');
  clickEl.textContent = 'Preparing sound…';
  // Story lines fade in like the end card while audio warms up
  const cueAt = ui.prologue();
  const introId=ui.state.prologueId;
  const sound = audio.init().catch(() => {
    /* placeholders if decode fails */
  });
  await Promise.all([sound, new Promise((r) => setTimeout(r, cueAt))]);
  if (mode !== 'intro'||ui.state.prologueId!==introId) return;
  clickEl.textContent = 'Click to begin.';
  clickEl.classList.add('on');
  $('#intro').classList.add('ready');
  $('#intro').removeEventListener('click',sitDown);
  $('#intro').addEventListener('click', sitDown, { once: true });
}
let vrStarting = false;
async function enterVR() {
  if (mode !== 'title' || !xrRig || vrStarting) return;
  vrStarting = true;
  // ask for the headset first, straight from the click (a browser only opens it from a fresh gesture);
  // the sound starts loading at the same moment and the story waits for it in the dark
  const sound = audio.init();
  try {
    await xrRig.enter(
      () => {
        player.xr = true;
        ui.clearPrologue();
        ui.show('title', false);
        ui.show('intro', true);
        ui.fade(true);
        setMode('intro');
        if (quality === 'high') {
          quality = 'medium';
          applyQuality();
        } // headsets play at Medium
        sound
          .catch(() => {
            /* placeholders */
          })
          .then(() => {
            if (!xrRig.active || mode !== 'intro') return;
            // Same prologue lines on the VR board; trigger continues into the seat
            const cueAt = ui.prologue();
            const introId=ui.state.prologueId;
            $('#pro-click').textContent = 'Pull the trigger to begin.';
            setTimeout(() => {
              if (mode === 'intro'&&ui.state.prologueId===introId&&!ui.state.introExit) $('#pro-click').classList.add('on');
            }, cueAt);
            xrRig.showPrologue(async () => {
              if (!xrRig.active || mode !== 'intro') return;
              if(!await ui.dismissPrologue()||!xrRig.active||mode!=='intro')return;
              xrRig.finishPrologue();
              ui.show('intro', false);
              ui.clearPrologue();
              if(!await startJourney())return;
              post.setCamera(camera);
              setMode('play');
              playTime = 0;
              autoChecked = true;
              setTimeout(() => ui.fade(false), 600);
            });
          });
      },
      () => {
        player.xr = false;
        vrStarting = false;
        renderer.setPixelRatio(pixelRatio());
        onResize();
        if (mode === 'end') return; // the end card stays on the page
        ui.fade(false);
        ui.show('intro', false);
        ui.clearPrologue();
        if (mode !== 'title') quit();
      },
    );
  } catch (e) {
    vrStarting = false;
    ui.error('Could not start VR: ' + e.message);
  }
}
async function sitDown() {
  if(mode!=='intro'||ui.state.introExit)return;
  player.lock(); // retain the click's user activation while the title finishes fading
  if(!await ui.dismissPrologue()||mode!=='intro')return;
  ui.fade(true);
  ui.show('intro', false);
  ui.clearPrologue();
  player.lock();
  if(!await startJourney())return;
  post.setCamera(camera);
  setMode('play');
  playTime = 0;
  setTimeout(() => ui.fade(false), 1500);
}
// Scene numbers are menu identifiers, independent of the internal Extra-only void slot.
let pendingScene = 0;
let pausedAt = 0;
function pause() {
  if (mode !== 'play') return;
  interactor.release();
  setMode('paused');
  ui.show('pause', true);
  ui.hint('');
  pausedAt = performance.now();
}
function resume() {
  if (mode !== 'paused') return;
  ui.show('pause', false);
  setMode('play');
  player.lock();
  // a browser may refuse the mouse lock right after Esc; then the next click on the scene takes it
  setTimeout(() => {
    if (mode === 'play' && !player.locked && !player.xr) ui.hint('Click to look around', 3);
  }, 400);
}
player.onPauseRequest = pause;
canvas.addEventListener('click', () => {
  if (mode === 'play' && !player.locked && !player.xr) player.lock();
});
function restart() {
  const restartVersion=++transitionVersion;
  ui.show('pause', false);
  ui.show('endcard', false);
  ui.fade(true);
  player.lock();
  if (exploring) setExplore(false);
  setTimeout(async () => {
    if(restartVersion!==transitionVersion||!await startJourney(1))return;
    post.setCamera(camera);
    setMode('play');
    ui.fade(false);
  }, 700);
}
function quit() {
  ++transitionVersion;pendingScene=0;
  ui.show('pause', false);
  ui.show('endcard', false);
  ui.show('intro', false);
  ui.clearPrologue();
  if (exploring) setExplore(false);
  if (xrRig && xrRig.active) {
    const x = xrRig;
    setTimeout(() => x.exit(), 0);
  }
  spaces.forEach((sp) => {
    if (sp) {
      sp.stop();
      sp.reset();
    }
  });
  pursuit.stop();
  bagCtl.resetContents();
  thread.set(null);
  hands.hide();
  player.unlock();
  post.setCamera(titleCam);
  ui.thought('');
  ui.subtitle('');
  ui.hint('');
  ui.label('');
  ui.stamina(null);
  cur = 0;
  updateVisibility(true);
  setMode('title');
  ui.show('title', true);
}

// ---------- explore mode (P): walk anywhere through walls, no story; 1–4 jump between spaces ----------
let exploring = false,
  saved = null;
const JUMPS = [
  [-1.5, 3.2, -1.9],
  [23, 4, -2.0],
  [41.5, 8.3, -Math.PI / 2],
  [83.5, 12.7, -Math.PI / 2],
];
function setExplore(on) {
  if (on === exploring || (on && (mode !== 'play' || player.xr))) return;
  exploring = on;
  document.body.classList.toggle('exploring', on);
  if (on) {
    saved = {
      pos: player.dolly.position.clone(),
      yaw: player.yaw,
      pitch: player.pitch,
      eye: player.eye,
      canMove: player.canMove,
      bounds: player.bounds,
    };
    player.noclip = true;
    player.canMove = true;
    player.eye = 1.52;
    thread.visible = false;
    spaces.forEach((sp) => {
      if (sp) sp.root.visible = true;
    });
    if(spaces[2]?.referenceData?.continuity)spaces[2].referenceData.continuity.group.visible=false;
    ui.hint('');
    ui.thought('');
    hands.hide(); // free hands while you wander
  } else {
    player.noclip = false;
    player.dolly.position.copy(saved.pos);
    player.yaw = saved.yaw;
    player.pitch = saved.pitch;
    player.eye = saved.eye;
    player.canMove = saved.canMove;
    player.bounds = saved.bounds;
    thread.visible = true;
    updateVisibility();
  }
}
let controlsSeen = false;
addEventListener('keydown', (e) => {
  // Esc: pause; Esc again: back to the game (the first Esc also releases the mouse, which pauses too)
  if (e.code === 'Escape' && !e.repeat) {
    if (mode === 'play' && !player.xr) pause();
    else if ($('#settings').classList.contains('show')) ui.show('settings', false);
    else if ($('#scenes').classList.contains('show')) ui.show('scenes', false);
    else if (mode === 'paused' && performance.now() - pausedAt > 250) resume();
  }
  if (e.code === 'KeyF' && (mode === 'play' || mode === 'paused')) {
    const el = $('#controls'),
      show = !el.classList.contains('on');
    if (show) controlsSeen = true;
    else if (controlsSeen) $('#fhint').classList.add('gone');
    el.classList.toggle('on', show);
  }
  if (e.code === 'KeyP' && built >= 5) setExplore(!exploring);
  if (exploring) {
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (n >= 0) {
      const [x, z, yaw] = JUMPS[n];
      player.place(x, z, yaw, 1.52);
    }
  }
  if (DEBUG && e.code === 'KeyN' && spaces[cur]) spaces[cur].skip();
});

// ---------- auto quality: watch the frame rate in the first seconds of play ----------
let autoChecked = settings.quality !== 'auto' || !!params.get('q'),
  playTime = 0,
  fpsAcc = 0,
  fpsN = 0;
function autoQuality(dt) {
  if (autoChecked || mode !== 'play') return;
  playTime += dt;
  if (playTime < 3) return;
  fpsAcc += dt;
  fpsN++;
  if (playTime > 7) {
    const fps = fpsN / fpsAcc;
    fpsAcc = 0;
    fpsN = 0;
    playTime = 3;
    if (fps < 40 && quality !== 'low') {
      quality = quality === 'high' ? 'medium' : 'low';
      applyQuality();
    } else if (fps > 75 && quality === 'medium') {
      quality = 'high';
      applyQuality();
      autoChecked = true;
    } else autoChecked = true;
  }
}

// ---------- loop ----------
const clock = new THREE.Clock();
let elapsed = 0;
const fwd = new THREE.Vector3(),
  head = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  ui.presentationFrame();
  const dt = Math.min(clock.getDelta(), DT_MAX);
  elapsed += dt;
  if (!spaces[0] || !post) return;
  const playing = mode === 'play';
  const inXR = renderer.xr.isPresenting;
  if(playing||(inXR&&spaces[cur]?.name==='nightmare'))ctx.refreshColliders();
  if(inXR){
    // WebXRManager has sampled this frame; read it before gameplay or collision.
    player.dolly.updateWorldMatrix(true,true);renderer.xr.updateCamera(camera);
  }
  if (inXR && xrRig.blurred) {
    ctx.xrInput=null;
    if(spaces[cur]?.suspendXR)spaces[cur].suspendXR();
    try {
      xrRig.update(dt);
      if(!exploring)player.constrainTrackedBody(dt);
    } catch (e) {
      /* see below */
    }
    renderer.render(scene, camera);
    return;
  } // headset menu open: the story waits
  if (inXR) {
    const physicalTask=(cur===0&&['pick','placing','push'].includes(spaces[0].phase))||(cur===1&&['sitting','begging','standUp'].includes(spaces[1].phase));
    // a VR-only fault must never freeze the headset: report it once and carry on
    try {
      player.xrManipulating=playing&&physicalTask;
      xrRig.update(dt);
      if(!exploring)player.constrainTrackedBody(dt);
      ctx.xrInput=xrRig.interactionPose();
    } catch (e) {
      ctx.xrInput=null;
      if (!xrRig.faulted) {
        xrRig.faulted = true;
        console.error('[vr]', e);
      }
    }
    // Shared tracked poses are sampled before scene updates. Grips still close the eyes at Home.
    const st = xrRig.state,
      tr = Math.max(st[0].trigger, st[1].trigger),
      sq = Math.min(st[0].squeeze, st[1].squeeze);
    ctx.xrTrigger = tr > 0.5;
    player.qHeldXR = !physicalTask&&Math.max(st[0].squeeze, st[1].squeeze) > 0.6;
    if (spaces[4]) spaces[4].setXRClose(sq > 0.6);
  } else {
    ctx.xrInput=null;
    player.qHeldXR = false;
    ctx.xrTrigger = false;
  }
  spaces.forEach((sp, i) => sp && sp.update(dt, elapsed, playing && !exploring && i === cur));
  if (playing) {
    ctx.refreshColliders();
    player.update(dt);
    if(player.moving)ui.observeAction('walk');
    const h = interactor.update();
    ui.label(h && !inXR && !interactor.pressed ? h.label : '');
    player.headWorld(head);
    player.forward(fwd);
    thread.update(dt, elapsed, head, fwd);
    bagCtl.update(
      dt,
      elapsed,
      (bagCtl.hugMode ? !!player.keys.KeyR : player.qHeld) || (inXR && player.qHeldXR),
      player.moving,
    ); // Extra hide uses R (Q stays 'look in the bag')
    ui.stamina(cur === 2 && spaces[2] ? spaces[2].stamina : null);
    autoQuality(dt);
  } else thread.update(dt, elapsed, head, fwd);
  if(ctx.foodItem)ctx.foodItem.update();
  hands.update(dt);
  updateShadowBody(dt, mode === 'play' || mode === 'paused');
  const title = mode === 'title' || mode === 'intro' || mode === 'end' || mode === 'loading';
  if (title) spaces[0].cine(titleCam, elapsed);
  updateAtmosphere(dt, title);
  if (inXR)
    renderer.render(scene, camera); // no screen-space effects in a headset: the lighting carries the look
  else post.render(elapsed);

});

// one-frame render statistics (draw calls and triangles across every pass)
function stats() {
  renderer.info.autoReset = false;
  renderer.info.reset();
  post.render(elapsed);
  const r = {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    programs: renderer.info.programs.length,
    quality,
  };
  renderer.info.autoReset = true;
  return r;
}
if (DEBUG)
  window.__tlwh = {
    stats,
    get world() {
      return spaces[cur];
    },
    spaces,
    goTo,
    startScene:async n=>{if(!await startJourney(n))return false;post.setCamera(camera);setMode('play');ui.show('title',false);ui.show('intro',false);ui.clearPrologue();ui.fade(false);},
    get cur() {
      return cur;
    },
    get built() {
      return built;
    },
    player,
    camera,
    scene,
    renderer,
    ui,
    interactor,
    begin,
    sitDown,
    get mode() {
      return mode;
    },
    setMode,
    ctx,
    get post() {
      return post;
    },
    audio,
    lights,
    pursuit,
    setExplore,
    get bagCtl() {
      return bagCtl;
    },
    hands,
    shadowBody,
    get xrRig() {
      return xrRig;
    },
  };
build()
  .then(() => {
    spaces[0].onEnd((next) => {if(cur===0)onSpaceEnd(next);});
  })
  .catch((e) => ui.error('Could not build the scene: ' + e.message + '\n' + e.stack));
