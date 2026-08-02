#!/usr/bin/env node
import {readFile, writeFile} from "node:fs/promises";
import path from "node:path";
import {classifyGestureStates} from "./lib/gesture-state.mjs";
const parse=()=>{const o={};for(let i=2;i<process.argv.length;i+=2)o[process.argv[i].replace(/^--/,"")]=process.argv[i+1];return o};
const a=parse(); if(!a.input||!a.output)throw new Error("Required: --input and --output");
const raw=JSON.parse(await readFile(path.resolve(a.input),"utf8"));
const width=Number(a.width||raw.width),height=Number(a.height||raw.height),fps=Number(a.fps||raw.fps);
const start=Number(a["start-frame"]??raw.startFrame??0),end=Number(a["end-frame"]??raw.endFrame??raw.frameCount-1);
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),clone=p=>p?{...p}:null;
const center=h=>({x:(h.landmarks[0].x+h.landmarks[4].x+h.landmarks[8].x)/3,y:(h.landmarks[0].y+h.landmarks[4].y+h.landmarks[8].y)/3});
let previous=[null,null];
const assigned=raw.frames.filter(f=>f.frame>=start&&f.frame<=end).map(f=>{
  const candidates=f.hands.map(h=>({...h,center:center(h)}));
  let pair=[null,null];
  if(previous.every(Boolean)&&candidates.length){
    const remaining=[...candidates];
    for(let slot=0;slot<2;slot++){let best=-1,bestD=Infinity;remaining.forEach((h,i)=>{const d=dist(previous[slot],h.center);if(d<bestD){bestD=d;best=i}});if(best>=0)pair[slot]=remaining.splice(best,1)[0];}
  }else{
    candidates.sort((x,y)=>x.center.x-y.center.x); pair=[candidates[0]??null,candidates[candidates.length-1]&&candidates.length>1?candidates[candidates.length-1]:null];
  }
  previous=pair.map((h,i)=>h?.center??previous[i]);
  const [left,right]=pair;
  return {frame:f.frame,confidence:Math.min(left?.confidence??0,right?.confidence??0),leftLandmarks:left?.landmarks.map(clone)??null,rightLandmarks:right?.landmarks.map(clone)??null,leftIndex:clone(left?.landmarks[8]),leftThumb:clone(left?.landmarks[4]),rightIndex:clone(right?.landmarks[8]),rightThumb:clone(right?.landmarks[4]),interpolated:false};
});
const fields=["leftIndex","leftThumb","rightIndex","rightThumb","leftLandmarks","rightLandmarks"];
for(const field of fields)for(let i=0;i<assigned.length;i++)if(!assigned[i][field]){let b=i-1,n=i+1;while(b>=0&&!assigned[b][field])b--;while(n<assigned.length&&!assigned[n][field])n++;if(b>=0&&n<assigned.length&&n-b<=12){const t=(i-b)/(n-b),x=assigned[b][field],y=assigned[n][field];assigned[i][field]=Array.isArray(x)?x.map((p,k)=>({...p,x:p.x+(y[k].x-p.x)*t,y:p.y+(y[k].y-p.y)*t})):{...x,x:x.x+(y.x-x.x)*t,y:x.y+(y.y-x.y)*t};assigned[i].interpolated=true;assigned[i].confidence=Math.min(assigned[i].confidence,.25)}}
const smoothed=assigned.map((f,i)=>{const o=structuredClone(f);for(const field of fields)if(f[field]){const idx=[Math.max(0,i-2),Math.max(0,i-1),i,Math.min(assigned.length-1,i+1),Math.min(assigned.length-1,i+2)],w=[1,2,4,2,1];const avg=k=>{let x=0,y=0,t=0;idx.forEach((j,n)=>{const p=k==null?assigned[j][field]:assigned[j][field]?.[k];if(p){x+=p.x*w[n];y+=p.y*w[n];t+=w[n]}});return {...(k==null?f[field]:f[field][k]),x:x/t,y:y/t}};o[field]=Array.isArray(f[field])?f[field].map((_,k)=>avg(k)):avg(null)}return o});
const frames=classifyGestureStates(smoothed);
await writeFile(path.resolve(a.output),JSON.stringify({width,height,fps,frameCount:raw.frameCount,startFrame:start,endFrame:end,frames},null,2));
