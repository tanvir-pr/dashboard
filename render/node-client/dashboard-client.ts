import type { NodeConfig } from "./config.js";

export class DashboardClient {
  constructor(private readonly cfg: NodeConfig) {}

  private headers(json = true): Record<string, string> {
    const h: Record<string, string> = {
      Authorization: `Bearer ${this.cfg.nodeToken}`,
    };
    if (json) h["Content-Type"] = "application/json";
    return h;
  }

  async heartbeat(payload: { currentJobId?: string | null; lastRunResult: string; freeDiskMb?: number }) {
    const res = await fetch(`${this.cfg.dashboardUrl}/api/nodes/v1/heartbeat`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        nodeName: "tanvir-laptop",
        agentVersion: this.cfg.agentVersion,
        os: this.cfg.osLabel,
        freeDiskMb: payload.freeDiskMb,
        currentJobId: payload.currentJobId ?? null,
        lastRunResult: payload.lastRunResult,
        sentAt: new Date().toISOString(),
      }),
    });
    if (!res.ok) throw new Error(`heartbeat ${res.status}: ${await res.text()}`);
    return res.json();
  }

  async claimNext(): Promise<ClaimResponse | null> {
    const res = await fetch(`${this.cfg.dashboardUrl}/api/nodes/v1/jobs/next`, {
      headers: this.headers(),
    });
    if (res.status === 204) return null;
    if (!res.ok) throw new Error(`claim ${res.status}: ${await res.text()}`);
    return res.json() as Promise<ClaimResponse>;
  }

  async progress(
    jobId: string,
    body: { status?: "CLAIMED" | "RENDERING" | "MIXING" | "UPLOADING"; logs?: { level: string; message: string }[] },
  ) {
    const res = await fetch(`${this.cfg.dashboardUrl}/api/nodes/v1/jobs/${jobId}/progress`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`progress ${res.status}: ${await res.text()}`);
  }

  async uploadUrls(jobId: string): Promise<UploadUrlsResponse> {
    const res = await fetch(`${this.cfg.dashboardUrl}/api/nodes/v1/jobs/${jobId}/upload-url`, {
      method: "POST",
      headers: this.headers(),
      body: "{}",
    });
    if (!res.ok) throw new Error(`upload-url ${res.status}: ${await res.text()}`);
    return res.json() as Promise<UploadUrlsResponse>;
  }

  async uploadFiles(jobId: string, files: { videoPath: string; coverPath?: string }) {
    const form = new FormData();
    form.append("video", new Blob([await readBlob(files.videoPath)]), "final.mp4");
    if (files.coverPath) {
      form.append("cover", new Blob([await readBlob(files.coverPath)]), "cover.png");
    }
    const res = await fetch(`${this.cfg.dashboardUrl}/api/nodes/v1/jobs/${jobId}/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.cfg.nodeToken}` },
      body: form,
    });
    if (!res.ok) throw new Error(`upload ${res.status}: ${await res.text()}`);
    return res.json() as Promise<{ files: UploadUrlsResponse["files"] }>;
  }

  async complete(jobId: string, body: CompleteBody) {
    const res = await fetch(`${this.cfg.dashboardUrl}/api/nodes/v1/jobs/${jobId}/complete`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`complete ${res.status}: ${await res.text()}`);
    return res.json();
  }

  async fail(jobId: string, message: string) {
    const res = await fetch(`${this.cfg.dashboardUrl}/api/nodes/v1/jobs/${jobId}/fail`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ error: message }),
    });
    if (!res.ok) throw new Error(`fail ${res.status}: ${await res.text()}`);
  }
}

async function readBlob(filePath: string): Promise<Buffer> {
  const { readFile } = await import("fs/promises");
  return readFile(filePath);
}

export type ClaimResponse = {
  job: { id: string; videoCode: string; specVersion: number; leaseExpiresAt?: string };
  spec: Record<string, unknown>;
  outputNaming: string;
};

export type UploadUrlsResponse = {
  files: { videoKey: string; coverKey: string; logKey: string };
};

export type CompleteBody = {
  files: { videoKey: string; coverKey?: string };
  reportedSha256: string;
  qc: Record<string, unknown>;
};