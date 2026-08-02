#!/usr/bin/env node
import {mkdir,readFile,writeFile} from "node:fs/promises";
import path from "node:path";
const parse=()=>{const o={};for(let i=2;i<process.argv.length;i+=2)o[process.argv[i].replace(/^--/,"")]=process.argv[i+1];return o};
const a=parse();if(!a.input||!a.output)throw new Error("Required: --input and --output");
const data=JSON.parse(await readFile(path.resolve(a.input),"utf8"));const out=path.resolve(a.output);await mkdir(out,{recursive:true});
const start=Number(a["start-frame"]??data.startFrame??0),end=Number(a["end-frame"]??data.endFrame??data.frameCount-1),width=Number(a.width||data.width),height=Number(a.height||data.height),fps=Number(a.fps||data.fps);
const frames=data.frames.filter(f=>f.frame>=start&&f.frame<=end);const states={};for(const f of frames)(states[f.state]??=[]).push(f.frame);
const keyframes=Object.fromEntries(Object.entries(states).map(([s,v])=>[s,v[Math.floor(v.length/2)]]));let maxJump=0,outOfBounds=0,lowConfidence=0;
for(let i=0;i<frames.length;i++){const f=frames[i];if(f.confidence<.25)lowConfidence++;for(const p of f.quad??[])if(p.x<0||p.y<0||p.x>width||p.y>height)outOfBounds++;if(i){for(let k=0;k<4;k++){const p=f.quad?.[k],q=frames[i-1].quad?.[k];if(p&&q)maxJump=Math.max(maxJump,Math.hypot(p.x-q.x,p.y-q.y))}}}
const directionProduct=(f)=>f.quad?Math.sign(f.quad[3].y-f.quad[0].y)*Math.sign(f.quad[2].y-f.quad[1].y):0;
const normalizedArea=(f)=>f.signedArea/Math.max(1,f.span*f.depth);
const runs=[];for(const f of frames){const last=runs.at(-1);if(!last||last.state!==f.state)runs.push({state:f.state,startFrame:f.frame,endFrame:f.frame,frameCount:1});else{last.endFrame=f.frame;last.frameCount++;}}
const stateTransitions=runs.slice(1).map((run,index)=>({frame:run.startFrame,from:runs[index].state,to:run.state}));
const crossIntervals=runs.filter((run)=>run.state==="cross").map(({startFrame,endFrame,frameCount})=>({startFrame,endFrame,frameCount}));
const unstableCrossExitFrames=[];
for(let runIndex=0;runIndex<runs.length;runIndex++){
  if(runs[runIndex].state!=="cross")continue;
  let nextIndex=runIndex+1;if(runs[nextIndex]?.state==="flip")nextIndex++;
  const next=runs[nextIndex];if(!next||next.state!=="open")continue;
  const startIndex=frames.findIndex((frame)=>frame.frame===next.startFrame);
  const sample=frames.slice(startIndex,startIndex+3);
  const stable=sample.length===3&&sample.every((frame)=>directionProduct(frame)>0&&Math.abs(normalizedArea(frame))>=.75&&frame.confidence>=.8&&!frame.interpolated);
  if(!stable)unstableCrossExitFrames.push(next.startFrame);
}
const report={input:path.resolve(a.input),width,height,fps,startFrame:start,endFrame:end,keyframes,stateCounts:Object.fromEntries(Object.entries(states).map(([s,v])=>[s,v.length])),stateTransitions,crossIntervals,unstableCrossExitFrames,lowConfidenceFrames:lowConfidence,outOfBoundsPoints:outOfBounds,maxSingleFrameCornerJumpPx:Number(maxJump.toFixed(2)),checks:{hasLine:Boolean(states.line),hasOpen:Boolean(states.open),hasCrossOrFlip:Boolean(states.cross||states.flip),hasStableCrossExits:unstableCrossExitFrames.length===0,recommendedCornerErrorPx:10}};
await writeFile(path.join(out,"alignment-report.json"),JSON.stringify(report,null,2));
const rows=Object.entries(keyframes).map(([s,f])=>`<tr><td>${s}</td><td>${f}</td><td>${(f/fps).toFixed(2)}s</td></tr>`).join("");
await writeFile(path.join(out,"keyframes.html"),`<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui;background:#090719;color:#fff;padding:28px}table{border-collapse:collapse}td,th{border:1px solid #6550a8;padding:8px 14px}</style><h1>Gesture alignment keyframes</h1><table><tr><th>State</th><th>Frame</th><th>Time</th></tr>${rows}</table><pre>${JSON.stringify(report,null,2)}</pre>`);
console.log(JSON.stringify(report,null,2));
if(unstableCrossExitFrames.length)process.exitCode=1;
