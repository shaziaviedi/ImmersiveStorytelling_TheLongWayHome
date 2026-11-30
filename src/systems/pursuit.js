// Pursuers follow the resolved player's breadcrumbs through the established route.
import * as THREE from 'three';
import {sweepBody,clearSegment} from './collision.mjs';
const h=new THREE.Vector3();
export class Pursuit {
 constructor(player,figures){this.player=player;this.figs=figures;this.trail=[];this.speed=2.6;this.active=false;this.clock=0;this.idx=figures.map(()=>0);this.previousBody=null;this.captureDistance=Infinity;this.teleportVersion=-1;this.routes=new Map();}
 body(){return this.player.collisionPosition?this.player.collisionPosition(h):this.player.headWorld(h);}
 start(){const p=this.body();this.trail=[new THREE.Vector3(p.x,0,p.z)];this.active=true;this.clock=0;this.previousBody=null;this.captureDistance=Infinity;this.idx=this.figs.map(()=>0);this.routes.clear();this.figs.forEach(f=>f.visible=true);}
 rewind(gap){
  const body=this.body(),p=new THREE.Vector3(body.x,0,body.z);
  if(!this.trail.length)this.trail.push(p.clone());
  // Keep only the route up to the checkpoint's closest point, not a stale future loop.
  let best=Infinity,index=0,projection=this.trail[0].clone();
  for(let i=0;i<this.trail.length;i++){const a=this.trail[i],b=this.trail[i+1]||a,delta=b.clone().sub(a),t=delta.lengthSq()?THREE.MathUtils.clamp(p.clone().sub(a).dot(delta)/delta.lengthSq(),0,1):0,q=a.clone().addScaledVector(delta,t),distance=q.distanceToSquared(p);if(distance<best){best=distance;index=i;projection=q;}}
  this.trail=this.trail.slice(0,index+1);if(this.trail.at(-1).distanceTo(projection)>.001)this.trail.push(projection);if(this.trail.at(-1).distanceTo(p)>.001)this.trail.push(p);
  this.figs.forEach((f,k)=>{let remaining=gap+k*.65,i=this.trail.length-1,point=this.trail[0].clone();
   for(;i>0;i--){const a=this.trail[i],b=this.trail[i-1],length=a.distanceTo(b);if(remaining<=length){point=a.clone().lerp(b,remaining/Math.max(length,1e-9));break;}remaining-=length;}
   f.position.copy(point);this.idx[k]=Math.max(0,i-1);f.userData.walk=0;
  });
  this.previousBody=p.clone();this.teleportVersion=this.player.teleportVersion;this.captureDistance=Infinity;
 }
 stop(){this.active=false;this.captureDistance=Infinity;this.routes.clear();}
 clear(){this.stop();this.trail=[];this.idx=this.figs.map(()=>0);this.previousBody=null;this.clock=0;this.teleportVersion=-1;this.figs.forEach(f=>{f.visible=false;f.userData.walk=0;});}
 canCapture(reach=.9){return this.active&&this.captureDistance<reach;}
 update(dt,options={}){
  const body=this.body(),current=new THREE.Vector3(body.x,0,body.z),last=this.trail.at(-1);
  if(!last||last.distanceTo(current)>.08)this.trail.push(current.clone());
  if(this.trail.length>4000){this.trail.splice(0,1000);this.idx=this.idx.map(i=>Math.max(0,i-1000));}
  const oldBody=this.previousBody&&this.teleportVersion===this.player.teleportVersion?this.previousBody:current;
  // Rising dream gates close behind the player; retain their existing pursuer
  // pass-through behavior, but include them in the capture line-of-sight check.
  const boxes=options.colliders||(this.player.sceneCollision?(this.player.colliders||[]):[]),structural=boxes.filter(b=>b.source!=='nightmare-scripted-gate'),nav=options.navigation;
  let nearest=99;this.captureDistance=Infinity;this.clock+=dt;
  this.figs.forEach((f,k)=>{
   if(!this.active){f.userData.walk=Math.max(0,(f.userData.walk||0)-dt*3);return;}
   const old=f.position.clone(),wobble=.82+.18*Math.sin(this.clock*1.7+k*2.1)*Math.sin(this.clock*.6+k);
   let step=this.speed*(1-k*.08)*wobble*dt,iterations=0;
   while(step>1e-7&&iterations++<this.trail.length+(nav?8:2)){const hasNext=!nav&&this.idx[k]+1<this.trail.length,destination=hasNext?this.trail[this.idx[k]+1]:current;
    let target=destination,goal=destination;
    if(nav){
     goal=nav.clear(destination.x,destination.z)?destination:nav.project(destination);
     if(nav.segment(f.position,goal))this.routes.delete(f);
     else{let cache=this.routes.get(f);if(!cache||cache.nav!==nav||Math.hypot(cache.goal.x-goal.x,cache.goal.z-goal.z)>.15){cache={nav,goal:{x:goal.x,z:goal.z},path:nav.route(f.position,goal),index:0};this.routes.set(f,cache);}
      while(cache.index<cache.path.length-1&&Math.hypot(cache.path[cache.index].x-f.position.x,cache.path[cache.index].z-f.position.z)<.02)cache.index++;
      target=cache.path[cache.index];goal=cache.goal;
     }
    }
    const dx=target.x-f.position.x,dz=target.z-f.position.z,d=Math.hypot(dx,dz),amount=Math.min(d,step);
    if(d<1e-7){if(hasNext){this.idx[k]++;continue;}break;}
    const bodies=(options.bodies||[]).filter(o=>o!==f&&o.visible!==false).map(o=>({minX:o.position.x-.3,maxX:o.position.x+.3,minZ:o.position.z-.3,maxZ:o.position.z+.3}));
    let next=sweepBody(f.position,{x:dx/d*amount,z:dz/d*amount},bodies.length?[...structural,...bodies]:structural,options.radius??.22);
    if(nav&&!nav.clear(next.x,next.z))next={x:f.position.x,z:f.position.z};
    const travelled=Math.hypot(next.x-f.position.x,next.z-f.position.z);f.position.x=next.x;f.position.z=next.z;step-=amount;
    if(Math.hypot(goal.x-next.x,goal.z-next.z)<.005&&hasNext){this.idx[k]++;this.routes.delete(f);}else if(travelled<1e-6||d>amount)break;
   }
   const dx=current.x-f.position.x,dz=current.z-f.position.z;f.rotation.y=Math.atan2(dx,dz);const distance=Math.hypot(dx,dz);nearest=Math.min(nearest,distance);
   const moved=Math.hypot(f.position.x-old.x,f.position.z-old.z);f.userData.walk=moved>1e-5?1:0;f.userData.stride=(f.userData.stride||0)+moved;
   if(nav&&moved>1e-5)f.rotation.y=Math.atan2(f.position.x-old.x,f.position.z-old.z);
   // Swept relative distance catches a rapid physical pass between frames. Solid
   // geometry still separates figures on opposite sides of a wall.
   const ax=old.x-oldBody.x,az=old.z-oldBody.z,bx=-dx-ax,bz=-dz-az,t=THREE.MathUtils.clamp(-(ax*bx+az*bz)/Math.max(1e-12,bx*bx+bz*bz),0,1),closest=Math.hypot(ax+bx*t,az+bz*t);
   const playerPoint=oldBody.clone().lerp(current,t),figurePoint=old.clone().lerp(f.position,t);
   if(clearSegment(figurePoint,playerPoint,boxes))this.captureDistance=Math.min(this.captureDistance,closest);
   if(clearSegment(f.position,current,boxes))this.captureDistance=Math.min(this.captureDistance,distance);
  });
  this.previousBody=current;this.teleportVersion=this.player.teleportVersion;return nearest;
 }
}
