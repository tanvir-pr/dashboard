import { describe, expect, it } from "vitest";
import { resolveStorageKey } from "@/lib/storage";

describe("storage key safety", () => {
  it("rejects traversal", () => {
    expect(() => resolveStorageKey("../../../etc/passwd")).toThrow();
    expect(() => resolveStorageKey("renders/../../secret")).toThrow();
  });

  it("accepts normal keys", () => {
    expect(resolveStorageKey("renders/MW/foo.mp4")).toBe("renders/MW/foo.mp4");
  });
});