import { SCENE_ASSETS, CHARACTER_ASSETS, MOVING_CHARACTER_ASSETS } from '../src/config/scene-assets.mjs';
// Inputs retain their original preparation/archive paths. Outputs use scene folders.
export const models = [
  { input: 'public/models/factory/factory.glb', output: 'public/'+SCENE_ASSETS.scene1.environment },
  { input: 'public/models/market/market.gltf', output: 'public/'+SCENE_ASSETS.scene2.environment },
  { input: 'public/models/scene3/Scene 3.glb', output: 'public/'+SCENE_ASSETS.scene3.environment },
  { input: 'public/models/home/unity-home.gltf', output: 'public/'+SCENE_ASSETS.scene4.environment },
  { input: 'public/models/home/front_doors_pack.glb', output: 'public/'+SCENE_ASSETS.scene4.door },
  { input: 'public/models/home/thali.glb', output: 'public/'+SCENE_ASSETS.scene4.food },
  ...Object.values(CHARACTER_ASSETS).map(asset=>({input:'public/'+asset,preserveTinyTransforms:true,output:'public/'+asset})),
  ...Object.values(MOVING_CHARACTER_ASSETS).map(asset=>({input:'public/'+asset,preserveTinyTransforms:true,output:'public/'+asset})),
];
const characterBackups = {
  ['public/'+CHARACTER_ASSETS.vendor]: '_raw_assets/characters/source/kurta-original.glb',
  ['public/'+CHARACTER_ASSETS.mother]: '_raw_assets/characters/converted/mother.glb',
  ['public/'+CHARACTER_ASSETS.brother]: '_raw_assets/characters/converted/brother.glb',
  ...Object.fromEntries(Object.values(MOVING_CHARACTER_ASSETS).map(asset=>['public/'+asset,'_raw_assets/characters/derived/'+asset.split('/').at(-1).replace('.glb','-walk.glb')])),
};
export const backupPath = file => characterBackups[file] || '_raw_assets/'+file;
