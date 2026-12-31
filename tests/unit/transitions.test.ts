import { describe, expect, it } from "vitest";
import { authorize, Action } from "@/lib/authorize";
import { Role, UserStatus } from "@prisma/client";

const editor = {
  id: "e1",
  email: "e@test",
  role: Role.EDITOR,
  status: UserStatus.ACTIVE,
  canApprove: false,
  canPublish: false,
} as const;

describe("permission matrix", () => {
  it("editor cannot approve or publish confirm", () => {
    expect(authorize({ type: "USER", user: editor as never }, Action.APPROVE)).toBe(false);
    expect(authorize({ type: "USER", user: editor as never }, Action.PUBLISH_CONFIRM)).toBe(false);
  });
});