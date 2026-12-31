import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Actor, SceneSpec, Shot } from "../types/scene-spec";
import { Stickman } from "./Stickman";
import { SceneProp } from "./SceneProps";
import { SpotlightText } from "./SpotlightText";
import { applyEasing, lerp } from "../lib/easing";
import { actorAccent, actorScale, normToPx, shotProgress } from "../lib/layout";

export type StoryVideoProps = {
  spec: SceneSpec;
};

export const StoryVideo: React.FC<StoryVideoProps> = ({ spec }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const timeSec = frame / fps;

  const activeShot = useMemo(() => findShot(spec.shots, timeSec), [spec.shots, timeSec]);
  const loopBlend = useMemo(() => computeLoopBlend(spec, timeSec), [spec, timeSec]);

  const firstShot = spec.shots[0];
  const loopShot = loopBlend > 0 ? firstShot : null;
  const shotOpacity = loopBlend > 0 ? 1 - loopBlend : 1;
  const loopOpacity = loopBlend;

  const cameraZoom = useMemo(() => {
    if (!activeShot?.camera) return 1;
    const p = shotProgress(activeShot.startSec, activeShot.endSec, timeSec);
    const zFrom = activeShot.camera.zoomFrom ?? 1;
    const zTo = activeShot.camera.zoomTo ?? zFrom;
    return lerp(zFrom, zTo, p);
  }, [activeShot, timeSec]);

  return (
    <AbsoluteFill style={{ backgroundColor: spec.background }}>
      <AbsoluteFill
        style={{
          transform: `scale(${cameraZoom})`,
          transformOrigin: "50% 55%",
        }}
      >
        {activeShot ? (
          <ShotLayer
            spec={spec}
            shot={activeShot}
            timeSec={timeSec}
            opacity={shotOpacity}
            width={width}
            height={height}
          />
        ) : null}
        {loopShot ? (
          <ShotLayer
            spec={spec}
            shot={loopShot}
            timeSec={loopShot.startSec + 0.01}
            opacity={loopOpacity}
            width={width}
            height={height}
          />
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

function ShotLayer({
  spec,
  shot,
  timeSec,
  opacity,
  width,
  height,
}: {
  spec: SceneSpec;
  shot: Shot;
  timeSec: number;
  opacity: number;
  width: number;
  height: number;
}) {
  const fadeIn = shot.transitionIn === "crossfade" ? crossfadeIn(shot, timeSec) : 1;
  const layerOpacity = opacity * fadeIn;

  const progress = shotProgress(shot.startSec, shot.endSec, timeSec);

  return (
    <AbsoluteFill style={{ opacity: layerOpacity }}>
      {shot.props?.map((p, i) => {
        const { px, py } = normToPx(spec, p.x, p.y);
        return (
          <motionless key={`${shot.id}-prop-${i}`} style={{ position: "absolute", left: px, top: py, transform: "translate(-50%, -50%)" }}>
            <SceneProp asset={p.asset} scale={p.scale} accentColor={p.accentColor} progress={progress} />
          </motionless>
        );
      })}
      {shot.actors.map((actor, i) => {
        const pos = resolveActorPosition(actor, progress);
        const { px, py } = normToPx(spec, pos.x, pos.y);
        const scale = (actor.scale ?? 1) * actorScale(actor.asset) * (pos.scale ?? 1);
        return (
          <motionless
            key={`${shot.id}-actor-${i}`}
            style={{
              position: "absolute",
              left: px,
              top: py,
              transform: "translate(-50%, -100%)",
            }}
          >
            <Stickman
              pose={actor.pose}
              motion={actor.motion}
              progress={progress}
              flipX={actor.flipX}
              scale={scale}
              accentColor={actorAccent(actor.asset)}
            />
          </motionless>
        );
      })}
      {shot.spotlightText ? (
        <SpotlightText
          text={shot.spotlightText.text}
          lang={shot.spotlightText.lang}
          shotStartSec={shot.startSec}
          startOffsetSec={shot.spotlightText.startOffsetSec ?? 0}
          durationSec={shot.spotlightText.durationSec}
          globalOpacity={layerOpacity}
        />
      ) : null}
    </AbsoluteFill>
  );
}

function resolveActorPosition(actor: Actor, progress: number) {
  const easing = actor.easing ?? "ease-in-out";
  const t = applyEasing(progress, easing);
  const x = actor.to?.x !== undefined ? lerp(actor.x, actor.to.x, t) : actor.x;
  const y = actor.to?.y !== undefined ? lerp(actor.y, actor.to.y, t) : actor.y;
  const scale = actor.to?.scale !== undefined ? lerp(actor.scale ?? 1, actor.to.scale, t) : actor.scale;
  return { x, y, scale };
}

function findShot(shots: Shot[], timeSec: number): Shot | undefined {
  for (const s of shots) {
    if (timeSec >= s.startSec && timeSec < s.endSec) return s;
  }
  if (shots.length && timeSec >= shots[shots.length - 1].endSec - 0.001) {
    return shots[shots.length - 1];
  }
  return shots[0];
}

function crossfadeIn(shot: Shot, timeSec: number): number {
  const dur = Math.min(0.5, (shot.endSec - shot.startSec) * 0.15);
  return interpolate(timeSec, [shot.startSec, shot.startSec + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function computeLoopBlend(spec: SceneSpec, timeSec: number): number {
  const crossfadeSec = (spec.audio.loopCrossfadeMs ?? 30) / 1000;
  const last = spec.shots[spec.shots.length - 1];
  if (last.beat !== "loop-ending") return 0;
  const loopStart = spec.durationSec - crossfadeSec;
  if (timeSec < loopStart) return 0;
  return interpolate(timeSec, [loopStart, spec.durationSec], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

const motionless: React.FC<{ style?: React.CSSProperties; children: React.ReactNode }> = ({ children, style }) => (
  <div style={style}>{children}</div>
);