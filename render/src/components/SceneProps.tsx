import React from "react";

type ScenePropProps = {
  asset: string;
  scale?: number;
  accentColor?: string | null;
  progress?: number;
};

export const SceneProp: React.FC<ScenePropProps> = ({ asset, scale = 1, accentColor, progress = 0 }) => {
  const stroke = accentColor ?? "white";
  const s = 100 * scale;
  switch (asset) {
    case "door":
      return (
        <svg width={s * 0.7} height={s} viewBox="0 0 70 100">
          <rect x={5} y={5} width={60} height={90} fill="none" stroke={stroke} strokeWidth={3} rx={2} />
          <circle cx={55} cy={50} r={4} fill={stroke} />
        </svg>
      );
    case "bench":
      return (
        <svg width={s * 1.4} height={s * 0.35} viewBox="0 0 140 35">
          <rect x={10} y={10} width={120} height={8} fill="none" stroke={stroke} strokeWidth={3} />
          <line x1={25} y1={18} x2={25} y2={32} stroke={stroke} strokeWidth={3} />
          <line x1={115} y1={18} x2={115} y2={32} stroke={stroke} strokeWidth={3} />
        </svg>
      );
    case "bed":
      return (
        <svg width={s * 1.2} height={s * 0.5} viewBox="0 0 120 50">
          <rect x={5} y={15} width={110} height={28} fill="none" stroke={stroke} strokeWidth={3} rx={4} />
          <rect x={5} y={5} width={30} height={20} fill="none" stroke={stroke} strokeWidth={3} />
        </svg>
      );
    case "tree":
      return (
        <svg width={s * 0.6} height={s} viewBox="0 0 60 100">
          <line x1={30} y1={55} x2={30} y2={95} stroke={stroke} strokeWidth={4} />
          <circle cx={30} cy={40} r={28} fill="none" stroke={stroke} strokeWidth={3} />
        </svg>
      );
    case "rain":
      return (
        <svg width={s * 2} height={s} viewBox="0 0 200 100" opacity={0.35 + progress * 0.2}>
          {Array.from({ length: 12 }).map((_, i) => (
            <line
              key={i}
              x1={10 + i * 16}
              y1={10 + (i % 3) * 6}
              x2={4 + i * 16}
              y2={40 + (i % 3) * 6}
              stroke={stroke}
              strokeWidth={2}
            />
          ))}
        </svg>
      );
    case "house":
      return (
        <svg width={s} height={s * 0.8} viewBox="0 0 100 80">
          <polygon points="50,8 90,35 90,75 10,75 10,35" fill="none" stroke={stroke} strokeWidth={3} />
          <rect x={38} y={48} width={24} height={27} fill="none" stroke={stroke} strokeWidth={2} />
        </svg>
      );
    case "heart":
      return (
        <svg width={s * 0.5} height={s * 0.5} viewBox="0 0 50 50">
          <path
            d="M25 42 C 10 28, 5 18, 15 12 C 22 7, 25 14, 25 14 C 25 14, 28 7, 35 12 C 45 18, 40 28, 25 42 Z"
            fill="none"
            stroke={accentColor ?? "#FF6B6B"}
            strokeWidth={3}
          />
        </svg>
      );
    case "star":
      return (
        <svg width={s * 0.45} height={s * 0.45} viewBox="0 0 50 50">
          <polygon
            points="25,4 30,20 47,20 34,31 39,47 25,38 11,47 16,31 3,20 20,20"
            fill="none"
            stroke={stroke}
            strokeWidth={2}
          />
        </svg>
      );
    case "plate":
      return (
        <svg width={s * 0.5} height={s * 0.2} viewBox="0 0 50 20">
          <ellipse cx={25} cy={10} rx={22} ry={8} fill="none" stroke={accentColor ?? stroke} strokeWidth={2} />
        </svg>
      );
    case "umbrella":
      return (
        <svg width={s * 0.6} height={s * 0.7} viewBox="0 0 60 70">
          <path d="M 30 65 L 30 35" stroke={stroke} strokeWidth={3} />
          <path d="M 5 35 Q 30 5 55 35" fill="none" stroke={accentColor ?? stroke} strokeWidth={3} />
        </svg>
      );
    default:
      return (
        <svg width={s * 0.4} height={s * 0.4} viewBox="0 0 40 40">
          <circle cx={20} cy={20} r={12} fill="none" stroke={stroke} strokeWidth={2} />
        </svg>
      );
  }
};