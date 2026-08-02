import React from "react";
import {AbsoluteFill, interpolate} from "remotion";
import {Video} from "@remotion/media";

type Point={x:number;y:number};
type Frame={quad:Point[]|null;depth:number;state:"hidden"|"line"|"open"|"cross"|"flip"|"collapse"};
const polygon=(p:Point[])=>p.map(q=>`${q.x}px ${q.y}px`).join(",");

export const GestureHologramLayer:React.FC<{source:string;plate:string;track:Frame;width:number;height:number}> = ({source,plate,track,width,height}) => {
  const visible=track.quad&&track.state!=="hidden";
  const opacity=interpolate(track.depth,[20,55],[0,.95],{extrapolateLeft:"clamp",extrapolateRight:"clamp"});
  const q=track.quad;
  return <AbsoluteFill style={{backgroundColor:"black"}}>
    <Video src={source} muted style={{width,height}} />
    {visible&&q?[[q[0],q[1],q[2]],[q[0],q[2],q[3]]].map((triangle,i)=><div key={i} style={{position:"absolute",inset:0,clipPath:`polygon(${polygon(triangle)})`,opacity}}><Video src={plate} muted style={{width,height}} /></div>):null}
    {visible&&q?<svg width={width} height={height} style={{position:"absolute",inset:0}}><polygon points={q.map(p=>`${p.x},${p.y}`).join(" ")} fill="rgba(90,40,210,.08)" stroke="#68f4ff" strokeWidth={6} /></svg>:null}
    {/* Add the source hand-foreground mask above this border using both 21-point skeletons. */}
  </AbsoluteFill>;
};
