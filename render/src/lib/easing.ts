export function applyEasing(t: number, easing: ActorEasing): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case "linear":
      return x;
    case "ease-in":
      return x * x;
    case "ease-out":
      return 1 - (1 - x) ** 2;
    default:
      return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
  }
}

type ActorEasing = "linear" | "ease-in" | "ease-out" | "ease-in-out";

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}