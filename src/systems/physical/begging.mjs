import {MathUtils} from 'three';
export class BeggingPosture {
 reset(input){
  this.baseline=input?.standingHeadY;
  this.scale=MathUtils.clamp(input?.bodyHeight||1.65,1.1,2.1);
  this.confirm=0;this.seated=false;this.ready=false;
 }
 update(input,dt){
  if(!input?.valid||!Number.isFinite(input.standingHeadY)||!Number.isFinite(input.headLocal?.y)){
   this.confirm=0;this.seated=false;this.ready=false;return false;
  }
  if(!Number.isFinite(this.baseline))this.reset(input);
  const drop=this.baseline-input.headLocal.y,required=MathUtils.clamp(this.scale*.18,.22,.34);
  const lowered=drop>=required&&drop<this.scale*.72;
  this.confirm=lowered?this.confirm+Math.min(dt,.1):0;
  this.seated=this.confirm>=.8;
  // Saved accessibility settings and controller height cannot bypass the head gate.
  const buttons=input.hands?.length===2&&input.hands.every(h=>h.tracked&&h.trigger>.7);
  this.ready=this.seated&&buttons;return this.ready;
 }
 get uprightDrop(){return .13;}
}
