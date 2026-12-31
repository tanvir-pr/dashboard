import React from "react";
import { Composition } from "remotion";
import { StoryVideo, type StoryVideoProps } from "./components/StoryVideo";
import type { SceneSpec } from "./types/scene-spec";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="StoryVideo"
        component={StoryVideo}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ spec: placeholderSpec() as SceneSpec }}
        calculateMetadata={({ props }) => {
          const spec = (props as StoryVideoProps).spec;
          return {
            durationInFrames: Math.ceil(spec.durationSec * spec.fps),
            fps: spec.fps,
            width: spec.width,
            height: spec.height,
          };
        }}
      />
    </>
  );
};

function placeholderSpec(): SceneSpec {
  return {
    schemaVersion: "1.0",
    videoId: "PLACEHOLDER",
    page: "demo",
    version: 1,
    fps: 30,
    width: 1080,
    height: 1920,
    durationSec: 30,
    background: "#000000",
    language: "en",
    shots: [
      {
        id: "s1",
        startSec: 0,
        endSec: 30,
        beat: "hook",
        actors: [{ asset: "stickman-default", x: 0.5, y: 0.65, motion: "idle" }],
      },
    ],
    audio: { targetLufs: -14, truePeakDb: -1.5 },
    cover: { atSec: 1 },
  };
}