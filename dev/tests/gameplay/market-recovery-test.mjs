import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {marketNavigation} from '../../../src/world/market-navigation.mjs';
import {Pursuit} from '../../../src/systems/pursuit.js';
import {intersectsBody} from '../../../src/systems/collision.mjs';
import {MarketCrowd} from '../../../src/systems/market-crowd.mjs';
const boxes=[{minX:2,maxX:3,minZ:-1,maxZ:1}],nav=marketNavigation(boxes,{minX:-1,maxX:7,minZ:-3,maxZ:3,radius:.42}),body=new Vector3(5,1.52,0),officer=new Group(),player={sceneCollision:false,collisionPosition:o=>o.copy(body)},pursuit=new Pursuit(player,[officer]);
pursuit.start();let moved=0;
for(let i=0;i<2000;i++){const old=officer.position.clone();pursuit.update(.02,{navigation:nav,colliders:boxes,radius:.42});assert.equal(intersectsBody(officer.position,boxes,.419),false);assert.ok(nav.clear(officer.position.x,officer.position.z));const d=officer.position.distanceTo(old);assert.ok(d<.06);moved+=d;if(officer.position.distanceTo(new Vector3(5,0,0))<.1)break;}
assert.ok(officer.position.distanceTo(new Vector3(5,0,0))<.2,'market police route around stall without enabling player chase collision');assert.ok(moved>5.5,'followed a detour');
const corner=nav.route({x:1.55,z:1.48},{x:3.6,z:0});for(let i=1;i<corner.length;i++)assert.ok(nav.segment(corner[i-1],corner[i]));assert.ok(nav.segment({x:1.55,z:1.48},corner[1]));
const crowdNav=marketNavigation([],{minX:22,maxX:40,minZ:-2,maxZ:10}),a=new Group(),crowd=new MarketCrowd([a],crowdNav),police=new Group();police.position.copy(a.position);police.position.x+=.15;let escaped=false;
for(let i=0;i<400;i++){crowd.update(.025,{x:0,z:0},[police]);assert.ok(crowdNav.clear(a.position.x,a.position.z));if(a.position.distanceTo(police.position)>.73)escaped=true;}
assert.ok(escaped,'recover initial overlap with external police instead of locking every candidate');
// An impossible stale destination must recover through the current connected map.
a.userData.path=[{x:a.position.x,z:a.position.z},{x:100,z:100}];a.userData.seg=1;a.userData.wait=0;
for(let i=0;i<500;i++)crowd.update(.025,{x:0,z:0},[police]);assert.ok(a.userData.path.every(p=>crowdNav.clear(p.x,p.z)),'stale inaccessible goal recovered');
console.log('PASS market police detour with player collision disabled, body sweeps, connected corner projection, external-body overlap escape and stale-goal recovery');
