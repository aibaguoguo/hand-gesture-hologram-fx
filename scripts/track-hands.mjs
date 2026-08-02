#!/usr/bin/env node
import {createServer} from "node:http";
import {mkdtemp, readFile, rm, writeFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {spawn} from "node:child_process";
import {tmpdir} from "node:os";
import path from "node:path";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";

const parse = () => {
  const out = {};
  for (let i = 2; i < process.argv.length; i += 2) out[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
  return out;
};
const a = parse();
if (!a.input || !a.output) throw new Error("Required: --input and --output");
const width = Number(a.width || 1280), height = Number(a.height || 720), fps = Number(a.fps || 30);
const startFrame = Number(a["start-frame"] || 0), endArg = a["end-frame"] == null ? null : Number(a["end-frame"]);
const cwd = process.cwd();
const req = createRequire(path.join(cwd, "package.json"));
const rendererEntry = req.resolve("@remotion/renderer");
const {openBrowser} = await import(pathToFileURL(rendererEntry).href);
const visionEntry = req.resolve("@mediapipe/tasks-vision");
const visionRoot = path.dirname(visionEntry);
const visionBundle = path.join(visionRoot, "vision_bundle.mjs");
const wasmRoot = path.join(visionRoot, "wasm");
const model = path.join(cwd, "public", "hand_landmarker.task");
if (!existsSync(model)) throw new Error(`Missing MediaPipe model: ${model}`);

const run = (exe, args) => new Promise((resolve, reject) => {
  const child = spawn(exe, args, {stdio: ["ignore", "pipe", "pipe"]});
  let stderr = ""; child.stderr.on("data", (d) => stderr += d);
  child.on("error", reject); child.on("close", (code) => code === 0 ? resolve() : reject(new Error(stderr)));
});
const framesDir = await mkdtemp(path.join(tmpdir(), "hand-track-"));
try {
  const vf = `fps=${fps},scale=${width}:${height}:flags=lanczos`;
  await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", path.resolve(a.input), "-vf", vf, path.join(framesDir, "%06d.jpg")]);
  const probe = await new Promise((resolve, reject) => {
    const child = spawn("ffprobe", ["-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries", "stream=nb_read_frames", "-of", "default=nw=1:nk=1", path.resolve(a.input)]);
    let s = ""; child.stdout.on("data", d => s += d); child.on("error", reject); child.on("close", c => c === 0 ? resolve(Number(s.trim())) : reject(new Error("ffprobe failed")));
  });
  const endFrame = Math.min(endArg ?? Number(probe) - 1, Number(probe) - 1);
  const html = `<!doctype html><canvas id="c" width="${width}" height="${height}"></canvas><script type="module">import{FilesetResolver,HandLandmarker}from'/vision.mjs';const load=s=>new Promise((r,j)=>{const i=new Image;i.onload=()=>r(i);i.onerror=j;i.src=s});window.go=async()=>{const v=await FilesetResolver.forVisionTasks('/wasm');const d=await HandLandmarker.createFromOptions(v,{baseOptions:{modelAssetPath:'/hand_landmarker.task',delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.28,minHandPresenceConfidence:.28,minTrackingConfidence:.28});const c=document.querySelector('#c'),x=c.getContext('2d'),o=[];for(let f=${startFrame};f<=${endFrame};f++){const i=await load('/frames/'+String(f+1).padStart(6,'0')+'.jpg');x.drawImage(i,0,0,${width},${height});const r=d.detectForVideo(c,f*1000/${fps});o.push({frame:f,hands:r.landmarks.map((l,n)=>({handedness:r.handedness[n]?.[0]?.categoryName??'Unknown',confidence:r.handedness[n]?.[0]?.score??0,landmarks:l.map(p=>({x:p.x*${width},y:p.y*${height},z:p.z,visibility:p.visibility??1}))}))});}d.close();return o};</script>`;
  const server = createServer(async (request, response) => {
    const u = new URL(request.url, "http://127.0.0.1").pathname; let file;
    if (u === "/") { response.writeHead(200, {"Content-Type":"text/html"}); response.end(html); return; }
    if (u === "/vision.mjs") file = visionBundle;
    else if (u === "/hand_landmarker.task") file = model;
    else if (u.startsWith("/wasm/")) file = path.join(wasmRoot, path.basename(u));
    else if (u.startsWith("/frames/")) file = path.join(framesDir, path.basename(u));
    if (!file || !existsSync(file)) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, {"Content-Type":file.endsWith(".wasm")?"application/wasm":file.endsWith(".mjs")?"text/javascript":"application/octet-stream"}); response.end(await readFile(file));
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const browser = await openBrowser("chrome", {chromiumOptions:{headless:true,gl:"angle"},logLevel:"warn"});
  const page = await browser.newPage({context:()=>null,logLevel:"warn",indent:false,pageIndex:0,onBrowserLog:()=>{},onLog:()=>{}});
  try {
    await page.goto({url:`http://127.0.0.1:${port}/`,timeout:30000});
    const frames = await page.evaluate(async()=>window.go());
    await writeFile(path.resolve(a.output), JSON.stringify({width,height,fps,frameCount:Number(probe),startFrame,endFrame,frames}, null, 2));
  } finally { await page.close(); await browser.close({silent:true}); await new Promise(r=>server.close(r)); }
} finally { await rm(framesDir, {recursive:true,force:true}); }
