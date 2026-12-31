import React from "react";
import type { Motion } from "../types/scene-spec";

type StickmanProps = {
  pose?: string;
  motion?: Motion;
  progress: number;
  flipX?: boolean;
  scale?: number;
  accentColor?: string;
  width?: number;
  height?: number;
};

export const Stickman: React.FC<StickmanProps> = ({
  pose,
  motion,
  progress,
  flipX,
  scale = 1,
  accentColor,
  width = 120,
  height = 220,
}) => {
  const walkPhase = Math.sin(progress * Math.PI * 4);
  const resolvedPose = pose ?? motionToPose(motion);
  const legSwing = motion?.includes("walk") || motion === "run-right" ? walkPhase * 18 : 0;
  const runLean = motion === "run-right" ? -8 : 0;
  const armReach =
    motion === "reach-out" || motion === "give" ? -35 + progress * 10 : motion === "reach-up" ? -55 : -20;
  const bodyY = resolvedPose === "sit" || resolvedPose === "kneel" ? 25 : resolvedPose === "fall" ? 40 : 0;
  const hugArms = resolvedPose === "hug" ? 15 : 0;

  return (
    <svg
      width={width * scale}
      height={height * scale}
      viewBox="0 0 120 220"
      style={{ transform: flipX ? "scaleX(-1)" : undefined, overflow: "visible" }}
    >
      <g transform={`translate(0 ${bodyY + runLean})`}>
        <circle cx={60} cy={28} r={22} fill="none" stroke="white" strokeWidth={5} />
        {accentColor ? <circle cx={60} cy={28} r={6} fill={accentColor} opacity={0.9} /> : null}
        <line x1={60} y1={50} x2={60} y2={120} stroke="white" strokeWidth={5} strokeLinecap="round" />
        <line
          x1={60}
          y1={70}
          x2={60 - 28 + hugArms}
          y2={90 + armReach * 0.2}
          stroke="white"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <line
          x1={60}
          y1={70}
          x2={60 + 28 - hugArms}
          y2={90 + armReach * 0.2}
          stroke="white"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <line
          x1={60}
          y1={120}
          x2={60 - 18 + legSwing}
          y2={180}
          stroke="white"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <line
          x1={60}
          y1={120}
          x2={60 + 18 - legSwing}
          y2={180}
          stroke="white"
          strokeWidth={5}
          strokeLinecap="round"
        />
        {resolvedPose === "carry" ? (
          <rect x={72} y={55} width={28} height={18} fill="none" stroke="white" strokeWidth={3} rx={2} />
        ) : null}
        {resolvedPose === "wave" ? (
          <path
            d="M 88 65 Q 105 45 95 35"
            fill="none"
            stroke="white"
            strokeWidth={4}
            strokeLinecap="round"
          />
        ) : null}
      </g>
    </svg>
  );
};

function motionToPose(motion?: Motion): string {
  switch (motion) {
    case "sit":
      return "sit";
    case "kneel":
      return "kneel";
    case "hug":
    case "hold-hands":
      return "hug";
    case "fall":
      return "fall";
    case "wave":
      return "wave";
    case "pick-up":
    case "give":
      return "carry";
    default:
      return "stand";
  }
}