import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";

type SpotlightTextProps = {
  text: string;
  lang: "bn" | "en";
  shotStartSec: number;
  startOffsetSec: number;
  durationSec: number;
  globalOpacity?: number;
};

export const SpotlightText: React.FC<SpotlightTextProps> = ({
  text,
  lang,
  shotStartSec,
  startOffsetSec,
  durationSec,
  globalOpacity = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const localStart = shotStartSec + startOffsetSec;
  const opacity = interpolate(t, [localStart, localStart + 0.6, localStart + durationSec - 0.5, localStart + durationSec], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <motionless style={{ opacity: opacity * globalOpacity }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse 70% 35% at 50% 72%, rgba(255,255,255,0.12) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: "22%",
          textAlign: "center",
          color: "rgba(255,255,255,0.92)",
          fontFamily: lang === "bn" ? '"Noto Sans Bengali", system-ui, sans-serif' : "system-ui, sans-serif",
          fontSize: 42,
          fontWeight: 500,
          letterSpacing: 0.5,
          textShadow: "0 0 24px rgba(255,255,255,0.25)",
          padding: "0 48px",
        }}
      >
        {text}
      </div>
    </motionless>
  );
};

/** Wrapper so ESLint accepts fragment without motion */
const motionless: React.FC<{ style?: React.CSSProperties; opacity?: number; children: React.ReactNode }> = ({
  children,
  style,
  opacity,
}) => <div style={{ ...style, opacity }}>{children}</div>;