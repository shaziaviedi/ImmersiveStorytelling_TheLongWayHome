// Own only the sounds produced by one scene, including detached one-shots and
// positional sounds on shared actors. Stopped scenes cannot create new sources.
export function sceneAudio(engine) {
  let active=false;
  const sources=new Map();
  function cleanup(a){if(!sources.delete(a))return;a.removeFromParent();a.disconnect();}
  function play(method,name,options){
    if(!active)return null;
    const a=engine[method](name,options);if(!a)return a;
    const ended=a.onEnded;
    a.onEnded=()=>{ended.call(a);cleanup(a);};
    a.source.onended=a.onEnded.bind(a);
    sources.set(a,{loop:method==='loop',stopping:false});return a;
  }
  const scope={
    start(){scope.stop(0);active=true;},
    loop:(name,options)=>play('loop',name,options),
    oneShot:(name,options)=>play('oneShot',name,options),
    stopAll(list){
      for(const a of list){
        if(!sources.has(a)||(!active&&sources.get(a).stopping))continue;
        engine.stopAll([a]);cleanup(a);
      }
    },
    stop(seconds=.25){
      active=false;
      for(const [a,state]of sources){
        if(state.stopping&&seconds>0)continue;
        if(seconds>0&&state.loop&&a.isPlaying){
          state.stopping=true;engine.fade(a,0,seconds);
          // Use the audio clock so cleanup does not depend on scene updates or
          // browser timers, which can be throttled in a headset/background tab.
          a.source.stop(engine.ctx.currentTime+seconds);
        }else{engine.stopAll([a]);cleanup(a);}
      }
    },
  };
  return scope;
}
