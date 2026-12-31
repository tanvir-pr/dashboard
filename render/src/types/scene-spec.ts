export type Beat =
  | "hook"
  | "setup"
  | "struggle"
  | "turn"
  | "resolution"
  | "loop-ending";

export type Motion =
  | "idle"
  | "walk-left"
  | "walk-right"
  | "run-right"
  | "reach-up"
  | "reach-out"
  | "bend"
  | "kneel"
  | "sit"
  | "stand-up"
  | "hug"
  | "hold-hands"
  | "wave"
  | "look-up"
  | "look-down"
  | "jump"
  | "fall"
  | "pick-up"
  | "give"
  | "custom";

export type SceneSpec = {
  schemaVersion: "1.0";
  videoId: string;
  page: string;
  version: number;
  fps: 30;
  width: 1080;
  height: 1920;
  durationSec: number;
  background: string;
  language: "bn" | "en";
  shots: Shot[];
  audio: {
    targetLufs: number;
    truePeakDb: number;
    musicBed?: {
      asset: string;
      gainDb?: number;
      fadeInSec?: number;
      fadeOutSec?: number;
    } | null;
    loopCrossfadeMs?: number;
  };
  cover: { atSec: number; text?: string | null };
  notes?: string;
};

export type Shot = {
  id: string;
  startSec: number;
  endSec: number;
  beat: Beat;
  actors: Actor[];
  props?: Prop[];
  spotlightText?: SpotlightText | null;
  sfx?: Sfx[];
  camera?: Camera;
  transitionIn?: "cut" | "crossfade";
};

export type Actor = {
  asset: string;
  pose?: string;
  x: number;
  y: number;
  scale?: number;
  flipX?: boolean;
  motion?: Motion;
  motionParams?: Record<string, unknown>;
  to?: { x?: number; y?: number; scale?: number };
  easing?: "linear" | "ease-in" | "ease-out" | "ease-in-out";
};

export type Prop = {
  asset: string;
  x: number;
  y: number;
  scale?: number;
  accentColor?: string | null;
  motion?: string;
};

export type SpotlightText = {
  text: string;
  lang: "bn" | "en";
  kind?: "story" | "page-name";
  startOffsetSec?: number;
  durationSec: number;
};

export type Sfx = { asset: string; atSec: number; gainDb?: number };

export type Camera = { zoomFrom?: number; zoomTo?: number };