import assert from 'node:assert/strict';
import {sceneAudio} from '../../../src/systems/scene-audio.mjs';
const created=[],fades=[];
const engine={ctx:{currentTime:10},
 loop(name){const a={name,isPlaying:true,parent:{},disconnected:false,onEnded(){this.isPlaying=false;},removeFromParent(){this.parent=null;},disconnect(){this.disconnected=true;},source:{stops:[],stop(at){this.stops.push(at);}}};created.push(a);return a;},
 oneShot(name){return this.loop(name);},
 fade(a,to,seconds){fades.push({a,to,seconds});},
 stopAll(list){for(const a of list)if(a){a.isPlaying=false;a.source.stop(10);a.source.onended=null;a.removeFromParent();}},
};
const chase=sceneAudio(engine),home=engine.loop('homeBgm');
assert.equal(chase.loop('wind'),null,'unstarted scene stays silent');
chase.start();const wind=chase.loop('wind'),lane=chase.loop('sewing'),whistle=chase.oneShot('whistle');
chase.stop();chase.stop();chase.stopAll([lane]);
assert.equal(fades.length,2,'each ambient loop fades once, even through repeated exit cleanup');
assert.deepEqual(wind.source.stops,[10.25]);assert.deepEqual(lane.source.stops,[10.25]);
assert.equal(whistle.isPlaying,false);assert.equal(whistle.disconnected,true);
assert.equal(chase.oneShot('door'),null,'late lane callbacks cannot create sources');
wind.source.onended();lane.source.onended();
assert.equal(wind.parent,null);assert.equal(wind.disconnected,true);assert.equal(wind.isPlaying,false);
assert.equal(home.isPlaying,true,'Home audio is independent');
chase.start();const previous=chase.loop('wind');chase.stop();chase.start();
assert.equal(previous.isPlaying,false,'replay immediately disposes old fade tails');assert.equal(previous.disconnected,true);
const current=chase.loop('wind');assert.equal(created.filter(a=>a.name==='wind'&&a.isPlaying).length,1);
const shot=chase.oneShot('step');shot.source.onended();assert.equal(shot.parent,null);assert.equal(shot.disconnected,true,'completed one-shots release their graph');
chase.stop(0);assert.equal(current.isPlaying,false);
console.log('PASS scene audio: complete ownership, timed fades, idempotent exit, late callback guard, replay disposal, natural-end cleanup and independent Home sounds');
