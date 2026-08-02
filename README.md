# Hand Gesture Hologram FX / 手势全息特效跟踪

`hand-gesture-hologram-fx` tracks two hands frame by frame and creates a spatially aligned hologram reveal whose four corners remain attached to the thumb and index fingertips.

`hand-gesture-hologram-fx` 用于逐帧跟踪双手，并生成与原视频空间坐标严格一致的全息揭示特效。特效四个顶点持续绑定双手的拇指和食指指尖。

## Features / 功能

- Track all 21 landmarks on both hands. / 跟踪双手各21个关键点。
- Preserve four fingertip identities through crossing and occlusion. / 在交叉和遮挡期间保持四个指尖身份稳定。
- Detect `hidden`, `line`, `open`, `cross`, `flip`, and `collapse` states. / 识别隐藏、线条、展开、交叉、翻面和收拢状态。
- Latch the crossed state until the gesture has stably resolved. / 交叉后保持状态，直到手势稳定完成，避免中途错误恢复矩形。
- Reveal a same-timecode effect plate without stretching another video into the hand shape. / 使用同时间码特效底片，不把其他视频拉伸塞入手势区域。
- Keep the original image unchanged outside the reveal. / 特效区域外保持原始画面。
- Generate alignment reports, state transitions, and crossing diagnostics. / 生成对位报告、状态转换和交叉阶段诊断数据。

## Core Principle / 核心原则

The source and the effect plate must use the same resolution, frame rate, duration, crop, frame index, and subject position. The tracked quadrilateral only reveals the corresponding area of the effect plate.

原视频和特效底片必须保持相同的分辨率、帧率、时长、裁切、帧序号和人物位置。动态四边形只负责揭示特效底片的对应区域。

Do not perspective-warp a different clip into the quadrilateral. Otherwise, faces and backgrounds will slide, scale, or duplicate when entering the effect region.

不要把其他视频透视拉伸到四边形中，否则人物头部和背景进入特效区域时会出现位移、缩放或重影。

## Directory Structure / 目录结构

```text
hand-gesture-hologram-fx/
├── README.md
├── SKILL.md
├── agents/
│   └── openai.yaml
├── scripts/
│   ├── track-hands.mjs
│   ├── refine-track.mjs
│   ├── verify-alignment.mjs
│   └── lib/gesture-state.mjs
├── assets/remotion-template/
│   └── GestureHologramLayer.tsx
└── references/
    ├── layering.md
    ├── quality-checklist.md
    └── track-schema.md
```

## Requirements / 环境要求

- Node.js 20 or newer. / Node.js 20或更高版本。
- FFmpeg and FFprobe available on the command path. / 命令行可直接使用 FFmpeg 和 FFprobe。
- A Remotion project containing `@remotion/renderer`, `@remotion/media`, and `@mediapipe/tasks-vision`. / Remotion 项目需安装对应依赖。
- A MediaPipe hand landmark model at `public/hand_landmarker.task`. The model is not bundled with this Skill. / 将 MediaPipe 手部模型放到 `public/hand_landmarker.task`；Skill 不包含模型文件。
- An MP4 or MOV source with both hands visible for the main gesture. / 输入 MP4 或 MOV，主要动作阶段需能看见双手。

Run the tracking command from the Remotion project root because the script resolves dependencies and the model from the current project.

请在 Remotion 项目根目录运行跟踪命令，因为脚本会从当前项目读取依赖和模型。

## Quick Start / 快速开始

### 1. Track both hands / 跟踪双手

```bash
node path/to/hand-gesture-hologram-fx/scripts/track-hands.mjs \
  --input input.mp4 \
  --output raw-track.json \
  --start-frame 0 \
  --end-frame 274 \
  --width 1280 \
  --height 720 \
  --fps 30
```

This produces both 21-point hand skeletons and their confidence values for every frame.

该步骤输出每一帧的双手21点骨架及检测置信度。

### 2. Refine the trajectory / 优化轨迹

```bash
node path/to/hand-gesture-hologram-fx/scripts/refine-track.mjs \
  --input raw-track.json \
  --output refined-track.json \
  --start-frame 0 \
  --end-frame 274 \
  --width 1280 \
  --height 720 \
  --fps 30
```

This step assigns persistent hand identities, repairs short gaps, smooths motion, builds the four-corner trajectory, and classifies gesture states.

该步骤保持双手身份、修复短暂丢点、平滑运动、生成四顶点轨迹并识别手势状态。

### 3. Verify alignment / 验证对位
