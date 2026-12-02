// Small deterministic local crowd motor; all paths and steering use the same
// footprint map as the imported market. No per-frame pathfinding or mesh rays.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function random(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function segmentDistance(p,a,b){const x=b.x-a.x,z=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)));return Math.hypot(p.x-a.x-x*t,p.z-a.z-z*t);}
export class MarketCrowd{
 constructor(walkers,nav){
  this.walkers=walkers;this.nav=nav;this.time=0;this.tick=0;this.plans=0;
  const occupied=[];
  for(const [i,w]of [...walkers.entries()].sort((a,b)=>Number(!!b[1].userData.idle)-Number(!!a[1].userData.idle))){
   const u=w.userData;u.random=random(7919+i*104729);u.crowdId=i;u.cycles=0;u.blocked=0;u.distance=0;u.retargetAt=0;
   let best=null,score=-Infinity;
   // Distribute over actual free cells, rather than stacking on route vertices.
   for(let k=0;k<180;k++){const p=nav.cells[Math.floor(u.random()*nav.cells.length)],space=occupied.length?Math.min(...occupied.map(q=>distance(p,q))):2;
    const rank=Math.min(2,space)+u.random()*.55;if(rank>score){best=p;score=rank;}}
   if(u.idle){const preferred=nav.project(w.position);if(occupied.every(p=>distance(p,preferred)>.8))best=preferred;}
   w.position.set(best.x,0,best.z);w.visible=true;occupied.push(w.position);
   u.v=.82+u.random()*.43;u.gait=.88+u.random()*.24;u.phase=u.random()*Math.PI*2;u.stride=u.random()*3;u.wait=u.idle?0:u.random()*1.7;u.side=.1+u.random()*.14;u.detour=null;u.home={x:best.x,z:best.z};
   if(!u.idle)this.plan(w);
  }
 }
 plan(w){
  const u=w.userData,nav=this.nav,path=[],start=nav.project(w.position);let from=start;
  // Favor a local circuit around each distributed spawn. Score destinations
  // against other planned stops, so independent loops do not share a hub.
  const destinations=[];
  const stops=this.walkers.filter(o=>o!==w).flatMap(o=>o.userData.stops||[]);
  for(let leg=0;leg<3;leg++){
   let target=null,best=-Infinity;
   for(let trial=0;trial<80;trial++){
    const p=nav.cells[Math.floor(u.random()*nav.cells.length)];
    if(distance(p,from)<2.5||distance(p,u.home)>6.5||destinations.some(q=>distance(p,q)<2))continue;
    const spacing=Math.min(3,...stops.map(q=>distance(p,q)));
    const score=spacing+u.random()*.8-.12*distance(p,u.home);
    if(score>best){target=p;best=score;}
   }
   destinations.push(target||nav.cells[Math.floor(u.random()*nav.cells.length)]);from=destinations.at(-1);
  }
  u.stops=destinations;from=start;
  for(const target of [...destinations,start]){const section=nav.route(from,target);path.push(...section.slice(0,-1));from=target;}
  path.push(start);u.path=path;u.seg=1;u.detour=null;u.blocked=0;u.recoveries=0;u.watch=null;this.plans++;
 }
 update(dt,player,external=[]){
  const steps=Math.max(1,Math.ceil(dt/.05)),h=dt/steps;
  for(let step=0;step<steps;step++)this.step(h,player,external);
 }
 step(dt,player,external=[]){
  this.time+=dt;const n=this.walkers.length;
  const bodies=[...this.walkers,...external];
  // Rotate processing priority so no particular walker always yields.
  for(let k=0;k<n;k++){
   const w=this.walkers[(k+this.tick)%n],u=w.userData;if(u.idle)continue;
   if(u.wait>0&&distance(w.position,player)>1.5){u.wait=Math.max(0,u.wait-dt);u.walk=0;u.watch=null;continue;}u.wait=0;
   const p=w.position;
   // Small back-and-forth steps can reset the goal-progress counter forever.
   // Require actual displacement; refresh the existing route after six seconds
   // in the same half-metre pocket, including a detour that never gets clear.
   if(!u.motionWatch||distance(p,u.motionWatch)>.5)u.motionWatch={x:p.x,z:p.z,time:this.time};
   else if(this.time-u.motionWatch.time>6){this.plan(w);u.motionWatch={x:p.x,z:p.z,time:this.time};}
   let waypoint=u.path[u.seg];if(!waypoint||!this.nav.clear(waypoint.x,waypoint.z)){this.plan(w);u.walk=0;continue;}
   if(this.time>=u.retargetAt&&(distance(waypoint,player)<1.5||bodies.some(o=>o!==w&&(o.userData.idle||external.includes(o))&&distance(waypoint,o.position)<.8))){
    u.retargetAt=this.time+1;
    const next=u.path[(u.seg+1)%u.path.length];let alternative=null,best=Infinity;
    for(const q of this.nav.cells){const d=distance(q,waypoint);if(d>.7&&d<2.2&&d<best&&distance(q,player)>1.7&&this.walkers.every(o=>o===w||distance(q,o.position)>.8)&&this.nav.segment(p,q)&&this.nav.segment(u.path[Math.max(0,u.seg-1)],q)&&this.nav.segment(q,next)){alternative=q;best=d;}}
    if(alternative){u.path[u.seg]=waypoint={x:alternative.x,z:alternative.z};u.detour=null;}
   }
   const prev=u.path[Math.max(0,u.seg-1)],len=distance(prev,waypoint)||1;
   const lane=u.side*Math.min(1,Math.max(0,(distance(p,waypoint)-.12)/.7));
   let goal=u.detour||{x:waypoint.x-(waypoint.z-prev.z)/len*lane,z:waypoint.z+(waypoint.x-prev.x)/len*lane};
   if(!this.nav.clear(goal.x,goal.z)||!this.nav.segment(p,goal))goal=waypoint;
   if(distance(p,goal)<.09){
    u.watch=null;
    if(u.detour){u.detour=null;u.blocked=0;continue;}
    u.recoveries=0;u.seg++;
    if(u.seg>=u.path.length){u.cycles++;this.plan(w);}
    // Brief, independent pauses only when there is space, never by the player.
    if(u.random()<.22&&distance(p,player)>1.7&&this.walkers.every(o=>o===w||distance(o.position,p)>1))u.wait=.25+u.random()*.9;
    continue;
   }
   const gx=goal.x-p.x,gz=goal.z-p.z,g=Math.hypot(gx,gz),near=distance(p,player);
   let dx=gx/g,dz=gz/g;
   for(const other of bodies){if(other===w)continue;const d=distance(p,other.position);if(d<1.15&&d>.001){const force=(1.15-d)*1.4;dx+=(p.x-other.position.x)/d*force;dz+=(p.z-other.position.z)/d*force;}}
   if(near<2&&near>.001){const force=(2-near)*2;dx+=(p.x-player.x)/near*force;dz+=(p.z-player.z)/near*force;}
   const norm=Math.hypot(dx,dz)||1;dx/=norm;dz/=norm;
   const speed=u.v*(.94+.06*Math.sin(this.time*.7+u.phase))*(near<1.2?.7:1),travel=Math.min(g,speed*dt);
   let candidate=null,best=-Infinity;
   // Keep right to pass; alternate turns are checked against both solids and
   // swept pedestrian bodies, so avoiding someone cannot cut through a stall.
   for(const angle of [0,.35,-.35,.7,-.7,1.15,-1.15,1.57,-1.57,2.2,-2.2,Math.PI]){
    const x=dx*Math.cos(angle)-dz*Math.sin(angle),z=dx*Math.sin(angle)+dz*Math.cos(angle),q={x:p.x+x*travel,z:p.z+z*travel};
    if(near<.72?distance(q,player)<=near+1e-6:segmentDistance(player,p,q)<.72)continue;
    if(bodies.some(o=>o!==w&&(distance(p,o.position)<.72?distance(q,o.position)<=distance(p,o.position)+1e-6:segmentDistance(o.position,p,q)<.72)))continue;
    const progress=(gx*x+gz*z)/g,score=.55*progress+.65*(dx*x+dz*z)-.08*Math.abs(angle);
    if(score<=best||!this.nav.segment(p,q))continue;
    candidate=q;best=score;
   }
   if(candidate){const moved=distance(p,candidate),yaw=Math.atan2(candidate.x-p.x,candidate.z-p.z),difference=Math.atan2(Math.sin(yaw-w.rotation.y),Math.cos(yaw-w.rotation.y));w.rotation.y+=Math.max(-dt*5,Math.min(dt*5,difference));
    // Turn before translating, rather than walking sideways/backward at corners.
    if(Math.abs(difference)>Math.PI/3){u.walk=0;u.blocked+=dt;}
    else{const before=distance(p,goal);p.x=candidate.x;p.z=candidate.z;u.stride+=moved*u.gait;u.distance+=moved;u.walk=moved/dt>.08?1:0;u.blocked=(before-distance(p,goal))>moved*.15?0:u.blocked+dt;}
   }else{u.walk=0;u.blocked+=dt;}
   if(!u.watch||u.watch.goal!==waypoint||u.watch.detour!==u.detour)u.watch={goal:waypoint,detour:u.detour,time:this.time,distance:distance(p,goal)};
   else if(this.time-u.watch.time>2){if(u.watch.distance-distance(p,goal)<.2)u.blocked=Math.max(u.blocked,1.4);u.watch={goal:waypoint,detour:u.detour,time:this.time,distance:distance(p,goal)};}
   // A blocked walker steps toward a nearby passing pocket, then resumes. A
   // player standing on a route never attracts a queue or permanently stalls it.
   if(u.blocked>1.3&&!u.detour){
    if(++u.recoveries>=3){this.plan(w);u.walk=0;continue;}
    if(!this.nav.segment(p,waypoint)){const prefix=this.nav.route(u.path[0],p),join=this.nav.route(p,waypoint);u.path=[...prefix.slice(0,-1),...join.slice(0,-1),...u.path.slice(u.seg)];u.seg=prefix.length;u.blocked=0;continue;}
    let escape=null,score=-Infinity;
    for(let j=0;j<70;j++){const q=this.nav.cells[Math.floor(u.random()*this.nav.cells.length)],d=distance(p,q);if(d<.7||d>2.2||distance(q,player)<1.2||!this.nav.segment(p,q))continue;
     const spacing=Math.min(3,...bodies.filter(o=>o!==w).map(o=>distance(q,o.position)));if(spacing<.85||!this.nav.segment(q,waypoint))continue;const rank=spacing-.15*d;if(rank>score){escape=q;score=rank;}}
    if(escape)u.detour={x:escape.x,z:escape.z};u.blocked=0;
   }else if(u.blocked>4){u.detour=null;u.blocked=0;}
  }
  this.tick=(this.tick+1)%n;
 }
}
