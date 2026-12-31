import path from "path";

export type NodeConfig = {
  dashboardUrl: string;
  nodeToken: string;
  repoRoot: string;
  agentVersion: string;
  outputRoot: string;
  maxConcurrentRenders: number;
  pollIntervalMs: number;
  osLabel: string;
};

export function loadConfig(): NodeConfig {
  const repoRoot = process.env.RENDER_REPO_ROOT ?? "E:\\video editing dashboard";
  return {
    dashboardUrl: (process.env.DASHBOARD_URL ?? "http://localhost:3000").replace(/\/$/, ""),
    nodeToken: process.env.NODE_TOKEN ?? "",
    repoRoot,
    agentVersion: process.env.RENDER_AGENT_VERSION ?? "1.0.0",
    outputRoot: process.env.STORY_VIDEO_OUTPUT_ROOT ?? "D:\\StoryVideos",
    maxConcurrentRenders: Number(process.env.RENDER_MAX_CONCURRENT ?? 1),
    pollIntervalMs: Number(process.env.RENDER_POLL_MS ?? 60_000),
    osLabel: process.env.RENDER_OS_LABEL ?? "Windows 11",
  };
}

export function localRenderPackage(): string {
  return path.join(loadConfig().repoRoot, "render");
}