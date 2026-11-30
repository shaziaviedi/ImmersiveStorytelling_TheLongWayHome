import assert from 'node:assert/strict';
import {FINALE_TIMING,finaleIds,finaleAlpha} from '../../../src/ui/ending.mjs';
for(const extra of [false,true]){
 const timeline={start:10000,ids:finaleIds(extra)};
 assert.equal(timeline.ids.length,extra?7:5);
 for(const [i,id]of timeline.ids.entries()){
  const cue=timeline.start+900+i*2600,duration=id==='stat-fin'?2000:1600;
  assert.equal(finaleAlpha(timeline,id,cue-1),0);assert.equal(finaleAlpha(timeline,id,cue),0);
  const samples=[0,.1,.25,.5,.75,1].map(t=>finaleAlpha(timeline,id,cue+t*duration));
  assert.ok(samples.every((a,k)=>a>=0&&a<=1&&(k===0||a>samples[k-1])));
  assert.equal(finaleAlpha(timeline,id,cue+duration),1);assert.equal(finaleAlpha(timeline,id,cue+30000),1);
  assert.ok(samples[3]>.8&&samples[3]<.81,'same CSS ease curve');
 }
 const replay={...timeline,start:100000};assert.equal(finaleAlpha(replay,replay.ids[0],100000),0);
 assert.equal(finaleAlpha(timeline,'not-a-cue',200000),0);
}
assert.equal(finaleAlpha(null,'stat-1',20000),0);assert.equal(FINALE_TIMING.interval,2600);
console.log('PASS both ending timelines: original cue spacing, CSS ease fade durations, held text, independent replay and no DOM opacity dependency');
