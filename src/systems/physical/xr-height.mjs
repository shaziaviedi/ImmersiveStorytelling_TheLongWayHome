export const CHILD_EYE_HEIGHT=1.52;
// Calibrate stature once. Scaling tracked space about its floor preserves the
// floor and the proportions of head/hand motion without editing live XR poses.
export class XRHeight {
 reset(){this.ready=false;this.scale=1;this.floor=0;this.standing=undefined;this.stature=1.65;}
 constructor(){this.reset();}
 calibrate(headY,space='local-floor'){
  if(this.ready||!Number.isFinite(headY))return false;
  const floorSpace=space==='local-floor';
  this.stature=floorSpace&&headY>=1.2&&headY<=2.3?headY:1.65;
  this.floor=floorSpace?0:headY-this.stature;
  this.standing=this.floor+this.stature;this.scale=CHILD_EYE_HEIGHT/this.stature;this.ready=true;return true;
 }
 apply(rig){if(!this.ready)return;rig.scale.setScalar(this.scale);rig.position.y=this.floor===0?0:-this.floor*this.scale;}
}
