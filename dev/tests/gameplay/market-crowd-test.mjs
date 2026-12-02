import assert from 'node:assert/strict';
import {Group} from 'three';
import {marketNavigation} from '../../../src/world/market-navigation.mjs';
import {MarketCrowd} from '../../../src/systems/market-crowd.mjs';
export function exerciseCrowd(nav,seconds=600){
 const walkers=Array.from({length:14},(_,i)=>{const w=new Group();w.userData.idle=i>=12;w.position.set(i===12?38:38.7,0,i===12?-.4:.3);return w;});
 const motor=new MarketCrowd(walkers,nav),player={x:31,z:4};let minimum=Infinity,nearMax=0,violations=0;const starts=walkers.map(w=>w.position.clone());const motion=walkers.map(w=>({anchor:w.position.clone(),time:0}));let longestPocket=0;
 for(let k=0;k<seconds*10;k++){
  // A moving and stationary player disrupts different parts of the square.
  if(k===seconds*3){player.x=34;player.z=7;}
  if(k===seconds*6){player.x=25;player.z=3;}
  motor.update(.1,player);
  for(const [i,w]of walkers.entries())if(!w.userData.idle){const m=motion[i];if(w.position.distanceTo(m.anchor)>.5){m.anchor.copy(w.position);m.time=0;}else m.time+=.1;longestPocket=Math.max(longestPocket,m.time);}
  let near=0;for(let i=0;i<walkers.length;i++){const p=walkers[i].position;assert.ok(nav.clear(p.x,p.z),'all bodies stay clear of solids and reservations');if(Math.hypot(p.x-player.x,p.z-player.z)<1.6)near++;
   for(let j=0;j<i;j++){const q=walkers[j].position,d=Math.hypot(p.x-q.x,p.z-q.z);minimum=Math.min(minimum,d);if(d<.579)violations++;}
  }nearMax=Math.max(nearMax,near);
 }
 assert.equal(violations,0,'pedestrian bodies never overlap');
 assert.ok(longestPocket<20,'no prolonged stationary or jitter loop: '+longestPocket);
 const movers=walkers.filter(w=>!w.userData.idle),cycles=movers.map(w=>w.userData.cycles),travel=movers.map(w=>w.userData.distance);
 assert.ok(Math.min(...cycles)>=3,JSON.stringify({cycles,travel}));assert.ok(Math.min(...travel)>50);
 assert.ok(nearMax<=7,'no large stationary queue around the player '+JSON.stringify({nearMax,cycles,travel}));
 assert.equal(new Set(movers.map(w=>JSON.stringify(w.userData.path))).size,12);
 assert.ok(Math.max(...movers.map(w=>w.userData.v))-Math.min(...movers.map(w=>w.userData.v))>.2);
 return{minimum,nearMax,longestPocket,cycles,travel,plans:motor.plans,starts:starts.map(p=>p.toArray())};
}
if(process.argv[1]===new URL(import.meta.url).pathname){const nav=marketNavigation([{minX:28,maxX:32,minZ:2,maxZ:7,source:'stall'},{minX:33,maxX:35,minZ:8,maxZ:10,source:'seller'}]);console.log('PASS ten-minute crowd circulation, distinct routes, separation, player avoidance and complete cycles',exerciseCrowd(nav));}
