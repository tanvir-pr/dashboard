import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { Role } from "@prisma/client";
import { roleForNewCursorUser } from "@/lib/bootstrap-owner";

describe("bootstrap owner", () => {
  const prevBootstrap = process.env.BOOTSTRAP_OWNER_EMAIL;
  const prevOwner = process.env.OWNER_EMAIL;

  beforeEach(() => {
    delete process.env.BOOTSTRAP_OWNER_EMAIL;
    delete process.env.OWNER_EMAIL;
  });

  afterEach(() => {
    if (prevBootstrap === undefined) delete process.env.BOOTSTRAP_OWNER_EMAIL;
    else process.env.BOOTSTRAP_OWNER_EMAIL = prevBootstrap;
    if (prevOwner === undefined) delete process.env.OWNER_EMAIL;
    else process.env.OWNER_EMAIL = prevOwner;
  });

  it("denies hosted bootstrap without configured owner email", () => {
    expect(roleForNewCursorUser("a@b.com", 0, true)).toBe("deny");
  });

  it("grants owner only to allowlisted email on hosted", () => {
    process.env.BOOTSTRAP_OWNER_EMAIL = "Owner@Example.com";
    expect(roleForNewCursorUser("owner@example.com", 0, true)).toBe(Role.OWNER);
    expect(roleForNewCursorUser("other@example.com", 0, true)).toBe(Role.VIEWER);
  });
});