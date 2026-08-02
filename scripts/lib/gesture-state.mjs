const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export const DEFAULT_GESTURE_STATE_OPTIONS={
  armDepth:30,
  armFrames:3,
  openDepth:42,
  openFrames:3,
  collapseDepth:24,
  crossEvidenceFrames:2,
  crossAreaThreshold:.08,
  resolvedAreaThreshold:.75,
  resolvedConfidence:.8,
  resolvedFrames:3,
  flipAreaThreshold:.04,
  flipEvidenceFrames:2,
};

const sign=(value)=>value<0?-1:value>0?1:0;

const geometryFor=(frame)=>{
  const quad=[frame.leftIndex,frame.rightIndex,frame.rightThumb,frame.leftThumb];
  if(quad.some((point)=>!point))return {quad:null,depth:0,span:0,signedArea:0,normalizedArea:0,directionProduct:0};
  const depth=(distance(quad[0],quad[3])+distance(quad[1],quad[2]))/2;
  const span=(distance(quad[0],quad[1])+distance(quad[3],quad[2]))/2;
  const signedArea=quad.reduce((sum,point,index)=>sum+point.x*quad[(index+1)%4].y-quad[(index+1)%4].x*point.y,0)/2;
  const normalizedArea=signedArea/Math.max(1,span*depth);
  const directionProduct=sign(quad[3].y-quad[0].y)*sign(quad[2].y-quad[1].y);
  return {quad,depth,span,signedArea,normalizedArea,directionProduct};
};

export const classifyGestureStates=(inputFrames,options={})=>{
  const config={...DEFAULT_GESTURE_STATE_OPTIONS,...options};
  const frames=inputFrames.map((frame)=>({...frame}));
  const metrics=[];
  let armed=false,opened=false,nearCount=0,openCount=0;

  for(let index=0;index<frames.length;index++){
    const frame=frames[index];
    const geometry=geometryFor(frame);
    metrics.push(geometry);
    if(!geometry.quad){
      Object.assign(frame,{quad:null,depth:0,span:0,signedArea:0,state:"hidden"});
      continue;
    }
    nearCount=geometry.depth<config.armDepth?nearCount+1:0;
    armed ||= nearCount>=config.armFrames;
    openCount=armed&&geometry.depth>config.openDepth?openCount+1:0;
    opened ||= openCount>=config.openFrames;
    const state=!armed?"hidden":!opened?"line":geometry.depth<config.collapseDepth?"collapse":"open";
    Object.assign(frame,{quad:geometry.quad,depth:geometry.depth,span:geometry.span,signedArea:geometry.signedArea,state});
  }

  let crossLatched=false,candidateStart=-1,candidateCount=0,resolvedCount=0;
  let preCrossSign=0,oppositeCount=0,sawOpposite=false;

  const stableSignBefore=(index)=>{
    for(let cursor=index;cursor>=0;cursor--){
      if(Math.abs(metrics[cursor].normalizedArea)>=config.flipAreaThreshold)return sign(metrics[cursor].normalizedArea);
    }
    return 0;
  };
  const observeFlip=(index)=>{
    if(!preCrossSign||Math.abs(metrics[index].normalizedArea)<config.flipAreaThreshold)return;
    if(sign(metrics[index].normalizedArea)===-preCrossSign){
      oppositeCount++;
      if(oppositeCount>=config.flipEvidenceFrames)sawOpposite=true;
    }else oppositeCount=0;
  };

  for(let index=0;index<frames.length;index++){
    const frame=frames[index],metric=metrics[index];
    const baseState=frame.state;
    if(baseState==="hidden"||baseState==="line"||baseState==="collapse"){
      crossLatched=false;candidateStart=-1;candidateCount=0;resolvedCount=0;oppositeCount=0;sawOpposite=false;
      continue;
    }

    if(!crossLatched){
      const evidence=metric.directionProduct<0||Math.abs(metric.normalizedArea)<=config.crossAreaThreshold;
      if(evidence){
        if(candidateCount===0)candidateStart=index;
        candidateCount++;
      }else{
        candidateStart=-1;
        candidateCount=0;
      }
      if(candidateCount>=config.crossEvidenceFrames){
        crossLatched=true;
        resolvedCount=0;
        oppositeCount=0;
        sawOpposite=false;
        preCrossSign=stableSignBefore(candidateStart-1)||stableSignBefore(index);
        for(let cursor=candidateStart;cursor<=index;cursor++){
          frames[cursor].state="cross";
          observeFlip(cursor);
        }
      }
      continue;
    }

    frame.state="cross";
    observeFlip(index);
    const resolved=metric.directionProduct>0&&Math.abs(metric.normalizedArea)>=config.resolvedAreaThreshold&&frame.confidence>=config.resolvedConfidence&&!frame.interpolated;
    resolvedCount=resolved?resolvedCount+1:0;
    if(resolvedCount<config.resolvedFrames)continue;

    const exitStart=index-config.resolvedFrames+1;
    for(let cursor=exitStart;cursor<=index;cursor++)frames[cursor].state="open";
    if(sawOpposite&&exitStart>0&&frames[exitStart-1].state==="cross")frames[exitStart-1].state="flip";
    crossLatched=false;
    candidateStart=-1;
    candidateCount=0;
    resolvedCount=0;
    oppositeCount=0;
    sawOpposite=false;
  }

  return frames;
};
