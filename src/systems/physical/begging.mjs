import {MathUtils} from 'three';
export class BeggingPosture {
 reset(input){
  this.baseline=input?.standingHeadY;
  this.scale=MathUtils.clamp(input?.bodyHeight||1.65,.7,2.5);
  this.confirm=0;this.seated=false;this.ready=false;this.stableY=undefined;
 }
 update(input,dt){
  if(!input?.valid||!Number.isFinite(input.standingHeadY)||!Number.isFinite(input.headLocal?.y)){
   this.confirm=0;this.seated=false;this.ready=false;this.stableY=undefined;return false;
  }
  if(!Number.isFinite(this.baseline))this.reset(input);
  // Raw tracking metres, independent of the child's virtual eye height. Require
  // a floor-level sit/kneel rather than a small standing lean or controller dip.
  const y=input.headLocal.y,drop=this.baseline-y,required=MathUtils.clamp(this.scale*.35,.4,.85);
  const lowered=drop>=required;
  if(!lowered){this.confirm=0;this.stableY=undefined;}
  else if(!Number.isFinite(this.stableY)||Math.abs(y-this.stableY)>.08){this.confirm=0;this.stableY=y;}
  else this.confirm+=Math.max(0,Math.min(dt,.1));
  this.seated=lowered&&this.confirm>=.8;
  // Saved accessibility settings and controller height cannot bypass the head gate.
  const buttons=input.hands?.length===2&&input.hands.every(h=>h.tracked&&h.trigger>.7);
  this.ready=this.seated&&buttons;return this.ready;
 }
 get uprightDrop(){return .13;}
}
