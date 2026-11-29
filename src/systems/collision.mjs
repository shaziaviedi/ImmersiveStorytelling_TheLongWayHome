// Continuous horizontal body sweep, preserving the game's existing AABB footprints.
const EPS=1e-5;
export function expandedSolids(boxes,radius,bounds){
 const result=boxes.filter(b=>b.maxX>b.minX&&b.maxZ>b.minZ).map(b=>({minX:b.minX-radius,maxX:b.maxX+radius,minZ:b.minZ-radius,maxZ:b.maxZ+radius}));
 if(bounds)result.push({minX:-1e6,maxX:bounds.minX,minZ:-1e6,maxZ:1e6},{minX:bounds.maxX,maxX:1e6,minZ:-1e6,maxZ:1e6},{minX:-1e6,maxX:1e6,minZ:-1e6,maxZ:bounds.minZ},{minX:-1e6,maxX:1e6,minZ:bounds.maxZ,maxZ:1e6});
 return result;
}
export function intersectsBody(p,boxes,radius=0){return boxes.some(b=>p.x>b.minX-radius+EPS&&p.x<b.maxX+radius-EPS&&p.z>b.minZ-radius+EPS&&p.z<b.maxZ+radius-EPS);}
function firstHit(p,d,boxes){let best=null;
 for(const b of boxes){let enter=-Infinity,leave=Infinity,nx=0,nz=0,miss=false;
  for(const axis of['x','z']){const v=p[axis],delta=d[axis],min=b[axis==='x'?'minX':'minZ'],max=b[axis==='x'?'maxX':'maxZ'];
   if(Math.abs(delta)<1e-12){if(v<=min||v>=max){miss=true;break;}continue;}
   let a=(min-v)/delta,c=(max-v)/delta;const normal=delta>0?-1:1;if(a>c)[a,c]=[c,a];
   if(a>enter){enter=a;nx=axis==='x'?normal:0;nz=axis==='z'?normal:0;}leave=Math.min(leave,c);
  }
  if(!miss&&enter>=-EPS&&enter<=1&&leave>Math.max(0,enter)+1e-10&&(!best||enter<best.t))best={t:Math.max(0,enter),nx,nz};
 }return best;
}
export function sweepBody(start,delta,boxes,radius=0,bounds=null){
 const solids=expandedSolids(boxes,radius,bounds),p={x:start.x,z:start.z};
 // Recover existing overlaps (a newly closed door or stale saved pose), even at rest.
 for(let i=0;i<12;i++){let correction=null;for(const b of solids)if(p.x>b.minX+EPS&&p.x<b.maxX-EPS&&p.z>b.minZ+EPS&&p.z<b.maxZ-EPS){
  for(const c of[{x:b.minX-p.x-EPS,z:0},{x:b.maxX-p.x+EPS,z:0},{x:0,z:b.minZ-p.z-EPS},{x:0,z:b.maxZ-p.z+EPS}])if(!correction||Math.hypot(c.x,c.z)<Math.hypot(correction.x,correction.z))correction=c;
 }if(!correction)break;p.x+=correction.x;p.z+=correction.z;}
 let remaining={x:delta.x,z:delta.z};
 for(let i=0;i<4;i++){if(Math.hypot(remaining.x,remaining.z)<1e-10)break;const hit=firstHit(p,remaining,solids);if(!hit){p.x+=remaining.x;p.z+=remaining.z;break;}
  const t=Math.max(0,hit.t-EPS/Math.max(Math.hypot(remaining.x,remaining.z),EPS));p.x+=remaining.x*t;p.z+=remaining.z*t;
  remaining.x*=1-t;remaining.z*=1-t;const into=remaining.x*hit.nx+remaining.z*hit.nz;if(into<0){remaining.x-=into*hit.nx;remaining.z-=into*hit.nz;}
 }return p;
}
export function clearSegment(a,b,boxes){if(intersectsBody(a,boxes)||intersectsBody(b,boxes))return false;return !firstHit(a,{x:b.x-a.x,z:b.z-a.z},boxes);}
